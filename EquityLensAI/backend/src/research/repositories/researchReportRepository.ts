import { supabaseRest } from '../../db/postgrest.js';
import { shouldUseMemoryPersistence } from '../../db/persistence.js';
import { AppError } from '../../utils/appError.js';
import type {
  ResearchReport,
  ResearchReportStatus,
  ResearchReportVersion,
} from '@equitylensai/shared';
import type { ResearchReportRow, ResearchReportVersionRow } from '../types.js';

class MemoryResearchReportStore {
  reports = new Map<string, ResearchReport>();
  versions = new Map<string, ResearchReportVersion[]>();

  clear(): void {
    this.reports.clear();
    this.versions.clear();
  }
}

export const memoryResearchReportStore = new MemoryResearchReportStore();

function mapRowToDomain(row: ResearchReportRow): ResearchReport {
  return {
    id: row.id,
    researchProjectId: row.research_project_id,
    userId: row.user_id,
    title: row.title,
    templateId: row.template_id,
    status: row.status as ResearchReportStatus,
    schemaVersion: row.schema_version,
    version: row.version ?? 1,
    sections: row.sections ?? [],
    evidence: row.evidence ?? [],
    notes: row.notes ?? [],
    generatedAt: row.generated_at ?? null,
    lastRefreshedAt: row.last_refreshed_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapVersionRowToDomain(row: ResearchReportVersionRow): ResearchReportVersion {
  return {
    id: row.id,
    reportId: row.report_id,
    versionNumber: row.version_number,
    contentSnapshot: row.content_snapshot,
    summaryNotes: row.summary_notes ?? null,
    createdAt: row.created_at,
    createdBy: row.created_by,
  };
}

export class ResearchReportRepository {
  async listByProject(projectId: string, userId: string): Promise<ResearchReport[]> {
    if (shouldUseMemoryPersistence()) {
      return Array.from(memoryResearchReportStore.reports.values())
        .filter((r) => r.researchProjectId === projectId && r.userId === userId)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }

    const res = await supabaseRest<ResearchReportRow[]>(
      `research_reports?research_project_id=eq.${encodeURIComponent(projectId)}&user_id=eq.${encodeURIComponent(userId)}&order=updated_at.desc`,
    );
    return (res.data ?? []).map(mapRowToDomain);
  }

  async getById(id: string, userId: string): Promise<ResearchReport | null> {
    if (shouldUseMemoryPersistence()) {
      const item = memoryResearchReportStore.reports.get(id);
      if (item && item.userId === userId) {
        return item;
      }
      return null;
    }

    const res = await supabaseRest<ResearchReportRow[]>(
      `research_reports?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
    );
    return res.data?.[0] ? mapRowToDomain(res.data[0]) : null;
  }

  async create(report: ResearchReport): Promise<ResearchReport> {
    if (shouldUseMemoryPersistence()) {
      memoryResearchReportStore.reports.set(report.id, report);
      return report;
    }

    const res = await supabaseRest<ResearchReportRow[]>('research_reports', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        id: report.id,
        research_project_id: report.researchProjectId,
        user_id: report.userId,
        title: report.title,
        template_id: report.templateId,
        status: report.status,
        schema_version: report.schemaVersion,
        version: report.version,
        sections: report.sections,
        evidence: report.evidence,
        notes: report.notes,
        generated_at: report.generatedAt ?? null,
        last_refreshed_at: report.lastRefreshedAt ?? null,
        created_at: report.createdAt,
        updated_at: report.updatedAt,
      }),
    });
    if (!res.data?.[0]) {
      throw new AppError('PERSISTENCE_FAILED', 'Research report write was not confirmed by the database', 502);
    }
    return mapRowToDomain(res.data[0]);
  }

  async update(
    id: string,
    userId: string,
    updates: Partial<Pick<ResearchReport, 'title' | 'status' | 'sections' | 'evidence' | 'notes' | 'version' | 'generatedAt' | 'lastRefreshedAt'>>,
  ): Promise<ResearchReport | null> {
    if (shouldUseMemoryPersistence()) {
      const local = memoryResearchReportStore.reports.get(id);
      if (!local || local.userId !== userId) {
        return null;
      }
      const updatedLocal: ResearchReport = {
        ...local,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      memoryResearchReportStore.reports.set(id, updatedLocal);
      return updatedLocal;
    }

    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (updates.title !== undefined) payload['title'] = updates.title;
    if (updates.status !== undefined) payload['status'] = updates.status;
    if (updates.sections !== undefined) payload['sections'] = updates.sections;
    if (updates.evidence !== undefined) payload['evidence'] = updates.evidence;
    if (updates.notes !== undefined) payload['notes'] = updates.notes;
    if (updates.version !== undefined) payload['version'] = updates.version;
    if (updates.generatedAt !== undefined) payload['generated_at'] = updates.generatedAt;
    if (updates.lastRefreshedAt !== undefined) payload['last_refreshed_at'] = updates.lastRefreshedAt;

    const res = await supabaseRest<ResearchReportRow[]>(
      `research_reports?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(payload),
      },
    );
    return res.data?.[0] ? mapRowToDomain(res.data[0]) : null;
  }

  async delete(id: string, userId: string): Promise<boolean> {
    if (shouldUseMemoryPersistence()) {
      const local = memoryResearchReportStore.reports.get(id);
      if (local && local.userId === userId) {
        memoryResearchReportStore.reports.delete(id);
        memoryResearchReportStore.versions.delete(id);
        return true;
      }
      return false;
    }

    await supabaseRest(
      `research_reports?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
    );
    return true;
  }

  async createVersion(version: ResearchReportVersion): Promise<ResearchReportVersion> {
    if (shouldUseMemoryPersistence()) {
      const list = memoryResearchReportStore.versions.get(version.reportId) ?? [];
      list.push(version);
      memoryResearchReportStore.versions.set(version.reportId, list);
      return version;
    }

    const res = await supabaseRest<ResearchReportVersionRow[]>('research_report_versions', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        id: version.id,
        report_id: version.reportId,
        version_number: version.versionNumber,
        content_snapshot: version.contentSnapshot,
        summary_notes: version.summaryNotes,
        created_at: version.createdAt,
        created_by: version.createdBy,
      }),
    });
    if (!res.data?.[0]) {
      throw new AppError('PERSISTENCE_FAILED', 'Research report version write was not confirmed by the database', 502);
    }
    return mapVersionRowToDomain(res.data[0]);
  }

  async listVersions(reportId: string): Promise<ResearchReportVersion[]> {
    if (shouldUseMemoryPersistence()) {
      const list = memoryResearchReportStore.versions.get(reportId) ?? [];
      return [...list].sort((a, b) => b.versionNumber - a.versionNumber);
    }

    const res = await supabaseRest<ResearchReportVersionRow[]>(
      `research_report_versions?report_id=eq.${encodeURIComponent(reportId)}&order=version_number.desc`,
    );
    return (res.data ?? []).map(mapVersionRowToDomain);
  }
}

export const researchReportRepository = new ResearchReportRepository();
