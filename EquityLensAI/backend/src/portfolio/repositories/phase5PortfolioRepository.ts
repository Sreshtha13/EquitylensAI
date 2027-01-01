import { randomUUID } from 'node:crypto';
import { supabaseRest } from '../../db/postgrest.js';
import { shouldUseMemoryPersistence } from '../../db/persistence.js';
import { AppError } from '../../utils/appError.js';
import { throwPersistenceFailed } from '../../utils/persistenceError.js';
import {
  mapInvestmentEventRow,
  toInvestmentEventRow,
} from '../../calendar/investmentEventMapping.js';
import type {
  BrokerAccount,
  DividendEvent,
  DividendReceipt,
  InvestmentEvent,
  EventSubscription,
  EventReminder,
  PortfolioImportBatch,
  TaxRuleVersion,
} from '@equitylensai/shared';

class MemoryPhase5Store {
  brokers = new Map<string, BrokerAccount>();
  dividendEvents = new Map<string, DividendEvent>();
  dividendReceipts = new Map<string, DividendReceipt>();
  investmentEvents = new Map<string, InvestmentEvent>();
  subscriptions = new Map<string, EventSubscription>();
  reminders = new Map<string, EventReminder>();
  importBatches = new Map<string, PortfolioImportBatch>();
  taxRules = new Map<string, TaxRuleVersion>();

  clear(): void {
    this.brokers.clear();
    this.dividendEvents.clear();
    this.dividendReceipts.clear();
    this.investmentEvents.clear();
    this.subscriptions.clear();
    this.reminders.clear();
    this.importBatches.clear();
    this.taxRules.clear();
  }
}

export const memoryPhase5Store = new MemoryPhase5Store();

function seedDefaultTaxRule(): void {
  if (memoryPhase5Store.taxRules.size > 0) return;
  const rule: TaxRuleVersion = {
    id: randomUUID(),
    versionCode: 'IN-CG-2024.1',
    effectiveFrom: '2024-04-01',
    effectiveTo: null,
    rules: {
      equityListed: { stcgDays: 365, ltcgRatePercent: 12.5, stcgRatePercent: 20, exemptionLtcgInr: 125_000 },
      equityMutualFund: { stcgDays: 365, ltcgRatePercent: 12.5, stcgRatePercent: 20 },
      debtMutualFund: { note: 'Classify per holding period rules effective from 2023-04-01' },
    },
    createdAt: new Date().toISOString(),
  };
  memoryPhase5Store.taxRules.set(rule.id, rule);
}

seedDefaultTaxRule();

let investmentEventSchema = {
  includeSourceUrl: true,
  allowBoardMeeting: true,
  probed: false,
};

async function probeInvestmentEventSchema(): Promise<void> {
  if (investmentEventSchema.probed || shouldUseMemoryPersistence()) return;
  investmentEventSchema.probed = true;
  try {
    await supabaseRest('investment_events?select=source_url&limit=1');
  } catch (error) {
    if (/source_url/i.test(persistenceErrorText(error))) {
      investmentEventSchema.includeSourceUrl = false;
    }
  }
}

function persistenceErrorText(error: unknown): string {
  if (error instanceof AppError) {
    const details = error.details as { errorBody?: string } | undefined;
    return `${error.message} ${details?.errorBody ?? ''}`;
  }
  return error instanceof Error ? error.message : String(error);
}

async function writeInvestmentEventRow(
  event: InvestmentEvent,
): Promise<InvestmentEvent> {
  const attemptWrite = async () => {
    const { data, ok } = await supabaseRest<Array<Record<string, unknown>>>(
      'investment_events?on_conflict=source_provider,source_reference',
      {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify(
          toInvestmentEventRow(event, {
            includeSourceUrl: investmentEventSchema.includeSourceUrl,
            eventType:
              event.eventType === 'board_meeting' && !investmentEventSchema.allowBoardMeeting
                ? 'other'
                : event.eventType,
          }),
        ),
      },
    );
    if (!ok) throwPersistenceFailed('investment event upsert');
    const mapped = data?.[0] ? mapInvestmentEventRow(data[0]) : event;
    if (!mapped) throwPersistenceFailed('investment event upsert mapping');
    return mapped;
  };

  await probeInvestmentEventSchema();

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await attemptWrite();
    } catch (error) {
      lastError = error;
      const text = persistenceErrorText(error);
      let adjusted = false;
      if (investmentEventSchema.includeSourceUrl && /source_url/i.test(text)) {
        investmentEventSchema.includeSourceUrl = false;
        adjusted = true;
      }
      if (
        investmentEventSchema.allowBoardMeeting &&
        event.eventType === 'board_meeting' &&
        /event_type|check constraint|investment_events_event_type_check/i.test(text)
      ) {
        investmentEventSchema.allowBoardMeeting = false;
        adjusted = true;
      }
      if (!adjusted) throw error;
    }
  }
  throw lastError;
}

