import type { ResearchEvidenceItem, ResearchReportSection } from '@equitylensai/shared';

export function assembledEvidenceIsUsable(
  sections: ResearchReportSection[],
  evidence: ResearchEvidenceItem[],
): { ok: boolean; reason: string | null } {
  if (evidence.length === 0) {
    return { ok: false, reason: 'No verified evidence was assembled for AI drafting.' };
  }
  if (sections.some((section) => !section.content.trim())) {
    return { ok: false, reason: 'One or more assembled sections are empty.' };
  }
  const evidenceIds = new Set(evidence.map((item) => item.id));
  for (const section of sections) {
    for (const id of section.evidenceIds) {
      if (!evidenceIds.has(id)) {
        return { ok: false, reason: `Section ${section.sectionType} cites unknown evidence.` };
      }
    }
  }
  return { ok: true, reason: null };
}
