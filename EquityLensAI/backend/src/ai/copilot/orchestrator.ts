import crypto from 'node:crypto';
import type { CopilotTurnResponse, ResearchMessage, ResearchSession } from '@equitylensai/shared';
import { getEnv } from '../../config/index.js';
import { AppError } from '../../utils/appError.js';
import { GeminiClient } from '../clients/gemini.js';
import type { AiClient } from '../common/types.js';
import { classifyCopilotIntent } from './intent.js';
import { retrieveCopilotContext } from './retrieval.js';
import { copilotRepository } from './repository.js';
import {
  copilotJsonSchema,
  validateCopilotModelResponse,
  type CopilotModelResponse,
} from './validation.js';
import { instrumentRepository } from '../../market/instruments/repository.js';
import { suggestedQuestionsFromEvidence } from './financialExplanation.js';

const HISTORY_LIMIT = 8;
const DISCLAIMER =
  'AI-generated research from available platform evidence. Informational only; not investment advice.';

let testClient: AiClient | null = null;
let testRetriever: typeof retrieveCopilotContext | null = null;

export function setCopilotTestClient(client: AiClient | null): void {
  testClient = client;
}

export function setCopilotTestRetriever(retriever: typeof retrieveCopilotContext | null): void {
  testRetriever = retriever;
}

function suggestedFromEvidence(
  evidence: Array<{ metric: string; value: number | string | null }>,
): string[] {
  return suggestedQuestionsFromEvidence(evidence);
}

function parseModel(text: string): CopilotModelResponse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new AppError('AI_INVALID_RESPONSE', 'The AI provider returned malformed JSON.', 502);
  }
  const value = parsed as Partial<CopilotModelResponse>;
  if (
    typeof value.answer !== 'string' ||
    !Array.isArray(value.evidenceIds) ||
    !Array.isArray(value.limitations) ||
    !Array.isArray(value.suggestedFollowUps) ||
    typeof value.companySymbol !== 'string'
  ) {
    throw new AppError('AI_INVALID_RESPONSE', 'The AI provider returned an invalid copilot payload.', 502);
  }
  return {
    answer: value.answer,
    evidenceIds: value.evidenceIds.map(String),
    limitations: value.limitations.map(String),
    suggestedFollowUps: value.suggestedFollowUps.map(String),
    companySymbol: value.companySymbol,
  };
}

export async function createCopilotSession(input: {
  userId: string;
  symbol: string;
  exchange?: string;
  title?: string;
  researchProjectId?: string | null;
}): Promise<ResearchSession> {
  const symbol = input.symbol.trim().toUpperCase().replace(/\.(NS|BO)$/i, '');
  const exchange = (input.exchange ?? 'NSE').trim().toUpperCase();
  const instrument = instrumentRepository.getBySymbol(symbol, exchange);
  if (!instrument) {
    throw new AppError('INSTRUMENT_NOT_FOUND', `No supported instrument found for ${symbol}.`, 404);
  }
  const now = new Date().toISOString();
  return copilotRepository.createSession({
    id: crypto.randomUUID(),
    userId: input.userId,
    symbol,
    exchange,
    title: input.title?.trim() || `${instrument.name} copilot`,
    researchProjectId: input.researchProjectId ?? null,
    createdAt: now,
    updatedAt: now,
  });
}

