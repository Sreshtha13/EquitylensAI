import type { SegmentFinancialsResponse } from '@equitylensai/shared';

export class SegmentFinancialsService {
  getSegments(symbol: string, exchange?: string): SegmentFinancialsResponse {
    return {
      symbol: symbol.trim().toUpperCase(),
      exchange: (exchange || 'NSE').toUpperCase(),
      availability: 'unavailable',
      segments: [],
      disclaimer:
        'Segment-level revenue and profit are not available from the current financial providers. No segment figures are estimated.',
      retrievedAt: new Date().toISOString(),
    };
  }
}

export const segmentFinancialsService = new SegmentFinancialsService();
