import { Schema, SchemaPeriod } from '../db/types';
import { DateScheduler } from './DateScheduler';

export class SchemaService {
  /**
   * Prepares a new schema object
   */
  static createSchema(
    title: string,
    type: 'WEEKLY' | 'MONTHLY' | 'DAILY',
    anchorDay?: number
  ): Partial<Schema> {
    return {
      id: crypto.randomUUID(),
      title,
      type,
      anchor_day: type === 'WEEKLY' ? (anchorDay ?? 2) : undefined,
      is_primary: false,
      is_locked: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }

  /**
   * Generates the initial period for a new schema
   */
  static createInitialPeriod(
    schema: Schema,
    startDate: string,
    mainIncome: number,
    initialBalance: number = 0
  ): Partial<SchemaPeriod> {
    let duration = 0;
    let endDate = '';
    let tag = 'Awal';

    if (schema.type === 'WEEKLY') {
      const startDayIdx = DateScheduler.getDayOfWeek(startDate);
      const anchor = schema.anchor_day ?? 2;
      
      if (startDayIdx === anchor) {
        duration = 7;
        endDate = DateScheduler.addDays(startDate, 6);
        tag = 'Normal 7 Hari';
      } else {
        const deltaD = (anchor - startDayIdx + 7) % 7;
        duration = deltaD === 0 ? 7 : deltaD;
        endDate = DateScheduler.addDays(startDate, duration - 1);
        tag = `Jembatan ${duration} Hari`;
      }
    } else if (schema.type === 'MONTHLY') {
      const date = new Date(startDate);
      const month = date.getMonth() + 1;
      const year = date.getFullYear();
      const mDays = DateScheduler.getDaysInMonth(year, month);
      duration = mDays;
      endDate = `${year}-${month.toString().padStart(2, '0')}-${mDays.toString().padStart(2, '0')}`;
      tag = 'Bulan Pertama';
    }

    return {
      id: crypto.randomUUID(),
      schema_id: schema.id,
      sequence_index: 1,
      month_key: DateScheduler.formatMonthKey(startDate),
      label: DateScheduler.generatePeriodLabel(startDate, endDate),
      tag,
      start_date: startDate,
      end_date: endDate,
      duration_days: duration,
      prev_balance: initialBalance,
      main_income: mainIncome,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }
}
