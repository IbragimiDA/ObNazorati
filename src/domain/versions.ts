import {
  Acknowledgement,
  AuditLogEntry,
  DeliveryAttempt,
  Household,
  NotificationVersion,
  Outage,
  OutageDraft,
  PublishPreview,
  Recipient,
  Street,
  VersionStatusKind,
} from './types';
import { getConfirmationStatus } from './coverage';
import { computeAffectedHouseholds, getChannelStatus } from './recipients';
import { buildNotificationTexts } from './templates';
import { findConflictingOutages, validateOutageDraft } from './validation';

/**
 * Section 8.5: Schedule revision increases ONLY when date, startTime, restoreDate,
 * restoreTime, important flag, or cancellation/restoration changes.
 * Adding/removing a street WITHOUT changing date/time keeps the same scheduleRev!
 */
export function hasScheduleChanged(
  prev: NotificationVersion | null | undefined,
  draft: OutageDraft,
  statusKind: VersionStatusKind,
): boolean {
  if (!prev) return true;
  if (draft.important) return true;
  if (statusKind === 'cancelled' || statusKind === 'restored') return true;
  const prevRestoreDate = prev.restoreDate || prev.date;
  const draftRestoreDate = draft.restoreDate || draft.date;
  return (
    prev.date !== draft.date ||
    prev.startTime !== draft.startTime ||
    prevRestoreDate !== draftRestoreDate ||
    prev.restoreTime !== draft.restoreTime
  );
}

export function buildPublishPreview(params: {
  outage: Outage;
  draft: OutageDraft;
  allOutages: Outage[];
  versions: NotificationVersion[];
  recipients: Recipient[];
  households: Household[];
  attempts: DeliveryAttempt[];
  acknowledgements: Acknowledgement[];
  statusKind?: VersionStatusKind;
}): PublishPreview {
  const {
    outage,
    draft,
    allOutages,
    versions,
    recipients,
    households,
    attempts,
    acknowledgements,
    statusKind = outage.currentVersionId ? 'updated' : 'initial',
  } = params;

  const prev = outage.currentVersionId
    ? versions.find((v) => v.id === outage.currentVersionId) ?? null
    : null;

  const nextVersionNo = prev ? prev.versionNo + 1 : 1;
  const scheduleChanged = hasScheduleChanged(prev, draft, statusKind);
  const nextScheduleRev = prev
    ? scheduleChanged
      ? prev.scheduleRev + 1
      : prev.scheduleRev
    : 1;

  const prevStreetSet = new Set(prev?.streetIds ?? []);
  const nextStreetSet = new Set(draft.streetIds);

  const addedStreetIds = draft.streetIds.filter((s) => !prevStreetSet.has(s));
  const removedStreetIds = (prev?.streetIds ?? []).filter((s) => !nextStreetSet.has(s));

  const prevActiveHouseholdIds = new Set(
    prev
      ? recipients
          .filter((r) => r.versionId === prev.id && !r.isRemoved)
          .map((r) => r.householdId)
      : [],
  );

  const nextAffected =
    statusKind === 'cancelled'
      ? []
      : computeAffectedHouseholds(households, draft.streetIds);
  const nextAffectedIds = new Set(nextAffected.map((h) => h.id));

  const newHouseholdIds = nextAffected
    .filter((h) => !prevActiveHouseholdIds.has(h.id))
    .map((h) => h.id);

  const removedHouseholdIds = Array.from(prevActiveHouseholdIds).filter(
    (id) => !nextAffectedIds.has(id),
  );

  const removedAlreadyNotifiedIds = removedHouseholdIds.filter((hid) => {
    const hadAttempt = attempts.some(
      (a) =>
        a.outageId === outage.id &&
        a.householdId === hid &&
        a.result !== 'not_sent' &&
        a.result !== 'error',
    );
    const hadAck = acknowledgements.some(
      (a) => a.outageId === outage.id && a.householdId === hid && a.answer === 'received',
    );
    return hadAttempt || hadAck;
  });

  const staleConfirmationHouseholdIds: string[] = [];
  if (prev && scheduleChanged) {
    for (const h of nextAffected) {
      if (!prevActiveHouseholdIds.has(h.id)) continue;
      const conf = getConfirmationStatus(h.id, prev, acknowledgements, versions);
      if (conf.status === 'confirmed') {
        staleConfirmationHouseholdIds.push(h.id);
      }
    }
  }

  const missingChannelHouseholdIds = nextAffected
    .filter((h) => getChannelStatus(h) !== 'verified')
    .map((h) => h.id);

  const conflictingOutages =
    statusKind === 'cancelled' || statusKind === 'restored'
      ? []
      : findConflictingOutages(outage.id, draft, allOutages);

  return {
    nextVersionNo,
    nextScheduleRev,
    scheduleChanged,
    addedStreetIds,
    removedStreetIds,
    newHouseholdIds,
    removedHouseholdIds,
    removedAlreadyNotifiedIds,
    staleConfirmationHouseholdIds,
    missingChannelHouseholdIds,
    totalActiveRecipients: nextAffected.length,
    conflictingOutages,
  };
}

