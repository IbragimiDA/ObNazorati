import {
  Acknowledgement,
  ConfirmationStatus,
  NotificationVersion,
  Recipient,
} from './types';

/**
 * Section 8.5: An acknowledgement is valid for version `v` ONLY if:
 * - answer === 'received'
 * - ack.outageId === v.outageId
 * - ack.scheduleRev === v.scheduleRev
 */
export function isHouseholdConfirmedForVersion(
  householdId: string,
  version: NotificationVersion,
  acknowledgements: Acknowledgement[],
): boolean {
  const latest = getLatestAcknowledgementForHousehold(householdId, version.outageId, acknowledgements);
  if (!latest) return false;
  return latest.answer === 'received' && latest.scheduleRev === version.scheduleRev;
}

export function getLatestAcknowledgementForHousehold(
  householdId: string,
  outageId: string,
  acknowledgements: Acknowledgement[],
): Acknowledgement | undefined {
  const matching = acknowledgements
    .filter((a) => a.outageId === outageId && a.householdId === householdId)
    .sort((a, b) => a.at.localeCompare(b.at));
  return matching[matching.length - 1];
}

export function getConfirmationStatus(
  householdId: string,
  version: NotificationVersion,
  acknowledgements: Acknowledgement[],
  allVersions: NotificationVersion[],
): { status: ConfirmationStatus; staleVersionNo?: number } {
  const latest = getLatestAcknowledgementForHousehold(
    householdId,
    version.outageId,
    acknowledgements,
  );
  if (!latest) {
    return { status: 'pending' };
  }

  if (latest.scheduleRev < version.scheduleRev) {
    if (latest.answer === 'received') {
      const ackVersion = allVersions.find((v) => v.id === latest.versionId);
      return { status: 'stale', staleVersionNo: ackVersion?.versionNo ?? latest.scheduleRev };
    }
    return { status: 'pending' };
  }

  if (latest.scheduleRev === version.scheduleRev) {
    if (latest.answer === 'received') return { status: 'confirmed' };
    if (latest.answer === 'not_received') return { status: 'not_received' };
    if (latest.answer === 'needs_clarification') return { status: 'needs_clarification' };
    if (latest.answer === 'no_answer') return { status: 'no_answer' };
  }

  return { status: 'pending' };
}

export interface CoverageStats {
  activeCount: number;
  confirmedCount: number;
  percent: number | null; // null when 0 recipients -> "нет получателей"
  formattedPercent: string;
}

/**
 * Section 8.5:
 * coverage(v) = unique(confirmed in v.active) / v.active.length
 */
export function computeCoverage(
  version: NotificationVersion,
  recipients: Recipient[],
  acknowledgements: Acknowledgement[],
): CoverageStats {
  const activeRecipients = recipients.filter(
    (r) => r.versionId === version.id && !r.isRemoved,
  );
  const activeCount = activeRecipients.length;
  if (activeCount === 0) {
    return {
      activeCount: 0,
      confirmedCount: 0,
      percent: null,
      formattedPercent: 'нет получателей',
    };
  }

  const confirmedIds = new Set<string>();
  for (const r of activeRecipients) {
    if (isHouseholdConfirmedForVersion(r.householdId, version, acknowledgements)) {
      confirmedIds.add(r.householdId);
    }
  }

  const confirmedCount = confirmedIds.size;
  const raw = (confirmedCount / activeCount) * 100;
  const percent = Math.round(raw * 10) / 10;
  return {
    activeCount,
    confirmedCount,
    percent,
    formattedPercent: `${percent}%`,
  };
}
