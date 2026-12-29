import type { CopilotEvidenceItem, CopilotIntent } from '@equitylensai/shared';

export type CopilotSessionRow = {
  id: string;
  user_id: string;
  symbol: string;
  exchange: string;
  title: string;
  research_project_id: string | null;
  created_at: string;
  updated_at: string;
};

export type CopilotMessageRow = {
  id: string;
  session_id: string;
  user_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  intent: string | null;
  model: string | null;
  model_version: string | null;
  prompt: string | null;
  token_usage: Record<string, unknown> | null;
  evidence_ids: string[];
  created_at: string;
};

export type CopilotRetrieval = {
  symbol: string;
  exchange: string;
  companyName: string;
  intent: CopilotIntent;
  evidence: CopilotEvidenceItem[];
  limitations: string[];
  snapshot: Record<string, unknown>;
};
