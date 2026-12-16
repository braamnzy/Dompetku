import { DateScheduler } from '../services/DateScheduler';

describe('DateScheduler', () => {
  test('should return correct days in month', () => {
    expect(DateScheduler.getDaysInMonth(2026, 2)).toBe(28);
    expect(DateScheduler.getDaysInMonth(2028, 2)).toBe(29); // Leap year
    expect(DateScheduler.getDaysInMonth(2026, 10)).toBe(31);
  });

  test('should get correct day of week', () => {
    // 2026-10-20 is Tuesday (2)
    expect(DateScheduler.getDayOfWeek('2026-10-20')).toBe(2);
    // 2026-10-25 is Sunday (0)
    expect(DateScheduler.getDayOfWeek('2026-10-25')).toBe(0);
  });

  test('should calculate next period dates - ON-ANCHOR Normal 7 Days', () => {
    const lastEndDate = '2026-10-19'; // Monday
    const anchorDay = 2; // Tuesday
    const result = DateScheduler.calculateNextPeriodDates(lastEndDate, anchorDay, { type: 'NORMAL_7' });

    expect(result.startDate).toBe('2026-10-20');
    expect(result.endDate).toBe('2026-10-26');
    expect(result.duration).toBe(7);
  });

  test('should calculate next period dates - ON-ANCHOR Short Custom', () => {
    const lastEndDate = '2026-10-19'; // Monday
    const anchorDay = 2; // Tuesday
    const result = DateScheduler.calculateNextPeriodDates(lastEndDate, anchorDay, { type: 'SHORT_CUSTOM', customDays: 3 });

    expect(result.startDate).toBe('2026-10-20');
    expect(result.endDate).toBe('2026-10-22'); // Tue, Wed, Thu
    expect(result.duration).toBe(3);
  });

  test('should calculate next period dates - OFF-ANCHOR Bridge', () => {
    const lastEndDate = '2026-10-22'; // Thursday
    const anchorDay = 2; // Tuesday
    // nextStart: 2026-10-23 (Friday - 5)
    // deltaD to Tue (2): (2 - 5 + 7) % 7 = 4 days (Fri, Sat, Sun, Mon)
    const result = DateScheduler.calculateNextPeriodDates(lastEndDate, anchorDay, { type: 'BRIDGE' });

    expect(result.startDate).toBe('2026-10-23');
    expect(result.endDate).toBe('2026-10-26');
    expect(result.duration).toBe(4);
  });

  test('should calculate next period dates - OFF-ANCHOR Extended', () => {
    const lastEndDate = '2026-10-22'; // Thursday
    const anchorDay = 2; // Tuesday
    const result = DateScheduler.calculateNextPeriodDates(lastEndDate, anchorDay, { type: 'EXTENDED' });

    expect(result.startDate).toBe('2026-10-23');
    expect(result.endDate).toBe('2026-11-02'); // 4 + 7 = 11 days
    expect(result.duration).toBe(11);
  });
});
