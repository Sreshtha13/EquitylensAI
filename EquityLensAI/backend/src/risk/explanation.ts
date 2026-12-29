import type { RedFlag, RedFlagSummary } from '@equitylensai/shared';

export class RedFlagExplanationService {
  explain(summary: RedFlagSummary): {
    summary: RedFlagSummary;
    narrative: string;
    limitations: string[];
  } {
    const active = summary.flags.filter((flag) => flag.status === 'active');
    const unavailable = summary.flags.filter((flag) => flag.status === 'unavailable');
    const lines = active.map(
      (flag: RedFlag) =>
        `${flag.ruleId}: ${flag.title}. ${flag.explanation} Period: ${flag.period ?? 'unavailable'}.`,
    );
    return {
      summary,
      narrative:
        lines.length > 0
          ? lines.join(' ')
          : 'No active deterministic red flags were identified from the available verified inputs.',
      limitations: [
        'AI does not declare fraud or label a company unsafe.',
        unavailable.length > 0
          ? `${unavailable.length} rules remain unavailable because required licensed or verified inputs are missing.`
          : 'Unavailable rules are listed separately from active flags.',
        'A high or low valuation multiple alone is not treated as financial distress.',
      ],
    };
  }
}

export const redFlagExplanationService = new RedFlagExplanationService();