export const phase5PortfolioRepository = {
  // ─── Brokers ───────────────────────────────────────────────────────────────
  async listBrokers(userId: string, portfolioId: string): Promise<BrokerAccount[]> {
    if (!shouldUseMemoryPersistence()) {
      const { data, ok } = await supabaseRest<BrokerAccount[]>(
        `broker_accounts?user_id=eq.${encodeURIComponent(userId)}&portfolio_id=eq.${encodeURIComponent(portfolioId)}&order=created_at.asc`,
      );
      if (ok && data) return data;
      throwPersistenceFailed('broker list');
    }
    return Array.from(memoryPhase5Store.brokers.values()).filter(
      (b) => b.userId === userId && b.portfolioId === portfolioId,
    );
  },

  async createBroker(account: BrokerAccount): Promise<BrokerAccount> {
    if (!shouldUseMemoryPersistence()) {
      await supabaseRest('broker_accounts', {
        method: 'POST',
        body: JSON.stringify({
          id: account.id,
          user_id: account.userId,
          portfolio_id: account.portfolioId,
          broker_name: account.brokerName,
          account_label: account.accountLabel,
          account_number_masked: account.accountNumberMasked,
          is_primary: account.isPrimary,
          created_at: account.createdAt,
          updated_at: account.updatedAt,
        }),
      });
    }
    memoryPhase5Store.brokers.set(account.id, account);
    return account;
  },

  async deleteBroker(id: string, userId: string): Promise<boolean> {
    const existing = memoryPhase5Store.brokers.get(id);
    if (existing && existing.userId !== userId) return false;
    if (!shouldUseMemoryPersistence()) {
      await supabaseRest(`broker_accounts?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`, {
        method: 'DELETE',
      });
    }
    memoryPhase5Store.brokers.delete(id);
    return true;
  },

  // ─── Investment events ─────────────────────────────────────────────────────
  async listInvestmentEvents(filters: {
    from?: string;
    to?: string;
    symbol?: string;
    exchange?: string;
    eventType?: string;
    limit?: number;
  }): Promise<InvestmentEvent[]> {
    const limit = filters.limit ?? 500;
    if (!shouldUseMemoryPersistence()) {
      let query = `investment_events?order=event_date.asc&limit=${limit}`;
      if (filters.from) query += `&event_date=gte.${encodeURIComponent(filters.from)}`;
      if (filters.to) query += `&event_date=lte.${encodeURIComponent(filters.to)}`;
      if (filters.symbol) query += `&symbol=eq.${encodeURIComponent(filters.symbol.toUpperCase())}`;
      if (filters.exchange) query += `&exchange=eq.${encodeURIComponent(filters.exchange)}`;
      if (filters.eventType) query += `&event_type=eq.${encodeURIComponent(filters.eventType)}`;
      const { data, ok } = await supabaseRest<Array<Record<string, unknown>>>(query);
      if (ok && data) {
        return data
          .map((row) => mapInvestmentEventRow(row))
          .filter((event): event is InvestmentEvent => event !== null);
      }
      throwPersistenceFailed('investment event list');
    }
    let events = Array.from(memoryPhase5Store.investmentEvents.values());
    if (filters.from) events = events.filter((e) => e.eventDate >= filters.from!);
    if (filters.to) events = events.filter((e) => e.eventDate <= filters.to!);
    if (filters.symbol) events = events.filter((e) => e.symbol === filters.symbol!.toUpperCase());
    if (filters.exchange) events = events.filter((e) => e.exchange === filters.exchange);
    if (filters.eventType) events = events.filter((e) => e.eventType === filters.eventType);
    return events.sort((a, b) => a.eventDate.localeCompare(b.eventDate)).slice(0, limit);
  },

  async findInvestmentEventBySource(
    sourceProvider: string,
    sourceReference: string,
  ): Promise<InvestmentEvent | null> {
    if (!shouldUseMemoryPersistence()) {
      const { data, ok } = await supabaseRest<Array<Record<string, unknown>>>(
        `investment_events?source_provider=eq.${encodeURIComponent(sourceProvider)}&source_reference=eq.${encodeURIComponent(sourceReference)}&limit=1`,
      );
      if (!ok) throwPersistenceFailed('investment event lookup');
      const row = data?.[0];
      return row ? mapInvestmentEventRow(row) : null;
    }
    return (
      Array.from(memoryPhase5Store.investmentEvents.values()).find(
        (event) =>
          event.sourceProvider === sourceProvider && event.sourceReference === sourceReference,
      ) ?? null
    );
  },

  async upsertInvestmentEvent(event: InvestmentEvent): Promise<InvestmentEvent> {
    if (!event.sourceReference) {
      throwPersistenceFailed('investment event upsert missing source_reference');
    }

    const existing = await this.findInvestmentEventBySource(
      event.sourceProvider,
      event.sourceReference,
    );
    const persisted: InvestmentEvent = {
      ...event,
      id: existing?.id ?? event.id,
      ingestedAt: existing?.ingestedAt ?? event.ingestedAt,
      updatedAt: new Date().toISOString(),
    };

    if (!shouldUseMemoryPersistence()) {
      const mapped = await writeInvestmentEventRow(persisted);
      memoryPhase5Store.investmentEvents.set(mapped.id, mapped);
      return mapped;
    }

    if (existing && existing.id !== persisted.id) {
      memoryPhase5Store.investmentEvents.delete(existing.id);
    }
    memoryPhase5Store.investmentEvents.set(persisted.id, persisted);
    return persisted;
  },

  // ─── Subscriptions & reminders ─────────────────────────────────────────────
  async listSubscriptions(userId: string): Promise<EventSubscription[]> {
    if (!shouldUseMemoryPersistence()) {
      const { data, ok } = await supabaseRest<EventSubscription[]>(
        `event_subscriptions?user_id=eq.${encodeURIComponent(userId)}`,
      );
      if (ok && data) return data;
      throwPersistenceFailed('event subscription list');
    }
    return Array.from(memoryPhase5Store.subscriptions.values()).filter((s) => s.userId === userId);
  },

  async upsertSubscription(sub: EventSubscription): Promise<EventSubscription> {
    memoryPhase5Store.subscriptions.set(sub.id, sub);
    return sub;
  },

  async listReminders(userId: string): Promise<EventReminder[]> {
    return Array.from(memoryPhase5Store.reminders.values()).filter((r) => r.userId === userId);
  },

  async createReminder(reminder: EventReminder): Promise<EventReminder> {
    memoryPhase5Store.reminders.set(reminder.id, reminder);
    return reminder;
  },

  async listDividendEvents(symbol?: string, exchange?: string): Promise<DividendEvent[]> {
    let events = Array.from(memoryPhase5Store.dividendEvents.values());
    if (symbol) events = events.filter((e) => e.symbol === symbol.toUpperCase());
    if (exchange) events = events.filter((e) => e.exchange === exchange);
    return events;
  },

  async upsertDividendEvent(event: DividendEvent): Promise<DividendEvent> {
    memoryPhase5Store.dividendEvents.set(event.id, event);
    return event;
  },

  async listDividendReceipts(userId: string, portfolioId: string): Promise<DividendReceipt[]> {
    return Array.from(memoryPhase5Store.dividendReceipts.values()).filter(
      (r) => r.userId === userId && r.portfolioId === portfolioId,
    );
  },

  async saveImportBatch(batch: PortfolioImportBatch): Promise<PortfolioImportBatch> {
    memoryPhase5Store.importBatches.set(batch.id, batch);
    return batch;
  },

  async getActiveTaxRule(asOf: string): Promise<TaxRuleVersion | null> {
    const rules = Array.from(memoryPhase5Store.taxRules.values()).filter(
      (r) => r.effectiveFrom <= asOf && (r.effectiveTo === null || r.effectiveTo >= asOf),
    );
    return rules.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0] ?? null;
  },
};