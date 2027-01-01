import {
  INVESTMENT_EVENT_TYPES,
  type InvestmentEventType,
} from '@equitylensai/shared';

const EVENT_TYPE_SET = new Set<string>(INVESTMENT_EVENT_TYPES);

export const CALENDAR_ANNOUNCEMENT_CATEGORIES = [
  'financial_results',
  'board_meetings',
  'dividend',
  'bonus_issue',
  'stock_split',
  'rights_issue',
  'mergers_acquisitions',
  'fundraising',
] as const;

export const UPCOMING_MARKET_EVENT_TYPES: InvestmentEventType[] = [
  'earnings',
  'quarterly_results',
  'board_meeting',
  'dividend',
  'bonus_issue',
  'stock_split',
  'rights_issue',
  'buyback',
  'merger',
  'agm',
  'egm',
];

export function isInvestmentEventType(value: string): value is InvestmentEventType {
  return EVENT_TYPE_SET.has(value);
}

export function mapAnnouncementCategoryToEventType(
  category: string,
  title?: string | null,
): InvestmentEventType {
  const normalized = category.trim().toLowerCase();
  switch (normalized) {
    case 'dividend':
      return 'dividend';
    case 'stock_split':
      return 'stock_split';
    case 'bonus_issue':
    case 'bonus':
      return 'bonus_issue';
    case 'rights_issue':
    case 'rights':
      return 'rights_issue';
    case 'financial_results':
      return 'quarterly_results';
    case 'board_meetings':
    case 'board_meeting':
      if (title && /\bagm\b/i.test(title)) return 'agm';
      if (title && /\begm\b/i.test(title)) return 'egm';
      return 'board_meeting';
    case 'mergers_acquisitions':
      return 'merger';
    case 'buyback':
      return 'buyback';
    case 'fundraising':
      return 'other';
    default:
      return 'other';
  }
}

export function mapCorporateActionTypeToEventType(actionType: string): InvestmentEventType {
  const normalized = actionType.trim().toLowerCase();
  switch (normalized) {
    case 'dividend':
      return 'dividend';
    case 'stock_split':
      return 'stock_split';
    case 'bonus':
    case 'bonus_issue':
      return 'bonus_issue';
    case 'rights':
    case 'rights_issue':
      return 'rights_issue';
    case 'buyback':
      return 'buyback';
    default:
      return 'other';
  }
}

export function mapFinancialReportingPeriodToEventType(
  reportingPeriod: string,
): InvestmentEventType {
  return reportingPeriod === 'annual' ? 'earnings' : 'quarterly_results';
}

export function isCalendarRelevantAnnouncementCategory(category: string): boolean {
  return (CALENDAR_ANNOUNCEMENT_CATEGORIES as readonly string[]).includes(category);
}

export function toCalendarExchange(exchange: string): 'NSE' | 'BSE' | 'US' | null {
  const normalized = exchange.trim().toUpperCase();
  if (normalized === 'NSE' || normalized === 'BSE' || normalized === 'US') {
    return normalized;
  }
  if (normalized === 'NASDAQ' || normalized === 'NYSE') {
    return 'US';
  }
  return null;
}

export function timezoneForExchange(exchange: string): string {
  return exchange === 'US' ? 'America/New_York' : 'Asia/Kolkata';
}

export function isIsoDate(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function toIsoDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const sliced = value.slice(0, 10);
  return isIsoDate(sliced) ? sliced : null;
}
