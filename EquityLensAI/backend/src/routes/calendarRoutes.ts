import { Router } from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/requireAuth.js';
import {
  listCalendarEvents,
  ingestSymbolCalendar,
  listEventSubscriptions,
  upsertEventSubscription,
  listEventReminders,
  createEventReminder,
} from '../controllers/calendarController.js';

export const calendarRouter = Router();

calendarRouter.get('/events', asyncHandler(listCalendarEvents));
calendarRouter.get('/events/ingest/:symbol', asyncHandler(ingestSymbolCalendar));

calendarRouter.use(asyncHandler(requireAuth));
calendarRouter.get('/subscriptions', asyncHandler(listEventSubscriptions));
calendarRouter.post('/subscriptions', asyncHandler(upsertEventSubscription));
calendarRouter.get('/reminders', asyncHandler(listEventReminders));
calendarRouter.post('/reminders', asyncHandler(createEventReminder));