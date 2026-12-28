export type DatabaseStatus = 'unconfigured' | 'ready' | 'error';

export type DatabaseClient = {
  isConfigured(): boolean;
  getStatus(): DatabaseStatus;
  ping(timeoutMs?: number): Promise<{ ok: boolean; latencyMs: number }>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
};
