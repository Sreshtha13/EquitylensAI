import { apiClient } from './client';

export type IngestionJob = {
  id: string;
  jobType: string;
  status: string;
  startedAt?: string;
  completedAt?: string;
  error?: string | null;
};

export async function listIngestionJobs(): Promise<IngestionJob[]> {
  return apiClient.get<IngestionJob[]>('/api/v1/admin/ingestion/jobs');
}

export async function triggerStockMasterJob(): Promise<{ jobId: string }> {
  return apiClient.post<{ jobId: string }>('/api/v1/admin/ingestion/jobs/stock-master', {});
}

export async function triggerEodBatchJob(): Promise<{ jobId: string }> {
  return apiClient.post<{ jobId: string }>('/api/v1/admin/ingestion/jobs/eod-batch', {});
}

export async function listDataQualityChecks(): Promise<
  Array<{ id: string; checkType: string; status: string; details?: unknown }>
> {
  return apiClient.get('/api/v1/admin/data-quality');
}

export async function getProviderHealthAdmin(): Promise<Record<string, unknown>> {
  return apiClient.get('/api/v1/admin/providers/health');
}