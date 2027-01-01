import type { InvestmentEvent } from '@equitylensai/shared';
import { isInvestmentEventType } from './eventCategoryMap.js';

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function extractUrl(value: string | null): string | null {
  if (!value) return null;
  const match = value.match(/https?:\/\/\S+/i);
  return match?.[0] ?? null;
}

export function mapInvestmentEventRow(row: Record<string, unknown>): InvestmentEvent | null {
  const eventTypeRaw = asString(row.event_type) ?? asString(row.eventType);
  const eventDate = asString(row.event_date) ?? asString(row.eventDate);
  const symbol = asString(row.symbol);
  const exchange = asString(row.exchange);
  const title = asString(row.title);
  const sourceProvider = asString(row.source_provider) ?? asString(row.sourceProvider);
  const id = asString(row.id);

  if (!id || !eventTypeRaw || !eventDate || !symbol || !exchange || !title || !sourceProvider) {
    return null;
  }
  if (!isInvestmentEventType(eventTypeRaw)) {
    return null;
  }

  const eventStatusRaw = asString(row.event_status) ?? asString(row.eventStatus) ?? 'scheduled';
  const verificationRaw =
    asString(row.verification_status) ?? asString(row.verificationStatus) ?? 'unverified';

  return {
    id,
    instrumentId: asString(row.instrument_id) ?? asString(row.instrumentId),
    symbol: symbol.toUpperCase(),
    exchange: exchange.toUpperCase(),
    eventType: eventTypeRaw,
    title,
    description: asString(row.description),
    eventDate: eventDate.slice(0, 10),
    eventDateConfirmed: asBoolean(row.event_date_confirmed ?? row.eventDateConfirmed, true),
    eventStatus:
      eventStatusRaw === 'completed' ||
      eventStatusRaw === 'cancelled' ||
      eventStatusRaw === 'estimated'
        ? eventStatusRaw
        : 'scheduled',
    sourceProvider,
    sourceReference: asString(row.source_reference) ?? asString(row.sourceReference),
    sourceUrl:
      asString(row.source_url) ??
      asString(row.sourceUrl) ??
      extractUrl(asString(row.description)),
    verificationStatus:
      verificationRaw === 'verified' || verificationRaw === 'provider' ? verificationRaw : 'unverified',
    timezone: asString(row.timezone) ?? 'Asia/Kolkata',
    ingestedAt: asString(row.ingested_at) ?? asString(row.ingestedAt) ?? new Date().toISOString(),
    updatedAt: asString(row.updated_at) ?? asString(row.updatedAt) ?? new Date().toISOString(),
  };
}

export function toInvestmentEventRow(
  event: InvestmentEvent,
  options: { includeSourceUrl?: boolean; eventType?: InvestmentEvent['eventType'] } = {},
): Record<string, unknown> {
  const includeSourceUrl = options.includeSourceUrl !== false;
  const description =
    !includeSourceUrl && event.sourceUrl
      ? [event.description, event.sourceUrl].filter(Boolean).join('\n')
      : event.description;

  const row: Record<string, unknown> = {
    id: event.id,
    instrument_id: event.instrumentId,
    symbol: event.symbol,
    exchange: event.exchange,
    event_type: options.eventType ?? event.eventType,
    title: event.title,
    description,
    event_date: event.eventDate,
    event_date_confirmed: event.eventDateConfirmed,
    event_status: event.eventStatus,
    source_provider: event.sourceProvider,
    source_reference: event.sourceReference,
    verification_status: event.verificationStatus,
    timezone: event.timezone,
    ingested_at: event.ingestedAt,
    updated_at: event.updatedAt,
  };

  if (includeSourceUrl) {
    row.source_url = event.sourceUrl ?? null;
  }

  return row;
}
