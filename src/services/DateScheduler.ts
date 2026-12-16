import { Schema, SchemaPeriod } from "../db/types";

export interface ReSyncOptions {
  type: 'NORMAL_7' | 'SHORT_CUSTOM' | 'BRIDGE' | 'EXTENDED';
  customDays?: number;
}

export class DateScheduler {
  // Mengambil tanggal hari ini berdasarkan waktu lokal perangkat (WIB/WITA/WIT)
  static getTodayLocal(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  static formatLocalDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  static parseLocalDate(dateString: string): Date {
    const [y, m, d] = dateString.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  static getDaysInMonth(year: number, month: number): number {
    return new Date(year, month, 0).getDate();
  }

  static getDayOfWeek(dateString: string): number {
    return this.parseLocalDate(dateString).getDay();
  }

  static addDays(dateString: string, days: number): string {
    const date = this.parseLocalDate(dateString);
    date.setDate(date.getDate() + days);
    return this.formatLocalDate(date);
  }

  static formatMonthKey(dateString: string): string {
    const date = this.parseLocalDate(dateString);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    return `${date.getFullYear()}-${month}`;
  }

  static calculateNextPeriodDates(
    lastEndDate: string,
    anchorDay: number,
    option: ReSyncOptions
  ): { startDate: string; endDate: string; duration: number; tag: string } {
    const startDate = this.addDays(lastEndDate, 1);
    const startDayIdx = this.getDayOfWeek(startDate);

    let endDate = '';
    let duration = 0;
    let tag = '';

    if (startDayIdx === anchorDay) {
      if (option.type === 'SHORT_CUSTOM' && option.customDays) {
        duration = option.customDays;
        endDate = this.addDays(startDate, duration - 1);
        tag = `Kustom ${duration} Hari`;
      } else {
        duration = 7;
        endDate = this.addDays(startDate, 6);
        tag = 'Normal 7 Hari';
      }
    } else {
      const deltaD = (anchorDay - startDayIdx + 7) % 7;
      const targetDelta = deltaD === 0 ? 7 : deltaD;

      if (option.type === 'BRIDGE') {
        duration = targetDelta;
        endDate = this.addDays(startDate, duration - 1);
        tag = `Jembatan ${duration} Hari`;
      } else {
        duration = targetDelta + 7;
        endDate = this.addDays(startDate, duration - 1);
        tag = `Gabungan ${duration} Hari`;
      }
    }

    return { startDate, endDate, duration, tag };
  }

  static generateMonthlyDates(year: number, month: number): { startDate: string; endDate: string; duration: number } {
    const duration = this.getDaysInMonth(year, month);
    const startDate = `${year}-${month.toString().padStart(2, '0')}-01`;
    const endDate = `${year}-${month.toString().padStart(2, '0')}-${duration.toString().padStart(2, '0')}`;
    return { startDate, endDate, duration };
  }

  static generatePeriodLabel(startDate: string, endDate: string): string {
    const start = this.parseLocalDate(startDate);
    const end = this.parseLocalDate(endDate);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

    return `${start.getDate()} ${months[start.getMonth()]} – ${end.getDate()} ${months[end.getMonth()]}`;
  }

  static alignToAnchorDay(baseDateStr: string, anchorDay: number): string {
    const date = this.parseLocalDate(baseDateStr);
    const currentDay = date.getDay();
    const diff = (currentDay - anchorDay + 7) % 7;
    date.setDate(date.getDate() - diff);
    return this.formatLocalDate(date);
  }
}