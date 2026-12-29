import type { CompanySettings } from '@/types';

const LOCALE = 'en-IN';

/** Calendar dates ('YYYY-MM-DD') have no timezone, so they are formatted in UTC to stay on the same day. */
export const formatDate = (date?: string | null, style: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  date ? new Intl.DateTimeFormat(LOCALE, { ...style, timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`)) : '—';
export const formatMonth = (month: string, style: 'long' | 'short' = 'long') => formatDate(`${month}-01`, { month: style, year: 'numeric' });

export function formatters(settings: CompanySettings) {
  const { currency, timezone: timeZone } = settings;
  const money = new Intl.NumberFormat(LOCALE, { style: 'currency', currency });
  const digits = money.resolvedOptions().maximumFractionDigits ?? 2;
  const scale = 10 ** digits;
  const whole = new Intl.NumberFormat(LOCALE, { style: 'currency', currency, maximumFractionDigits: 0 });
  const compact = new Intl.NumberFormat(LOCALE, { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 });
  const at = (iso: string | null | undefined, o: Intl.DateTimeFormatOptions) => (iso ? new Intl.DateTimeFormat(LOCALE, { ...o, timeZone }).format(new Date(iso)) : '—');
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return {
    currency, digits, today,
    money: (minor?: number | null) => (minor == null ? '—' : minor % scale ? money.format(minor / scale) : whole.format(minor / scale)),
    compactMoney: (minor: number) => (minor / scale >= 100_000 ? compact : whole).format(minor / scale),
    toMinor: (text: string) => Math.round(Number(text) * scale),
    toMajor: (minor?: number | null) => (minor == null ? '' : String(minor / scale)),
    time: (iso?: string | null) => at(iso, { hour: 'numeric', minute: '2-digit' }),
    dateTime: (iso?: string | null) => at(iso, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }),
    fullDateTime: (iso?: string | null) => at(iso, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }),
    longToday: () => at(new Date().toISOString(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    hour: () => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', timeZone }).format(new Date())),
    /** For datetime-local inputs, which work in wall-clock time. */
    toLocalInput: (iso?: string | null) => (iso ? new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'short', timeZone }).format(new Date(iso)).replace(' ', 'T') : ''),
    fromLocalInput: (value: string) => {
      const wall = Date.parse(`${value}:00Z`);
      const shown = (ms: number) => Date.parse(`${new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeStyle: 'medium', timeZone }).format(new Date(ms)).replace(' ', 'T')}Z`);
      const first = wall - (shown(wall) - wall);
      return new Date(wall - (shown(first) - first)).toISOString();
    },
  };
}
export type Formatters = ReturnType<typeof formatters>;

export const formatHours = (minutes?: number | null) => (minutes == null ? '—' : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`);
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');
export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}
export const shiftDay = (date: string, by: number) => new Date(Date.parse(`${date}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
