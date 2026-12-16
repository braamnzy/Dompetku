import { PeriodTransaction, MealLog, SnackLog, SchemaPeriod } from '../db/types';

export interface BlockSummary {
  prev_balance: number;
  main_income: number;
  total_extra_income: number;
  total_funds: number;
  total_meal: number;
  total_snack: number;
  total_pokok: number;
  total_tambahan: number;
  total_expenses: number;
  final_balance: number;
  snack_budget_limit?: number;
  snack_overbudget: number;
}

export class FinancialCalculator {
  static calculateBlock(
    period: SchemaPeriod,
    transactions: PeriodTransaction[],
    mealLogs: MealLog[],
    snackLogs: SnackLog[]
  ): BlockSummary {
    const totalExtraIncome = transactions
      .filter((t) => t.section === 'EXTRA_INCOME')
      .reduce((sum, t) => sum + t.amount, 0);

    const totalFunds = (period.prev_balance || 0) + (period.main_income || 0) + totalExtraIncome;

    const totalMeal = mealLogs.reduce((sum, log) => sum + (log.price || 0), 0);
    const totalSnack = snackLogs.reduce((sum, log) => sum + (log.total_price || 0), 0);

    const totalPokok = transactions
      .filter((t) => t.section === 'POKOK')
      .reduce((sum, t) => sum + t.amount, 0);

    const totalTambahan = transactions
      .filter((t) => t.section === 'TAMBAHAN')
      .reduce((sum, t) => sum + t.amount, 0);

    const totalExpenses = totalMeal + totalSnack + totalPokok + totalTambahan;
    const finalBalance = totalFunds - totalExpenses;

    let snackOverbudget = 0;
    if (period.snack_budget_limit && period.snack_budget_limit > 0) {
      const diff = period.snack_budget_limit - totalSnack;
      if (diff < 0) {
        snackOverbudget = Math.abs(diff);
      }
    }

    return {
      prev_balance: period.prev_balance,
      main_income: period.main_income,
      total_extra_income: totalExtraIncome,
      total_funds: totalFunds,
      total_meal: totalMeal,
      total_snack: totalSnack,
      total_pokok: totalPokok,
      total_tambahan: totalTambahan,
      total_expenses: totalExpenses,
      final_balance: finalBalance,
      snack_budget_limit: period.snack_budget_limit,
      snack_overbudget: snackOverbudget,
    };
  }

  static recalculateChain(periods: SchemaPeriod[], initialBalance: number = 0): SchemaPeriod[] {
    const sorted = [...periods].sort((a, b) => a.sequence_index - b.sequence_index);
    let currentBalance = initialBalance;
    
    return sorted.map(p => {
      const updated = { ...p, prev_balance: currentBalance };
      return updated;
    });
  }

  static calculateDailyLedger(entries: { amount: number; flow_type: 'IN' | 'OUT' }[]) {
    let balance = 0;
    return entries.map((entry) => {
      if (entry.flow_type === 'IN') {
        balance += entry.amount;
      } else {
        balance -= entry.amount;
      }
      return { ...entry, running_balance: balance };
    });
  }
}
