import type { Request, Response } from 'express';
import { calendarService } from '../calendar/calendarService.js';
import { sendSuccess } from '../utils/response.js';
import { AppError } from '../utils/appError.js';

export async function listCalendarEvents(req: Request, res: Response): Promise<void> {
  const from = typeof req.query.from === 'string' ? req.query.from : undefined;
  const to = typeof req.query.to === 'string' ? req.query.to : undefined;
  const symbol = typeof req.query.symbol === 'string' ? req.query.symbol : undefined;
  const exchange = typeof req.query.exchange === 'string' ? req.query.exchange : undefined;
  const eventType = typeof req.query.eventType === 'string' ? req.query.eventType : undefined;
  const watchlistSymbols =
    typeof req.query.symbols === 'string'
      ? req.query.symbols.split(',').map((s) => s.trim().toUpperCase())
      : undefined;

  const filters: {
    from?: string;
    to?: string;
    symbol?: string;
    exchange?: string;
    eventType?: string;
    watchlistSymbols?: string[];
    limit?: number;
  } = {
    limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 500,
  };
  if (from) filters.from = from;
  if (to) filters.to = to;
  if (symbol) filters.symbol = symbol;
  if (exchange) filters.exchange = exchange;
  if (eventType) filters.eventType = eventType;
  if (watchlistSymbols) filters.watchlistSymbols = watchlistSymbols;

  const events = await calendarService.listEvents(filters);
  sendSuccess(res, { events });
}

export async function ingestSymbolCalendar(req: Request, res: Response): Promise<void> {
  const symbol = req.params.symbol!;
  const exchange = (req.query.exchange as string) || 'NSE';
  const events = await calendarService.ingestSymbolEvents(symbol, exchange);
  sendSuccess(res, { ingested: events.length, events });
}

export async function listEventSubscriptions(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('UNAUTHORIZED', 'User not authenticated', 401);
  const subs = await calendarService.listSubscriptions(req.user.id);
  sendSuccess(res, subs);
}

export async function upsertEventSubscription(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('UNAUTHORIZED', 'User not authenticated', 401);
  const sub = await calendarService.upsertSubscription(req.user.id, req.body);
  sendSuccess(res, sub, 201);
}

export async function listEventReminders(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('UNAUTHORIZED', 'User not authenticated', 401);
  const reminders = await calendarService.listReminders(req.user.id);
  sendSuccess(res, reminders);
}

export async function createEventReminder(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new AppError('UNAUTHORIZED', 'User not authenticated', 401);
  const { eventId, remindAt } = req.body as { eventId: string; remindAt: string };
  const reminder = await calendarService.createReminder(req.user.id, eventId, remindAt);
  sendSuccess(res, reminder, 201);
}