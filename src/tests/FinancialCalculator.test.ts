import { FinancialCalculator } from '../services/FinancialCalculator';
import { SchemaPeriod, PeriodTransaction, MealLog, SnackLog } from '../db/types';

describe('FinancialCalculator', () => {
  const mockPeriod: SchemaPeriod = {
    id: 'p1',
    schema_id: 's1',
    sequence_index: 1,
    month_key: '2026-10',
    label: '20 Okt - 26 Okt',
    start_date: '2026-10-20',
    end_date: '2026-10-26',
    duration_days: 7,
    prev_balance: 100000,
    main_income: 500000,
    snack_budget_limit: 50000,
    is_active: true,
    created_at: '',
    updated_at: '',
    is_synced: false
  };

  const mockTransactions: PeriodTransaction[] = [
    {
      id: 't1',
      period_id: 'p1',
      section: 'EXTRA_INCOME',
      category: 'Refund',
      title: 'Refund Makan',
      amount: 50000,
      transaction_at: '2026-10-21T12:00:00Z',
      created_at: '',
      updated_at: '',
      is_synced: false
    },
    {
      id: 't2',
      period_id: 'p1',
      section: 'POKOK',
      category: 'Listrik',
      title: 'Token Listrik',
      amount: 20000,
      transaction_at: '2026-10-21T12:00:00Z',
      created_at: '',
      updated_at: '',
      is_synced: false
    },
    {
      id: 't3',
      period_id: 'p1',
      section: 'TAMBAHAN',
      category: 'Laundry',
      title: 'Cuci Baju',
      amount: 30000,
      transaction_at: '2026-10-22T12:00:00Z',
      created_at: '',
      updated_at: '',
      is_synced: false
    }
  ];

  const mockMealLogs: MealLog[] = [
    { id: 'm1', period_id: 'p1', day_index: 1, date: '2026-10-20', session: 'PAGI', food_name: 'Nasi Uduk', price: 10000, updated_at: '', is_synced: false },
    { id: 'm2', period_id: 'p1', day_index: 1, date: '2026-10-20', session: 'SIANG', food_name: 'Nasi Padang', price: 15000, updated_at: '', is_synced: false },
    { id: 'm3', period_id: 'p1', day_index: 1, date: '2026-10-20', session: 'MALAM', food_name: 'Ayam Geprek', price: 12000, updated_at: '', is_synced: false }
  ];

  const mockSnackLogs: SnackLog[] = [
    { id: 's1', period_id: 'p1', day_index: 1, date: '2026-10-20', items_description: 'Batagor, Es Teh', total_price: 20000, updated_at: '', is_synced: false },
    { id: 's2', period_id: 'p1', day_index: 2, date: '2026-10-21', items_description: 'Jus, Siomay', total_price: 40000, updated_at: '', is_synced: false }
  ];

  test('should calculate block summary correctly', () => {
    const summary = FinancialCalculator.calculateBlock(
      mockPeriod,
      mockTransactions,
      mockMealLogs,
      mockSnackLogs
    );

    // Total Funds: 100k (prev) + 500k (main) + 50k (extra) = 650k
    expect(summary.total_funds).toBe(650000);

    // Total Meal: 10k + 15k + 12k = 37k
    expect(summary.total_meal).toBe(37000);

    // Total Snack: 20k + 40k = 60k
    expect(summary.total_snack).toBe(60000);

    // Total Pokok: 20k
    expect(summary.total_pokok).toBe(20000);

    // Total Tambahan: 30k
    expect(summary.total_tambahan).toBe(30000);

    // Total Expenses: 37k + 60k + 20k + 30k = 147k
    expect(summary.total_expenses).toBe(147000);

    // Final Balance: 650k - 147k = 503k
    expect(summary.final_balance).toBe(503000);

    // Snack Overbudget: Budget 50k, Spent 60k -> Over 10k
    expect(summary.snack_overbudget).toBe(10000);
  });

  test('should calculate daily ledger running balance correctly', () => {
    const entries = [
      { amount: 1000, flow_type: 'IN' as const },
      { amount: 400, flow_type: 'OUT' as const },
      { amount: 200, flow_type: 'IN' as const }
    ];

    const results = FinancialCalculator.calculateDailyLedger(entries);
    expect(results[0].running_balance).toBe(1000);
    expect(results[1].running_balance).toBe(600);
    expect(results[2].running_balance).toBe(800);
  });
});