export interface PublishOutcome {
  ok: boolean;
  error?: string;
  outage: Outage;
  newVersion?: NotificationVersion;
  newRecipients: Recipient[];
  auditEntry?: AuditLogEntry;
}

/**
 * Pure domain function that creates an immutable NotificationVersion snapshot + Recipient rows (Section 8.5, FR-06).
 */
export function publishOutageVersion(params: {
  outage: Outage;
  draft: OutageDraft;
  streets: Street[];
  versions: NotificationVersion[];
  recipients: Recipient[];
  households: Household[];
  attempts: DeliveryAttempt[];
  acknowledgements: Acknowledgement[];
  statusKind?: VersionStatusKind;
  actor: string;
  nowIso: string;
}): PublishOutcome {
  const {
    outage,
    draft,
    streets,
    versions,
    recipients,
    households,
    attempts,
    acknowledgements,
    statusKind = outage.currentVersionId ? 'updated' : 'initial',
    actor,
    nowIso,
  } = params;

  if (statusKind !== 'cancelled' && statusKind !== 'restored') {
    const validation = validateOutageDraft(draft);
    if (!validation.valid) {
      const firstError = Object.values(validation.errors)[0] ?? 'Ошибка валидации черновика';
      return {
        ok: false,
        error: firstError,
        outage,
        newRecipients: [],
      };
    }
  }

  const prev = outage.currentVersionId
    ? versions.find((v) => v.id === outage.currentVersionId) ?? null
    : null;

  const preview = buildPublishPreview({
    outage,
    draft,
    allOutages: [outage],
    versions,
    recipients,
    households,
    attempts,
    acknowledgements,
    statusKind,
  });

  const versionId = `${outage.id}-v${preview.nextVersionNo}`;
  const texts = buildNotificationTexts({
    draft,
    streets,
    versionNo: preview.nextVersionNo,
    statusKind,
    previousVersion: prev,
  });

  const newVersion: NotificationVersion = {
    id: versionId,
    outageId: outage.id,
    versionNo: preview.nextVersionNo,
    scheduleRev: preview.nextScheduleRev,
    date: draft.date,
    startTime: draft.startTime,
    restoreDate: draft.restoreDate || draft.date,
    restoreTime: draft.restoreTime,
    reason: draft.reason,
    description: draft.description,
    dispatchContact: draft.dispatchContact,
    streetIds: [...draft.streetIds],
    texts,
    statusKind,
    author: actor,
    createdAt: nowIso,
  };

  const prevActiveIds = new Set(
    prev
      ? recipients
          .filter((r) => r.versionId === prev.id && !r.isRemoved)
          .map((r) => r.householdId)
      : [],
  );

  // For cancelled/restored, preserve the active households of the last version (or selected streets) as recipients
  const affectedActive =
    statusKind === 'cancelled' || statusKind === 'restored'
      ? computeAffectedHouseholds(households, draft.streetIds)
      : computeAffectedHouseholds(households, draft.streetIds);

  const affectedSet = new Set(affectedActive.map((h) => h.id));
  const newRecipients: Recipient[] = [];

  for (const h of affectedActive) {
    newRecipients.push({
      id: `${versionId}-${h.id}`,
      versionId,
      householdId: h.id,
      isNew: prev ? !prevActiveIds.has(h.id) : true,
      isRemoved: false,
    });
  }

  // Track excluded households from previous version if not cancelled/restored
  if (statusKind !== 'cancelled' && statusKind !== 'restored') {
    for (const oldId of prevActiveIds) {
      if (!affectedSet.has(oldId)) {
        newRecipients.push({
          id: `${versionId}-${oldId}-removed`,
          versionId,
          householdId: oldId,
          isNew: false,
          isRemoved: true,
        });
      }
    }
  }

  const nextLifecycle =
    statusKind === 'cancelled'
      ? 'cancelled'
      : statusKind === 'restored'
        ? 'restored'
        : prev
          ? 'updated'
          : 'published';

  const updatedOutage: Outage = {
    ...outage,
    lifecycle: nextLifecycle,
    draft: { ...draft, important: false },
    currentVersionId: versionId,
    updatedAt: nowIso,
  };

  const auditEntry: AuditLogEntry = {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    actor,
    action: `publish_v${preview.nextVersionNo}`,
    entityType: 'Outage',
    entityId: outage.id,
    oldSummary: prev
      ? `V${prev.versionNo} (${prev.date} ${prev.startTime}-${prev.restoreTime})`
      : 'Черновик',
    newSummary: `V${newVersion.versionNo} (${statusKind}, ${newVersion.date} ${newVersion.startTime}-${newVersion.restoreTime}, получателей: ${affectedActive.length})`,
    createdAt: nowIso,
  };

  return {
    ok: true,
    outage: updatedOutage,
    newVersion,
    newRecipients,
    auditEntry,
  };
}
