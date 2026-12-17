import {
  AppealCategory,
  AppealPriority,
  AppealStatus,
  DistrictId,
  Outage,
  ResidentAppeal,
  Street,
} from './types';

export function computeAppealPriority(category: AppealCategory): AppealPriority {
  if (category === 'leak' || category === 'water_quality' || category === 'no_water') {
    return 'high';
  }
  if (category === 'low_pressure' || category === 'notification_error') {
    return 'medium';
  }
  return 'normal';
}

export function generateTicketNumber(existingAppeals: ResidentAppeal[]): string {
  const nextNum = existingAppeals.length + 1;
  return `OBN-2026-${String(nextNum).padStart(4, '0')}`;
}

export function createResidentAppealRecord(params: {
  existingAppeals: ResidentAppeal[];
  clientRequestId?: string;
  householdId: string;
  districtId: DistrictId;
  streetId: string;
  address: string;
  category: AppealCategory;
  description: string;
  photoName?: string;
  photoDataUrl?: string;
  nowIso: string;
}): { appeal: ResidentAppeal; deduplicated: boolean } {
  if (params.clientRequestId) {
    const existing = params.existingAppeals.find(
      (a) => a.clientRequestId === params.clientRequestId,
    );
    if (existing) {
      return { appeal: existing, deduplicated: true };
    }
  }

  const id = `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const ticketNumber = generateTicketNumber(params.existingAppeals);
  const priority = computeAppealPriority(params.category);

  const appeal: ResidentAppeal = {
    id,
    ticketNumber,
    clientRequestId: params.clientRequestId,
    householdId: params.householdId,
    districtId: params.districtId,
    streetId: params.streetId,
    address: params.address.trim(),
    category: params.category,
    priority,
    description: params.description.trim(),
    photoName: params.photoName,
    photoDataUrl: params.photoDataUrl,
    status: 'registered',
    messages: [
      {
        id: `msg-${Date.now()}-init`,
        senderRole: 'resident',
        senderLabel: `Житель ${params.householdId}`,
        text: params.description.trim(),
        createdAt: params.nowIso,
        readByResident: true,
        readByOperator: false,
      },
    ],
    statusHistory: [
      {
        id: `st-${Date.now()}-init`,
        fromStatus: null,
        toStatus: 'registered',
        actor: `Житель ${params.householdId}`,
        note: `Зарегистрировано обращение ${ticketNumber}`,
        at: params.nowIso,
      },
    ],
    createdAt: params.nowIso,
    updatedAt: params.nowIso,
  };

  return { appeal, deduplicated: false };
}

export function isAppealOverdue(
  appeal: ResidentAppeal,
  overdueHours: number,
  nowIso: string = new Date().toISOString(),
): boolean {
  if (appeal.status !== 'registered') return false;
  const createdMs = Date.parse(appeal.createdAt);
  const nowMs = Date.parse(nowIso);
  if (Number.isNaN(createdMs) || Number.isNaN(nowMs)) return false;
  return nowMs - createdMs >= overdueHours * 3600 * 1000;
}

export function getUnreadCountForResident(
  appeals: ResidentAppeal[],
  householdId: string,
): number {
  return appeals
    .filter((a) => a.householdId === householdId)
    .reduce(
      (sum, a) =>
        sum + a.messages.filter((m) => m.senderRole === 'operator' && !m.readByResident).length,
      0,
    );
}

export function getUnreadCountForOperator(
  appeals: ResidentAppeal[],
  districtId?: DistrictId | 'all',
): number {
  return appeals
    .filter((a) => !districtId || districtId === 'all' || a.districtId === districtId)
    .reduce(
      (sum, a) =>
        sum + a.messages.filter((m) => m.senderRole === 'resident' && !m.readByOperator).length,
      0,
    );
}

export interface AppealAnalyticsSummary {
  total: number;
  openCount: number;
  closedCount: number;
  reopenedCount: number;
  needingFollowUpCount: number;
  closedPercent: number | null;
  reopenedPercent: number | null;
  avgFirstResponseMinutes: number | null;
}

export function computeAppealAnalytics(appeals: ResidentAppeal[]): AppealAnalyticsSummary {
  const total = appeals.length;
  if (total === 0) {
    return {
      total: 0,
      openCount: 0,
      closedCount: 0,
      reopenedCount: 0,
      needingFollowUpCount: 0,
      closedPercent: null,
      reopenedPercent: null,
      avgFirstResponseMinutes: null,
    };
  }

  const closedCount = appeals.filter((a) => a.status === 'closed').length;
  const reopenedCount = appeals.filter(
    (a) =>
      a.status === 'reopened' || a.statusHistory.some((h) => h.toStatus === 'reopened'),
  ).length;
  const openCount = total - closedCount;
  const needingFollowUpCount = appeals.filter(
    (a) =>
      a.status === 'awaiting_clarification' ||
      (a.status === 'solution_sent' && !a.residentConfirmed),
  ).length;

  const responseMinutes: number[] = [];
  for (const a of appeals) {
    if (a.firstResponseAt) {
      const start = Date.parse(a.createdAt);
      const first = Date.parse(a.firstResponseAt);
      if (!Number.isNaN(start) && !Number.isNaN(first) && first >= start) {
        responseMinutes.push(Math.round((first - start) / 60000));
      }
    }
  }

  const avgFirstResponseMinutes =
    responseMinutes.length > 0
      ? Math.round(responseMinutes.reduce((s, v) => s + v, 0) / responseMinutes.length)
      : null;

  return {
    total,
    openCount,
    closedCount,
    reopenedCount,
    needingFollowUpCount,
    closedPercent: Math.round((closedCount / total) * 1000) / 10,
    reopenedPercent: Math.round((reopenedCount / total) * 1000) / 10,
    avgFirstResponseMinutes,
  };
}

export interface AppealGroup {
  key: string;
  label: string;
  appeals: ResidentAppeal[];
}

export function groupAppealsByIncidentOrStreet(
  appeals: ResidentAppeal[],
  streets: Street[],
  outages: Outage[],
): AppealGroup[] {
  const map = new Map<string, AppealGroup>();

  for (const appeal of appeals) {
    const outage = appeal.linkedOutageId
      ? outages.find((o) => o.id === appeal.linkedOutageId)
      : undefined;
    const street = streets.find((s) => s.id === appeal.streetId);

    const key = outage ? `outage:${outage.id}` : `street:${appeal.streetId}`;
    const label = outage
      ? `Инцидент: ${outage.title}`
      : `Улица / мкр.: ${street?.nameRu ?? appeal.streetId}`;

    const existing = map.get(key);
    if (existing) {
      existing.appeals.push(appeal);
    } else {
      map.set(key, { key, label, appeals: [appeal] });
    }
  }

  return Array.from(map.values());
}

export const APPEAL_STATUS_ORDER: AppealStatus[] = [
  'registered',
  'in_progress',
  'awaiting_clarification',
  'solution_sent',
  'closed',
  'reopened',
];
