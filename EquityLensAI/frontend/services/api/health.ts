import type { HealthStatus } from '@/types';
import { apiClient } from './client';

export function getHealth(signal?: AbortSignal): Promise<HealthStatus> {
  return apiClient.get<HealthStatus>('/api/v1/health', signal ? { signal } : undefined);
}

export type ReadinessStatus = {
  status: string;
  checks?: Record<string, { status: string; message?: string }>;
  timestamp?: string;
};

export function getReadiness(signal?: AbortSignal): Promise<ReadinessStatus> {
  return apiClient.get<ReadinessStatus>(
    '/api/v1/health/ready',
    signal ? { signal } : undefined,
  );
}
