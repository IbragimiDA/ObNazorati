import { ChannelStatus, Household } from './types';

/**
 * Computes active households for a set of streetIds without duplicates (FR-03).
 */
export function computeAffectedHouseholds(
  households: Household[],
  streetIds: string[],
  includeReserveIfStreetSelected = true,
): Household[] {
  const streetSet = new Set(streetIds);
  const seenIds = new Set<string>();
  const result: Household[] = [];

  for (const h of households) {
    if (!h.active) continue;
    if (h.isReserve && !includeReserveIfStreetSelected) continue;
    if (!streetSet.has(h.streetId)) continue;
    if (seenIds.has(h.id)) continue;
    seenIds.add(h.id);
    result.push(h);
  }

  return result;
}

export function getChannelStatus(h: Household): ChannelStatus {
  if (h.channel === 'none') return 'missing';
  if (h.channelUnavailable) return 'unavailable';
  if (!h.verified) return 'unverified';
  return 'verified';
}

export function getStreetReadinessIndex(households: Household[], streetId: string): {
  total: number;
  ready: number;
  percent: number;
} {
  const onStreet = households.filter((h) => h.active && h.streetId === streetId);
  const total = onStreet.length;
  if (total === 0) return { total: 0, ready: 0, percent: 0 };
  const ready = onStreet.filter((h) => getChannelStatus(h) === 'verified').length;
  return {
    total,
    ready,
    percent: Math.round((ready / total) * 1000) / 10,
  };
}
