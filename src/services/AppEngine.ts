import { FinancialCalculator, BlockSummary } from './FinancialCalculator';
import { DateScheduler, ReSyncOptions } from './DateScheduler';
import { SchemaService } from './SchemaService';
import { SyncService } from './SyncService';
import { AppSchema, SchemaPeriod, PeriodTransaction, MealLog, SnackLog } from '../db/types';

/**
 * AppEngine is the main orchestrator for the business logic.
 * In a real app, this would interact with a Database Repository.
 */
export class AppEngine {
  /**
   * Recalculates an entire chain of periods starting from a specific index.
   * This implements the 'Continuous Roll-Over' logic.
   */
  static recalculateChain(periods: SchemaPeriod[], allTransactions: PeriodTransaction[], allMeals: MealLog[], allSnacks: SnackLog[]): SchemaPeriod[] {
    const updatedPeriods = [...periods].sort((a, b) => a.sequence_index - b.sequence_index);
    
    for (let i = 0; i < updatedPeriods.length; i++) {
      const current = updatedPeriods[i];
      
      // If not the first block, update prev_balance from previous block's final_balance
      if (i > 0) {
        const prevBlock = updatedPeriods[i - 1];
        const prevTransactions = allTransactions.filter(t => t.period_id === prevBlock.id);
        const prevMeals = allMeals.filter(m => m.period_id === prevBlock.id);
        const prevSnacks = allSnacks.filter(s => s.period_id === prevBlock.id);
        
        const prevSummary = FinancialCalculator.calculateBlock(prevBlock, prevTransactions, prevMeals, prevSnacks);
        current.prev_balance = prevSummary.final_balance;
      }
    }
    
    return updatedPeriods;
  }

  /**
   * Generates the next period block based on user choice.
   */
  static prepareNextPeriod(
    lastPeriod: SchemaPeriod,
    schema: AppSchema,
    option: ReSyncOptions,
    newMainIncome: number
  ): Partial<SchemaPeriod> {
    const dates = DateScheduler.calculateNextPeriodDates(
      lastPeriod.end_date,
      schema.anchor_day ?? 2,
      option
    );

    return {
      id: crypto.randomUUID(),
      schema_id: schema.id,
      sequence_index: lastPeriod.sequence_index + 1,
      month_key: DateScheduler.formatMonthKey(dates.startDate),
      label: DateScheduler.generatePeriodLabel(dates.startDate, dates.endDate),
      tag: dates.tag,
      start_date: dates.startDate,
      end_date: dates.endDate,
      duration_days: dates.duration,
      prev_balance: 0, // Will be filled by chain recalculation
      main_income: newMainIncome,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      is_synced: false,
    };
  }
}
