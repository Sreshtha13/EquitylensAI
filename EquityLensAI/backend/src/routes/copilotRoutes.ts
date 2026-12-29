import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { sendSuccess } from '../utils/response.js';
import { aiRateLimit } from '../middleware/aiRateLimit.js';
import { AppError } from '../utils/appError.js';
import {
  copilotRepository,
  memoryCopilotStore,
} from '../ai/copilot/repository.js';
import { createCopilotSession, runCopilotTurn } from '../ai/copilot/orchestrator.js';
import { documentService } from '../documents/service.js';
import {
  analyzeNews,
  analyzePeers,
  buildBullBear,
  explainRisk,
  quarterlyProduct,
} from '../ai/analysis/products.js';
import { GeminiClient } from '../ai/clients/gemini.js';
import { documentRepository } from '../documents/repository.js';
import { getEnv } from '../config/index.js';
import { financialService } from '../financial/financialService.js';
import {
  buildFinancialExplanation,
  FINANCIAL_EXPLANATION_METRICS,
  type FinancialExplanationMetric,
} from '../ai/copilot/financialExplanation.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

export const copilotRouter = Router();

function routeParam(value: string | string[] | undefined): string {
  if (typeof value === 'string' && value.length > 0) return value;
  throw new AppError('VALIDATION_ERROR', 'Missing route parameter.', 400);
}

copilotRouter.use(asyncHandler(requireAuth));

const createSessionSchema = z
  .object({
    symbol: z.string().trim().min(1).max(30),
    exchange: z.string().trim().min(1).max(10).optional(),
    title: z.string().trim().min(1).max(160).optional(),
    researchProjectId: z.string().uuid().nullable().optional(),
  })
  .strict();

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

const messageSchema = z
  .object({
    question: z.string().trim().min(10).max(800),
    symbol: z.string().trim().min(1).max(30).optional(),
    documentId: z.string().uuid().optional(),
  })
  .strict();

const companyQuerySchema = z.object({
  symbol: z.string().trim().min(1).max(30),
  exchange: z.string().trim().min(1).max(10).optional(),
});

copilotRouter.get(
  '/sessions',
  validate({ query: listQuerySchema }),
  asyncHandler(async (req, res) => {
    const sessions = await copilotRepository.listSessions(
      req.user!.id,
      req.query.limit ? Number(req.query.limit) : 20,
      req.query.offset ? Number(req.query.offset) : 0,
    );
    sendSuccess(res, { sessions });
  }),
);

copilotRouter.post(
  '/sessions',
  validate({ body: createSessionSchema }),
  asyncHandler(async (req, res) => {
    const session = await createCopilotSession({
      userId: req.user!.id,
      symbol: req.body.symbol,
      exchange: req.body.exchange,
      title: req.body.title,
      researchProjectId: req.body.researchProjectId ?? null,
    });
    sendSuccess(res, session, 201);
  }),
);

copilotRouter.get(
  '/sessions/:id',
  asyncHandler(async (req, res) => {
    const session = await copilotRepository.getSession(routeParam(req.params.id), req.user!.id);
    if (!session) throw new AppError('NOT_FOUND', 'Copilot session not found', 404);
    const messages = await copilotRepository.listMessages(session.id, req.user!.id, 100);
    const evidence = await copilotRepository.listSessionEvidence(session.id, req.user!.id);
    sendSuccess(res, { session, messages, evidence });
  }),
);

copilotRouter.delete(
  '/sessions/:id',
  asyncHandler(async (req, res) => {
    const deleted = await copilotRepository.deleteSession(routeParam(req.params.id), req.user!.id);
    if (!deleted) throw new AppError('NOT_FOUND', 'Copilot session not found', 404);
    sendSuccess(res, { deleted: true });
  }),
);

copilotRouter.post(
  '/sessions/:id/messages',
  aiRateLimit,
  validate({ body: messageSchema }),
  asyncHandler(async (req, res) => {
    const turn = await runCopilotTurn({
      userId: req.user!.id,
      sessionId: routeParam(req.params.id),
      question: req.body.question,
      ...(req.body.symbol ? { symbol: req.body.symbol } : {}),
      ...(req.body.documentId ? { documentId: req.body.documentId } : {}),
      ...(req.requestId ? { requestId: req.requestId } : {}),
    });
    sendSuccess(res, turn);
  }),
);

copilotRouter.get(
  '/documents',
  asyncHandler(async (req, res) => {
    sendSuccess(res, { documents: await documentService.list(req.user!.id) });
  }),
);

copilotRouter.post(
  '/documents',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw new AppError('VALIDATION_ERROR', 'PDF file is required.', 400);
    const result = await documentService.upload({
      userId: req.user!.id,
      filename: req.file.originalname,
      mimeType: req.file.mimetype,
      buffer: req.file.buffer,
      symbol: typeof req.body.symbol === 'string' ? req.body.symbol : undefined,
      exchange: typeof req.body.exchange === 'string' ? req.body.exchange : undefined,
    });
    sendSuccess(res, result, 201);
  }),
);