export async function runCopilotTurn(input: {
  userId: string;
  sessionId: string;
  question: string;
  symbol?: string;
  documentId?: string;
  requestId?: string;
  client?: AiClient;
}): Promise<CopilotTurnResponse> {
  const env = getEnv();
  const session = await copilotRepository.getSession(input.sessionId, input.userId);
  if (!session) {
    throw new AppError('NOT_FOUND', 'Copilot session not found', 404);
  }
  if (input.symbol && input.symbol.trim().toUpperCase() !== session.symbol) {
    throw new AppError('VALIDATION_ERROR', 'Question company does not match the selected session company.', 400);
  }

  const intent = classifyCopilotIntent(input.question);
  const retrieve = testRetriever ?? retrieveCopilotContext;
  const context = await retrieve({
    symbol: session.symbol,
    exchange: session.exchange,
    intent,
    userId: input.userId,
    question: input.question,
    ...(input.documentId ? { documentId: input.documentId } : {}),
  });

  const history = await copilotRepository.listMessages(session.id, input.userId, HISTORY_LIMIT);
  const now = new Date().toISOString();
  const userMessage: ResearchMessage = {
    id: crypto.randomUUID(),
    sessionId: session.id,
    userId: input.userId,
    role: 'user',
    content: input.question,
    intent,
    model: null,
    modelVersion: null,
    evidenceIds: [],
    createdAt: now,
  };
  await copilotRepository.appendMessage(userMessage);

  const usingTestClient = Boolean(input.client || testClient);
  if (!usingTestClient && (!env.AI_RESEARCH_ENABLED || !env.GEMINI_API_KEY)) {
    throw new AppError(
      'AI_NOT_CONFIGURED',
      'AI research is disabled. Configure GEMINI_API_KEY and set AI_RESEARCH_ENABLED=true.',
      503,
    );
  }

  const prompt = JSON.stringify({
    sessionCompany: { symbol: session.symbol, exchange: session.exchange, name: context.companyName },
    question: input.question,
    intent,
    history: history.map((message) => ({ role: message.role, content: message.content })),
    evidence: context.evidence,
    limitations: context.limitations,
    snapshot: context.snapshot,
    instructions:
      'Answer only from evidence. Cite evidence IDs. Do not invent numbers. Distinguish current quote from historical statements. No buy or sell language.',
  });

  const client = input.client ?? testClient ?? new GeminiClient();
  const startedAt = Date.now();
  let aiOutput;
  try {
    aiOutput = await client.generate({
      prompt,
      systemInstruction:
        'You are EquityLensAI copilot. Use only supplied evidence. Never invent figures, never recommend buying or selling, and never answer for a different company.',
      responseJsonSchema: copilotJsonSchema as unknown as Record<string, unknown>,
      requestId: input.requestId,
      instrument: session.symbol,
      intent,
      maxOutputTokens: env.COPILOT_MAX_OUTPUT_TOKENS,
    });
  } catch (error) {
    await copilotRepository.logUsage({
      id: crypto.randomUUID(),
      user_id: input.userId,
      session_id: session.id,
      route: 'POST /api/v1/copilot/sessions/:id/messages',
      model: env.GEMINI_MODEL,
      success: false,
      input_tokens: 0,
      output_tokens: 0,
      duration_ms: Date.now() - startedAt,
      error_code: error instanceof AppError ? error.code : 'AI_PROVIDER_UNAVAILABLE',
      created_at: new Date().toISOString(),
    });
    throw error;
  }

  const model = parseModel(aiOutput.text);
  const validated = validateCopilotModelResponse(model, context.evidence, session.symbol);
  const followUps =
    model.suggestedFollowUps.length > 0
      ? model.suggestedFollowUps.slice(0, 4)
      : suggestedFromEvidence(context.evidence);

  const assistantMessage: ResearchMessage = {
    id: crypto.randomUUID(),
    sessionId: session.id,
    userId: input.userId,
    role: 'assistant',
    content: validated.answer,
    intent,
    model: aiOutput.model,
    modelVersion: aiOutput.model,
    evidenceIds: model.evidenceIds,
    createdAt: new Date().toISOString(),
  };
  await copilotRepository.appendMessage(assistantMessage, {
    prompt,
    tokenUsage: {
      inputTokens: aiOutput.inputTokens ?? 0,
      outputTokens: aiOutput.outputTokens ?? 0,
    },
    evidence: context.evidence,
  });
  await copilotRepository.touchSession(session.id, input.userId);
  await copilotRepository.logUsage({
    id: crypto.randomUUID(),
    user_id: input.userId,
    session_id: session.id,
    route: 'POST /api/v1/copilot/sessions/:id/messages',
    model: aiOutput.model,
    model_version: aiOutput.model,
    success: true,
    input_tokens: aiOutput.inputTokens ?? 0,
    output_tokens: aiOutput.outputTokens ?? 0,
    duration_ms: Date.now() - startedAt,
    created_at: new Date().toISOString(),
  });

  const updated = (await copilotRepository.getSession(session.id, input.userId)) ?? session;
  return {
    session: updated,
    userMessage,
    assistantMessage,
    intent,
    answer: validated.answer,
    evidence: context.evidence,
    limitations: [...new Set([...context.limitations, ...validated.limitations])].slice(0, 20),
    suggestedFollowUps: followUps,
    disclaimer: DISCLAIMER,
  };
}
