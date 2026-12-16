/**
 * Date Utility Functions for Money Tracker
 */

export const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function getDayOfWeek(date: Date): number {
  return date.getDay();
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function formatDateISO(date: Date): string {
  return date.toISOString().split('T')[0];
}

export function formatDateTimeISO(date: Date): string {
  return date.toISOString();
}

export function getDaysInMonth(year: number, month: number): number {
  // month is 1-indexed (1=Jan, 2=Feb, ...)
  return new Date(year, month, 0).getDate();
}

export function getMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function calculateDateDiff(start: Date, end: Date): number {
  const diffTime = Math.abs(end.getTime() - start.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; // inclusive
}

/**
 * Calculates distance to the next anchor day
 * @param startDay Current day (0-6)
 * @param anchorDay Target day (0-6)
 */
export function getDistanceToAnchor(startDay: number, anchorDay: number): number {
  return (anchorDay - startDay + 7) % 7;
}