copilotRouter.get(
  '/documents/:id',
  asyncHandler(async (req, res) => {
    sendSuccess(res, await documentService.get(req.user!.id, routeParam(req.params.id)));
  }),
);

copilotRouter.get(
  '/documents/:id/download',
  asyncHandler(async (req, res) => {
    const file = await documentService.download(req.user!.id, routeParam(req.params.id));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename.replace(/"/g, '')}"`);
    res.send(file.buffer);
  }),
);

copilotRouter.post(
  '/documents/:id/ask',
  aiRateLimit,
  validate({
    body: z.object({ question: z.string().trim().min(10).max(800), sessionId: z.string().uuid() }).strict(),
  }),
  asyncHandler(async (req, res) => {
    const documentId = routeParam(req.params.id);
    const extraction = await documentRepository.getExtraction(documentId, req.user!.id);
    if (!extraction) throw new AppError('NOT_FOUND', 'Document not found', 404);
    const turn = await runCopilotTurn({
      userId: req.user!.id,
      sessionId: req.body.sessionId,
      question: req.body.question,
      documentId,
      ...(req.requestId ? { requestId: req.requestId } : {}),
    });
    sendSuccess(res, turn);
  }),
);

copilotRouter.post(
  '/analysis/quarterly',
  aiRateLimit,
  validate({ body: companyQuerySchema }),
  asyncHandler(async (req, res) => {
    sendSuccess(res, await quarterlyProduct(req.body.symbol, req.body.exchange ?? 'NSE'));
  }),
);

copilotRouter.post(
  '/analysis/news',
  aiRateLimit,
  validate({ body: companyQuerySchema }),
  asyncHandler(async (req, res) => {
    sendSuccess(res, await analyzeNews(req.body.symbol, req.body.exchange ?? 'NSE'));
  }),
);

copilotRouter.post(
  '/analysis/explain',
  aiRateLimit,
  validate({
    body: companyQuerySchema.extend({
      metric: z.enum(
        FINANCIAL_EXPLANATION_METRICS as unknown as [
          FinancialExplanationMetric,
          ...FinancialExplanationMetric[],
        ],
      ),
    }),
  }),
  asyncHandler(async (req, res) => {
    const analysis = await financialService.getFinancialAnalysis({
      symbol: req.body.symbol,
      exchange: req.body.exchange ?? 'NSE',
      period: 'annual',
    });
    sendSuccess(
      res,
      await buildFinancialExplanation({
        analysis,
        metric: req.body.metric as FinancialExplanationMetric,
        symbol: req.body.symbol,
        exchange: req.body.exchange ?? 'NSE',
      }),
    );
  }),
);

copilotRouter.post(
  '/analysis/bull-bear',
  validate({ body: companyQuerySchema }),
  asyncHandler(async (req, res) => {
    sendSuccess(res, await buildBullBear(req.body.symbol, req.body.exchange ?? 'NSE'));
  }),
);

copilotRouter.post(
  '/analysis/peers',
  validate({ body: companyQuerySchema }),
  asyncHandler(async (req, res) => {
    sendSuccess(res, await analyzePeers(req.body.symbol, req.body.exchange ?? 'NSE'));
  }),
);

copilotRouter.post(
  '/analysis/risk',
  validate({ body: companyQuerySchema }),
  asyncHandler(async (req, res) => {
    sendSuccess(res, await explainRisk(req.body.symbol, req.body.exchange ?? 'NSE'));
  }),
);

copilotRouter.post(
  '/documents/:id/analyze',
  aiRateLimit,
  asyncHandler(async (req, res) => {
    const detail = await documentService.get(req.user!.id, routeParam(req.params.id));
    const env = getEnv();
    if (!env.AI_RESEARCH_ENABLED || !env.GEMINI_API_KEY) {
      sendSuccess(res, {
        document: detail,
        explanation: null,
        limitations: [
          'Gemini explanation is optional and currently disabled.',
          ...(detail.extraction?.analysis
            ? []
            : ['Deterministic extraction analysis is unavailable.']),
        ],
      });
      return;
    }
    const client = new GeminiClient();
    const generated = await client.generate({
      prompt: JSON.stringify({
        extraction: detail.extraction,
        instruction: 'Summarize only extracted document text. Do not invent table figures.',
      }),
      systemInstruction: 'Use only supplied extracted text. No buy or sell language.',
      responseJsonSchema: {
        type: 'OBJECT',
        properties: { summary: { type: 'STRING' } },
        required: ['summary'],
      },
      maxOutputTokens: env.COPILOT_MAX_OUTPUT_TOKENS,
    });
    sendSuccess(res, { document: detail, explanation: generated.text });
  }),
);

export { memoryCopilotStore };
