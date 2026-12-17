import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AcknowledgementAnswer,
  AidRequestStatus,
  AlertLevel,
  AppDatabase,
  AppealCategory,
  AppealStatus,
  BinaryEquipmentState,
  ChannelType,
  DeliveryAttemptResult,
  DemoRole,
  DistrictId,
  EconomicSettings,
  Household,
  HydrometWarning,
  Lang,
  NotificationVersion,
  Outage,
  OutageDraft,
  OutageEconomicInput,
  OutageLifecycle,
  OutageType,
  QuestionStatus,
  ResidentAppeal,
  ResidentIssueReport,
  TankerStatus,
  VersionStatusKind,
} from '../domain/types';
import { localRepo } from '../data/localStorageRepo';
import { publishOutageVersion } from '../domain/versions';
import { formatDushanbeDateTime } from '../domain/validation';
import {
  createHydrometWarning,
  createWaterTankerTask,
  registerStationEmergency,
} from '../domain/emergency';
import { createResidentAppealRecord } from '../domain/appeals';

interface AppContextValue {
  db: AppDatabase;
  lang: Lang;
  setLang: (l: Lang) => void;
  role: DemoRole;
  setRole: (r: DemoRole) => void;
  selectedOutageId: string;
  setSelectedOutageId: (id: string) => void;
  selectedOutage: Outage;
  currentVersion: NotificationVersion | null;
  // Core actions
  updateOutageDraft: (outageId: string, patch: Partial<OutageDraft>) => void;
  createNewOutage: (draft: OutageDraft, title?: string, type?: OutageType) => string;
  publishOutage: (
    outageId: string,
    statusKind?: VersionStatusKind,
  ) => { ok: boolean; error?: string; versionNo?: number };
  extendOutage: (params: {
    outageId: string;
    restoreDate: string;
    restoreTime: string;
    extensionReason: string;
  }) => { ok: boolean; error?: string; versionNo?: number };
  confirmEmergencyOutage: (outageId: string, operatorName: string) => { ok: boolean; error?: string; versionNo?: number };
  confirmOutageRestoration: (params: {
    outageId: string;
    confirmedBy: string;
    actualRestoreAt: string;
    note?: string;
  }) => { ok: boolean; error?: string; versionNo?: number };
  setOutageLifecycle: (outageId: string, lifecycle: OutageLifecycle) => void;
  recordAttempt: (params: {
    outageId: string;
    versionId: string;
    recipientId: string;
    householdId: string;
    channel: ChannelType;
    result: DeliveryAttemptResult;
    note?: string;
  }) => void;
  recordAcknowledgement: (params: {
    outageId: string;
    versionId: string;
    scheduleRev: number;
    householdId: string;
    answer: AcknowledgementAnswer;
    actor?: string;
  }) => void;
  addQuestion: (params: {
    outageId: string;
    versionId: string;
    householdId: string;
    text: string;
  }) => void;
  updateQuestion: (
    questionId: string,
    patch: { status?: QuestionStatus; answer?: string; assignee?: string },
  ) => void;
  // Directory & Households
  addStreet: (params: {
    nameRu: string;
    nameTj: string;
    districtId: DistrictId;
    mahalla: string;
  }) => string;
  addHousehold: (h: Omit<Household, 'id'>) => void;
  updateHousehold: (householdId: string, patch: Partial<Household>) => void;
  importHouseholdsBatch: (households: Household[]) => void;
  activateReserveAini: () => void;
  // Demo stepper
  advanceDemoStep: () => { step: number; summary: string };
  resetAllDemo: () => void;
  importJsonBackup: (json: string) => void;
  // Extensions (P1/P2)
  toggleOfflineMode: () => void;
  updateStationState: (
    stationId: string,
    patch: {
      powerState?: BinaryEquipmentState;
      pumpState?: BinaryEquipmentState;
      waterState?: BinaryEquipmentState;
    },
  ) => void;
  triggerStationEmergency: (params: {
    stationId: string;
    reason: string;
    level: AlertLevel;
    etaText: string;
  }) => void;
  closeEmergency: (emergencyId: string) => { ok: boolean; error?: string };
  assignTanker: (params: {
    emergencyId?: string;
    targetName: string;
    streetId: string;
    scheduledTime: string;
    volumeLiters: number;
    assignee: string;
  }) => void;
  updateTankerStatus: (tankerId: string, status: TankerStatus) => void;
  createAidRequest: (householdId: string, description: string) => void;
  updateAidRequestStatus: (id: string, status: AidRequestStatus, assignee?: string) => void;
  submitResidentReport: (params: {
    streetId: string;
    house: string;
    category: ResidentIssueReport['category'];
    description: string;
  }) => void;
  updateResidentReportStatus: (
    id: string,
    status: ResidentIssueReport['status'],
    assignee?: string,
  ) => void;
  toggleWaterParamNorm: (sampleId: string, paramKey: string) => void;
  verifyWaterSample: (sampleId: string, verified: boolean) => void;
  publishWaterSampleNotice: (sampleId: string) => void;
  addHydrometWarning: (params: {
    hazardType: HydrometWarning['hazardType'];
    source: string;
    validUntil: string;
    affectedDistrictIds: DistrictId[];
    affectedIntake: string;
    note: string;
  }) => void;
  // Resident Appeals (Addendum Section 4)
  submitResidentAppeal: (params: {
    clientRequestId?: string;
    householdId: string;
    districtId: DistrictId;
    streetId: string;
    address: string;
    category: AppealCategory;
    description: string;
    photoName?: string;
    photoDataUrl?: string;
  }) => { ok: boolean; error?: string; appeal?: ResidentAppeal; deduplicated?: boolean };
  replyToAppeal: (params: {
    appealId: string;
    senderRole: 'resident' | 'operator';
    senderLabel: string;
    text: string;
  }) => { ok: boolean; error?: string };
  updateAppealStatus: (params: {
    appealId: string;
    status: AppealStatus;
    actor: string;
    assignee?: string;
    linkedOutageId?: string;
    closureReason?: string;
    note?: string;
  }) => void;
  confirmAppealResolution: (appealId: string, householdId: string) => void;
  reopenAppeal: (appealId: string, householdId: string, reason: string) => void;
  markAppealMessagesRead: (appealId: string, readerRole: 'resident' | 'operator') => void;
  setAppealOverdueHours: (hours: number) => void;
  // Economic Analytics (Addendum Section 3)
  updateEconomicSettings: (patch: Partial<EconomicSettings>) => void;
  upsertOutageEconomics: (input: OutageEconomicInput) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function nowIsoDushanbe(): string {
  return new Date().toISOString();
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<AppDatabase>(() => localRepo.load());
  const [lang, setLang] = useState<Lang>('ru');
  const [role, setRole] = useState<DemoRole>('dispatcher');
  const [selectedOutageId, setSelectedOutageId] = useState<string>(() => {
    const loaded = localRepo.load();
    return loaded.outages[0]?.id ?? 'outage-1';
  });

  useEffect(() => {
    localRepo.save(db);
  }, [db]);

  const mutate = (updater: (prev: AppDatabase) => AppDatabase) => {
    setDb((prev) => {
      const next = updater(prev);
      return { ...next, lastUpdatedAt: nowIsoDushanbe() };
    });
  };

  const selectedOutage = useMemo(
    () => db.outages.find((o) => o.id === selectedOutageId) ?? db.outages[0],
    [db.outages, selectedOutageId],
  );

  const currentVersion = useMemo(() => {
    if (!selectedOutage?.currentVersionId) return null;
    return db.versions.find((v) => v.id === selectedOutage.currentVersionId) ?? null;
  }, [db.versions, selectedOutage]);

  const updateOutageDraft = (outageId: string, patch: Partial<OutageDraft>) => {
    mutate((prev) => ({
      ...prev,
      outages: prev.outages.map((o) =>
        o.id === outageId
          ? {
              ...o,
              draft: { ...o.draft, ...patch },
              updatedAt: nowIsoDushanbe(),
            }
          : o,
      ),
    }));
  };

  const createNewOutage = (draft: OutageDraft, title?: string, type: OutageType = 'plan'): string => {
    const id = `outage-${Date.now()}`;
    const num = db.outages.length + 1;
    const now = nowIsoDushanbe();
    const defaultTitle =
      type === 'emergency' ? `Аварийное отключение №${num}` : `Плановое отключение №${num}`;
    mutate((prev) => ({
      ...prev,
      outages: [
        ...prev.outages,
        {
          id,
          title: title?.trim() || defaultTitle,
          type,
          lifecycle: 'draft',
          draft,
          currentVersionId: null,
          emergencyConfirmedByOperator: type === 'plan' ? undefined : false,
          createdAt: now,
          updatedAt: now,
        },
      ],
      auditLog: [
        {
          id: `audit-${Date.now()}`,
          actor: draft.responsibleOperator || 'Диспетчер (демо)',
          action: type === 'emergency' ? 'create_emergency_draft' : 'create_draft',
          entityType: 'Outage',
          entityId: id,
          newSummary: `${draft.date} ${draft.startTime}-${draft.restoreDate || draft.date} ${draft.restoreTime}`,
          createdAt: now,
        },
        ...prev.auditLog,
      ],
    }));
    setSelectedOutageId(id);
    return id;
  };

  const publishOutage = (outageId: string, statusKind?: VersionStatusKind) => {
    const outage = db.outages.find((o) => o.id === outageId);
    if (!outage) return { ok: false, error: 'Отключение не найдено' };

    const kind: VersionStatusKind =
      statusKind ?? (outage.currentVersionId ? 'updated' : 'initial');
    const now = nowIsoDushanbe();

    // Ensure reserve households on selected streets (e.g. Aini) become non-reserve active if chosen
    const selectedStreetSet = new Set(outage.draft.streetIds);
    const preparedHouseholds = db.households.map((h) =>
      h.isReserve && selectedStreetSet.has(h.streetId) ? { ...h, isReserve: false } : h,
    );

    const outcome = publishOutageVersion({
      outage,
      draft: outage.draft,
      streets: db.streets,
      versions: db.versions,
      recipients: db.recipients,
      households: preparedHouseholds,
      attempts: db.deliveryAttempts,
      acknowledgements: db.acknowledgements,
      statusKind: kind,
      actor: 'Диспетчер (демо)',
      nowIso: now,
    });

    if (!outcome.ok || !outcome.newVersion) {
      return { ok: false, error: outcome.error };
    }

    mutate((prev) => ({
      ...prev,
      households: preparedHouseholds,
      outages: prev.outages.map((o) => (o.id === outageId ? outcome.outage : o)),
      versions: [...prev.versions, outcome.newVersion!],
      recipients: [...prev.recipients, ...outcome.newRecipients],
      auditLog: outcome.auditEntry ? [outcome.auditEntry, ...prev.auditLog] : prev.auditLog,
    }));

    return { ok: true, versionNo: outcome.newVersion.versionNo };
  };

  const setOutageLifecycle = (outageId: string, lifecycle: OutageLifecycle) => {
    const now = nowIsoDushanbe();
    mutate((prev) => ({
      ...prev,
      outages: prev.outages.map((o) =>
        o.id === outageId
          ? {
              ...o,
              lifecycle,
              actualStartAt:
                lifecycle === 'in_progress' && !o.actualStartAt ? now : o.actualStartAt,
              updatedAt: now,
            }
          : o,
      ),
      auditLog: [
        {
          id: `audit-${Date.now()}`,
          actor: 'Диспетчер (демо)',
          action: 'change_lifecycle',
          entityType: 'Outage',
          entityId: outageId,
          newSummary: lifecycle,
          createdAt: now,
        },
        ...prev.auditLog,
      ],
    }));
  };

  const extendOutage: AppContextValue['extendOutage'] = ({
    outageId,
    restoreDate,
    restoreTime,
    extensionReason,
  }) => {
    if (!extensionReason.trim()) {
      return { ok: false, error: 'Укажите причину продления срока' };
    }
    const outage = db.outages.find((o) => o.id === outageId);
    if (!outage) return { ok: false, error: 'Отключение не найдено' };

    const nextDraft: OutageDraft = {
      ...outage.draft,
      restoreDate,
      restoreTime,
      description: `${outage.draft.description ? outage.draft.description + ' | ' : ''}Продление: ${extensionReason.trim()}`,
    };
    const now = nowIsoDushanbe();
    const selectedStreetSet = new Set(nextDraft.streetIds);
    const preparedHouseholds = db.households.map((h) =>
      h.isReserve && selectedStreetSet.has(h.streetId) ? { ...h, isReserve: false } : h,
    );

    const outcome = publishOutageVersion({
      outage: { ...outage, draft: nextDraft },
      draft: nextDraft,
      streets: db.streets,
      versions: db.versions,
      recipients: db.recipients,
      households: preparedHouseholds,
      attempts: db.deliveryAttempts,
      acknowledgements: db.acknowledgements,
      statusKind: outage.currentVersionId ? 'updated' : 'initial',
      actor: outage.draft.responsibleOperator || 'Диспетчер (демо)',
      nowIso: now,
    });

    if (!outcome.ok || !outcome.newVersion) {
      return { ok: false, error: outcome.error };
    }

    mutate((prev) => ({
      ...prev,
      households: preparedHouseholds,
      outages: prev.outages.map((o) =>
        o.id === outageId
          ? {
              ...outcome.outage,
              lifecycle: 'extended',
              extensionReason: extensionReason.trim(),
            }
          : o,
      ),
      versions: [...prev.versions, outcome.newVersion!],
      recipients: [...prev.recipients, ...outcome.newRecipients],
      auditLog: [
        {
          id: `audit-${Date.now()}-ext`,
          actor: outage.draft.responsibleOperator || 'Диспетчер (демо)',
          action: 'extend_outage',
          entityType: 'Outage',
          entityId: outageId,
          oldSummary: `${outage.draft.restoreDate || outage.draft.date} ${outage.draft.restoreTime}`,
          newSummary: `${restoreDate} ${restoreTime} (${extensionReason.trim()})`,
          createdAt: now,
        },
        ...prev.auditLog,
      ],
    }));

    return { ok: true, versionNo: outcome.newVersion.versionNo };
  };

  const confirmEmergencyOutage: AppContextValue['confirmEmergencyOutage'] = (
    outageId,
    operatorName,
  ) => {
    const outage = db.outages.find((o) => o.id === outageId);
    if (!outage) return { ok: false, error: 'Отключение не найдено' };
    if (!operatorName.trim()) return { ok: false, error: 'Укажите ответственного оператора' };

    const updatedDraft: OutageDraft = {
      ...outage.draft,
      responsibleOperator: operatorName.trim(),
    };
    const now = nowIsoDushanbe();
    const selectedStreetSet = new Set(updatedDraft.streetIds);
    const preparedHouseholds = db.households.map((h) =>
      h.isReserve && selectedStreetSet.has(h.streetId) ? { ...h, isReserve: false } : h,
    );

    const outcome = publishOutageVersion({
      outage: { ...outage, draft: updatedDraft, emergencyConfirmedByOperator: true },
      draft: updatedDraft,
      streets: db.streets,
      versions: db.versions,
      recipients: db.recipients,
      households: preparedHouseholds,
      attempts: db.deliveryAttempts,
      acknowledgements: db.acknowledgements,
      statusKind: outage.currentVersionId ? 'updated' : 'initial',
      actor: operatorName.trim(),
      nowIso: now,
    });

    if (!outcome.ok || !outcome.newVersion) {
      return { ok: false, error: outcome.error };
    }

    mutate((prev) => ({
      ...prev,
      households: preparedHouseholds,
      outages: prev.outages.map((o) =>
        o.id === outageId
          ? {
              ...outcome.outage,
              emergencyConfirmedByOperator: true,
              actualStartAt: o.actualStartAt || now,
            }
          : o,
      ),
      versions: [...prev.versions, outcome.newVersion!],
      recipients: [...prev.recipients, ...outcome.newRecipients],
      auditLog: [
        {
          id: `audit-${Date.now()}-emg`,
          actor: operatorName.trim(),
          action: 'confirm_emergency_outage',
          entityType: 'Outage',
          entityId: outageId,
          newSummary: `V${outcome.newVersion!.versionNo}: ${updatedDraft.reason}`,
          createdAt: now,
        },
        ...prev.auditLog,
      ],
    }));

    return { ok: true, versionNo: outcome.newVersion.versionNo };
  };

  const confirmOutageRestoration: AppContextValue['confirmOutageRestoration'] = ({
    outageId,
    confirmedBy,
    actualRestoreAt,
    note,
  }) => {
    if (!confirmedBy.trim()) {
      return { ok: false, error: 'Укажите уполномоченного сотрудника, подтверждающего восстановление' };
    }
    const outage = db.outages.find((o) => o.id === outageId);
    if (!outage) return { ok: false, error: 'Отключение не найдено' };

    const now = nowIsoDushanbe();
    const selectedStreetSet = new Set(outage.draft.streetIds);
    const preparedHouseholds = db.households.map((h) =>
      h.isReserve && selectedStreetSet.has(h.streetId) ? { ...h, isReserve: false } : h,
    );

    const outcome = publishOutageVersion({
      outage,
      draft: outage.draft,
      streets: db.streets,
      versions: db.versions,
      recipients: db.recipients,
      households: preparedHouseholds,
      attempts: db.deliveryAttempts,
      acknowledgements: db.acknowledgements,
      statusKind: 'restored',
      actor: confirmedBy.trim(),
      nowIso: now,
    });

    if (!outcome.ok || !outcome.newVersion) {
      return { ok: false, error: outcome.error };
    }

    mutate((prev) => ({
      ...prev,
      households: preparedHouseholds,
      outages: prev.outages.map((o) =>
        o.id === outageId
          ? {
              ...outcome.outage,
              lifecycle: 'restored',
              actualRestoreAt: actualRestoreAt.trim() || formatDushanbeDateTime(now),
              restorationConfirmedBy: confirmedBy.trim(),
              restorationNote: note?.trim(),
            }
          : o,
      ),
      versions: [...prev.versions, outcome.newVersion!],
      recipients: [...prev.recipients, ...outcome.newRecipients],
      auditLog: [
        {
          id: `audit-${Date.now()}-rest`,
          actor: confirmedBy.trim(),
          action: 'confirm_restoration',
          entityType: 'Outage',
          entityId: outageId,
          newSummary: `Восстановлено (${actualRestoreAt.trim() || formatDushanbeDateTime(now)})${note ? `: ${note}` : ''}`,
          createdAt: now,
        },
        ...prev.auditLog,
      ],
    }));

    return { ok: true, versionNo: outcome.newVersion.versionNo };
  };

  const recordAttempt: AppContextValue['recordAttempt'] = ({
    outageId,
    versionId,
    recipientId,
    householdId,
    channel,
    result,
    note,
  }) => {
    const now = nowIsoDushanbe();
    mutate((prev) => {
      // E4: In offline mode, channel demo-send cannot pretend to send via network
      const effectiveResult: DeliveryAttemptResult =
        prev.offlineSimulated && (channel === 'telegram' || channel === 'whatsapp' || channel === 'sms')
          ? 'not_sent'
          : result;

      return {
        ...prev,
        deliveryAttempts: [
          ...prev.deliveryAttempts,
          {
            id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            outageId,
            versionId,
            recipientId,
            householdId,
            channel,
            result: effectiveResult,
            isDemo: true,
            note: prev.offlineSimulated
              ? 'Сохранено локально в офлайн-режиме (без отправки)'
              : note,
            actor: 'Диспетчер (демо)',
            at: now,
          },
        ],
      };
    });
  };

  const recordAcknowledgement: AppContextValue['recordAcknowledgement'] = ({
    outageId,
    versionId,
    scheduleRev,
    householdId,
    answer,
    actor = 'Диспетчер (демо)',
  }) => {
    const now = nowIsoDushanbe();
    mutate((prev) => ({
      ...prev,
      acknowledgements: [
        ...prev.acknowledgements,
        {
          id: `ack-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          outageId,
          versionId,
          scheduleRev,
          householdId,
          answer,
          actor,
          at: now,
        },
      ],
      auditLog: [
        {
          id: `audit-${Date.now()}`,
          actor,
          action: 'acknowledgement',
          entityType: 'Household',
          entityId: householdId,
          newSummary: `Ответ: ${answer} (ревизия ${scheduleRev})`,
          createdAt: now,
        },
        ...prev.auditLog,
      ],
    }));
  };

  const addQuestion: AppContextValue['addQuestion'] = ({
    outageId,
    versionId,
    householdId,
    text,
  }) => {
    const now = nowIsoDushanbe();
    mutate((prev) => ({
      ...prev,
      questions: [
        {
          id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          outageId,
          versionId,
          householdId,
          text,
          status: 'new',
          createdAt: now,
          updatedAt: now,
        },
        ...prev.questions,
      ],
    }));
  };

  const updateQuestion: AppContextValue['updateQuestion'] = (questionId, patch) => {
    const now = nowIsoDushanbe();
    mutate((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        q.id === questionId ? { ...q, ...patch, updatedAt: now } : q,
      ),
    }));
  };

  const addStreet: AppContextValue['addStreet'] = ({ nameRu, nameTj, districtId, mahalla }) => {
    const id = `street-${Date.now()}`;
    mutate((prev) => ({
      ...prev,
      streets: [
        ...prev.streets,
        { id, districtId, mahalla, nameRu, nameTj: nameTj || nameRu },
      ],
    }));
    return id;
  };

  const addHousehold: AppContextValue['addHousehold'] = (h) => {
    mutate((prev) => ({
      ...prev,
      households: [...prev.households, { ...h, id: h.code }],
    }));
  };

  const updateHousehold: AppContextValue['updateHousehold'] = (householdId, patch) => {
    mutate((prev) => ({
      ...prev,
      households: prev.households.map((h) =>
        h.id === householdId ? { ...h, ...patch } : h,
      ),
    }));
  };

  const importHouseholdsBatch: AppContextValue['importHouseholdsBatch'] = (households) => {
    const now = nowIsoDushanbe();
    mutate((prev) => ({
      ...prev,
      households: [...prev.households, ...households],
      auditLog: [
        {
          id: `audit-${Date.now()}`,
          actor: 'Диспетчер (демо)',
          action: 'csv_import',
          entityType: 'Household',
          entityId: `batch-${households.length}`,
          newSummary: `Импортировано домохозяйств: ${households.length}`,
          createdAt: now,
        },
        ...prev.auditLog,
      ],
    }));
  };

  const activateReserveAini = () => {
    mutate((prev) => ({
      ...prev,
      streets: prev.streets.map((s) => (s.id === 'aini' ? { ...s, isReserve: false } : s)),
      households: prev.households.map((h) =>
        h.streetId === 'aini' ? { ...h, isReserve: false } : h,
      ),
    }));
  };

  /**
   * Executes the exact 5-step Demo Script from Section 9 & Master Prompt:
   * Step 1: Publish V1 (Рудаки + Сомони, 09:00–16:00), confirm H-01/H-02/H-05 (3/8 = 37.5%), H-07 error, H-06 question.
   * Step 2: Publish V2 (11:00–18:00 + Фирдавси) -> 12 families, 4 new, 3 stale, 0% coverage.
   * Step 3: Confirm H-01, H-02, H-09 on V2 -> 3/12 = 25%.
   * Step 4: Publish V3 (+ Айни WITHOUT changing time) -> 15 families, 3 new, 3/15 = 20%.
   */
  const advanceDemoStep = () => {
    const nextStep = db.demoStep + 1;
    const now = nowIsoDushanbe();

    if (nextStep === 1) {
      // Reset to clean outage-1 and run V1
      const fresh = localRepo.reset();
      const o1 = fresh.outages[0];
      const pub1 = publishOutageVersion({
        outage: o1,
        draft: o1.draft,
        streets: fresh.streets,
        versions: [],
        recipients: [],
        households: fresh.households,
        attempts: [],
        acknowledgements: [],
        statusKind: 'initial',
        actor: 'Демо-сценарий',
        nowIso: now,
      });
      const v1 = pub1.newVersion!;
      const attempts = [
        {
          id: 'demo-att-h01',
          outageId: o1.id,
          versionId: v1.id,
          recipientId: `${v1.id}-H-01`,
          householdId: 'H-01',
          channel: 'telegram' as const,
          result: 'demo_sent' as const,
          isDemo: true,
          actor: 'Демо-сценарий',
          at: now,
        },
        {
          id: 'demo-att-h02',
          outageId: o1.id,
          versionId: v1.id,
          recipientId: `${v1.id}-H-02`,
          householdId: 'H-02',
          channel: 'call' as const,
          result: 'call_done' as const,
          isDemo: true,
          actor: 'Демо-сценарий',
          at: now,
        },
        {
          id: 'demo-att-h03',
          outageId: o1.id,
          versionId: v1.id,
          recipientId: `${v1.id}-H-03`,
          householdId: 'H-03',
          channel: 'mahalla' as const,
          result: 'mahalla_handed' as const,
          isDemo: true,
          actor: 'Демо-сценарий',
          at: now,
        },
        {
          id: 'demo-att-h05',
          outageId: o1.id,
          versionId: v1.id,
          recipientId: `${v1.id}-H-05`,
          householdId: 'H-05',
          channel: 'whatsapp' as const,
          result: 'demo_sent' as const,
          isDemo: true,
          actor: 'Демо-сценарий',
          at: now,
        },
        {
          id: 'demo-att-h06',
          outageId: o1.id,
          versionId: v1.id,
          recipientId: `${v1.id}-H-06`,
          householdId: 'H-06',
          channel: 'telegram' as const,
          result: 'demo_sent' as const,
          isDemo: true,
          actor: 'Демо-сценарий',
          at: now,
        },
        {
          id: 'demo-att-h07',
          outageId: o1.id,
          versionId: v1.id,
          recipientId: `${v1.id}-H-07`,
          householdId: 'H-07',
          channel: 'sms' as const,
          result: 'error' as const,
          isDemo: true,
          note: 'Ошибка доставки SMS (демо)',
          actor: 'Демо-сценарий',
          at: now,
        },
      ];
      const acks = ['H-01', 'H-02', 'H-05'].map((hid, i) => ({
        id: `demo-ack-v1-${hid}`,
        outageId: o1.id,
        versionId: v1.id,
        scheduleRev: v1.scheduleRev,
        householdId: hid,
        answer: 'received' as const,
        actor: 'Демо-сценарий',
        at: `2026-12-17T10:35:0${i}+05:00`,
      }));
      const questions = [
        {
          id: 'demo-q-h06',
          outageId: o1.id,
          versionId: v1.id,
          householdId: 'H-06',
          text: 'Будет ли вода вечером?',
          status: 'new' as const,
          createdAt: now,
          updatedAt: now,
        },
      ];
      setDb({
        ...fresh,
        outages: [pub1.outage],
        versions: [v1],
        recipients: pub1.newRecipients,
        deliveryAttempts: attempts,
        acknowledgements: acks,
        questions,
        auditLog: pub1.auditEntry ? [pub1.auditEntry, ...fresh.auditLog] : fresh.auditLog,
        demoStep: 1,
      });
      setSelectedOutageId(o1.id);
      return {
        step: 1,
        summary: 'V1 опубликована: Рудаки и Сомони (8 семей), подтвердили 3/8 (37.5%), ошибка у H-07, вопрос у H-06.',
      };
    }

    if (nextStep === 2) {
      const o1 = db.outages.find((o) => o.id === 'outage-1') ?? db.outages[0];
      const draftV2: OutageDraft = {
        ...o1.draft,
        startTime: '11:00',
        restoreTime: '18:00',
        streetIds: ['rudaki', 'somoni', 'firdavsi'],
      };
      const pub2 = publishOutageVersion({
        outage: o1,
        draft: draftV2,
        streets: db.streets,
        versions: db.versions,
        recipients: db.recipients,
        households: db.households,
        attempts: db.deliveryAttempts,
        acknowledgements: db.acknowledgements,
        statusKind: 'updated',
        actor: 'Демо-сценарий',
        nowIso: now,
      });
      mutate((prev) => ({
        ...prev,
        outages: prev.outages.map((o) => (o.id === o1.id ? pub2.outage : o)),
        versions: [...prev.versions, pub2.newVersion!],
        recipients: [...prev.recipients, ...pub2.newRecipients],
        auditLog: pub2.auditEntry ? [pub2.auditEntry, ...prev.auditLog] : prev.auditLog,
        demoStep: 2,
      }));
      return {
        step: 2,
        summary: 'V2 опубликована: время изменено на 11:00–18:00, добавлена Фирдавси. 12 семей, 4 новых, 3 ответа устарели (V1), охват 0/12 (0%).',
      };
    }

    if (nextStep === 3) {
      const o1 = db.outages.find((o) => o.id === 'outage-1') ?? db.outages[0];
      const v2 = db.versions.find((v) => v.id === o1.currentVersionId);
      if (!v2) return { step: db.demoStep, summary: 'Версия V2 не найдена' };
      const newAcks = ['H-01', 'H-02', 'H-09'].map((hid, idx) => ({
        id: `demo-ack-v2-${hid}`,
        outageId: o1.id,
        versionId: v2.id,
        scheduleRev: v2.scheduleRev,
        householdId: hid,
        answer: 'received' as const,
        actor: 'Демо-сценарий',
        at: `2026-12-17T11:15:0${idx}+05:00`,
      }));
      mutate((prev) => ({
        ...prev,
        acknowledgements: [...prev.acknowledgements, ...newAcks],
        demoStep: 3,
      }));
      return {
        step: 3,
        summary: 'Подтвердили V2: H-01, H-02 и H-09. Охват вырос до 3/12 (25%), в очереди осталось 9 семей.',
      };
    }

    if (nextStep === 4) {
      const o1 = db.outages.find((o) => o.id === 'outage-1') ?? db.outages[0];
      const draftV3: OutageDraft = {
        ...o1.draft,
        streetIds: ['rudaki', 'somoni', 'firdavsi', 'aini'],
      };
      const updatedHouseholds = db.households.map((h) =>
        h.streetId === 'aini' ? { ...h, isReserve: false } : h,
      );
      const updatedStreets = db.streets.map((s) =>
        s.id === 'aini' ? { ...s, isReserve: false } : s,
      );
      const pub3 = publishOutageVersion({
        outage: o1,
        draft: draftV3,
        streets: updatedStreets,
        versions: db.versions,
        recipients: db.recipients,
        households: updatedHouseholds,
        attempts: db.deliveryAttempts,
        acknowledgements: db.acknowledgements,
        statusKind: 'updated',
        actor: 'Демо-сценарий',
        nowIso: now,
      });
      mutate((prev) => ({
        ...prev,
        streets: updatedStreets,
        households: updatedHouseholds,
        outages: prev.outages.map((o) => (o.id === o1.id ? pub3.outage : o)),
        versions: [...prev.versions, pub3.newVersion!],
        recipients: [...prev.recipients, ...pub3.newRecipients],
        auditLog: pub3.auditEntry ? [pub3.auditEntry, ...prev.auditLog] : prev.auditLog,
        demoStep: 4,
      }));
      return {
        step: 4,
        summary: 'V3 опубликована: добавлена ул. Айни без изменения времени. 15 семей, 3 новых, прежние подтверждения сохранены — охват 3/15 (20%).',
      };
    }

    return {
      step: 4,
      summary: 'Все 4 шага учебного сценария уже выполнены. Нажмите «Сбросить», чтобы пройти заново.',
    };
  };

  const resetAllDemo = () => {
    const fresh = localRepo.reset();
    setDb(fresh);
    setSelectedOutageId(fresh.outages[0].id);
  };

  const importJsonBackup = (json: string) => {
    const imported = localRepo.importJson(json);
    setDb(imported);
    if (imported.outages[0]) {
      setSelectedOutageId(imported.outages[0].id);
    }
  };

  const toggleOfflineMode = () => {
    mutate((prev) => ({ ...prev, offlineSimulated: !prev.offlineSimulated }));
  };

  const updateStationState: AppContextValue['updateStationState'] = (stationId, patch) => {
    const now = nowIsoDushanbe();
    mutate((prev) => ({
      ...prev,
      stations: prev.stations.map((s) =>
        s.id === stationId ? { ...s, ...patch, updatedAt: now } : s,
      ),
    }));
  };

  const triggerStationEmergency: AppContextValue['triggerStationEmergency'] = ({
    stationId,
    reason,
    level,
    etaText,
  }) => {
    const station = db.stations.find((s) => s.id === stationId);
    if (!station) return;
    const now = nowIsoDushanbe();
    const em = registerStationEmergency({
      station,
      existingEmergencies: db.emergencies,
      households: db.households,
      socialObjects: db.socialObjects,
      reason,
      level,
      etaText,
      offlineSimulated: db.offlineSimulated,
      nowIso: now,
    });
    mutate((prev) => ({
      ...prev,
      emergencies: [em, ...prev.emergencies],
      auditLog: [
        {
          id: `audit-${Date.now()}`,
          actor: 'Диспетчер (демо)',
          action: `emergency_${em.code}`,
          entityType: 'Emergency',
          entityId: em.id,
          newSummary: `${station.code}: ${reason} (семей: ${em.affectedHouseholdIds.length}, соцобъектов: ${em.affectedSocialObjectIds.length})`,
          createdAt: now,
        },
        ...prev.auditLog,
      ],
    }));
  };

  const closeEmergency = (emergencyId: string) => {
    const em = db.emergencies.find((e) => e.id === emergencyId);
    if (!em) return { ok: false, error: 'Авария не найдена' };
    const st = db.stations.find((s) => s.id === em.stationId);
    if (st && st.waterState !== 'ok') {
      return {
        ok: false,
        error: 'Нельзя закрыть аварию: подача воды на станции ещё не подтверждена (Свет ≠ Насос ≠ Вода).',
      };
    }
    const now = nowIsoDushanbe();
    mutate((prev) => ({
      ...prev,
      emergencies: prev.emergencies.map((e) =>
        e.id === emergencyId ? { ...e, status: 'closed' } : e,
      ),
      auditLog: [
        {
          id: `audit-${Date.now()}`,
          actor: 'Диспетчер (демо)',
          action: 'close_emergency',
          entityType: 'Emergency',
          entityId: emergencyId,
          newSummary: `Авария ${em.code} закрыта в ${formatDushanbeDateTime(now)}`,
          createdAt: now,
        },
        ...prev.auditLog,
      ],
    }));
    return { ok: true };
  };

  const assignTanker: AppContextValue['assignTanker'] = (params) => {
    const task = createWaterTankerTask({
      ...params,
      nowIso: nowIsoDushanbe(),
    });
    mutate((prev) => ({
      ...prev,
      tankers: [task, ...prev.tankers],
    }));
  };

  const updateTankerStatus = (tankerId: string, status: TankerStatus) => {
    mutate((prev) => ({
      ...prev,
      tankers: prev.tankers.map((t) => (t.id === tankerId ? { ...t, status } : t)),
    }));
  };

  const createAidRequest = (householdId: string, description: string) => {
    const hh = db.households.find((h) => h.id === householdId);
    if (!hh) return;
    const now = nowIsoDushanbe();
    mutate((prev) => ({
      ...prev,
      aidRequests: [
        {
          id: `aid-${Date.now()}`,
          householdId,
          streetId: hh.streetId,
          description,
          status: 'new',
          createdAt: now,
        },
        ...prev.aidRequests,
      ],
    }));
  };

  const updateAidRequestStatus = (
    id: string,
    status: AidRequestStatus,
    assignee?: string,
  ) => {
    mutate((prev) => ({
      ...prev,
      aidRequests: prev.aidRequests.map((a) =>
        a.id === id ? { ...a, status, assignee: assignee ?? a.assignee } : a,
      ),
    }));
  };

  const submitResidentReport: AppContextValue['submitResidentReport'] = ({
    streetId,
    house,
    category,
    description,
  }) => {
    const now = nowIsoDushanbe();
    mutate((prev) => ({
      ...prev,
      residentReports: [
        {
          id: `rep-${Date.now()}`,
          streetId,
          house,
          category,
          description,
          status: 'new',
          createdAt: now,
        },
        ...prev.residentReports,
      ],
    }));
  };

  const updateResidentReportStatus: AppContextValue['updateResidentReportStatus'] = (
    id,
    status,
    assignee,
  ) => {
    mutate((prev) => ({
      ...prev,
      residentReports: prev.residentReports.map((r) =>
        r.id === id ? { ...r, status, assignee: assignee ?? r.assignee } : r,
      ),
    }));
  };

  const toggleWaterParamNorm = (sampleId: string, paramKey: string) => {
    mutate((prev) => ({
      ...prev,
      waterSamples: prev.waterSamples.map((s) => {
        if (s.id !== sampleId) return s;
        return {
          ...s,
          params: s.params.map((p) => {
            if (p.key !== paramKey) return p;
            if (p.normMax !== null) {
              return { ...p, normMax: null, normMin: null };
            }
            // Restore reasonable defaults
            const defaults: Record<string, { min?: number; max: number }> = {
              ph: { min: 6.5, max: 8.5 },
              turbidity: { max: 2.6 },
              hardness: { max: 7.0 },
              nitrates: { max: 45.0 },
              iron: { max: 0.3 },
              mineralization: { max: 1000 },
              chlorine: { min: 0.3, max: 0.5 },
              microbiology: { max: 50 },
            };
            const d = defaults[p.key] ?? { max: 10 };
            return { ...p, normMin: d.min ?? null, normMax: d.max };
          }),
        };
      }),
    }));
  };

  const verifyWaterSample = (sampleId: string, verified: boolean) => {
    mutate((prev) => ({
      ...prev,
      waterSamples: prev.waterSamples.map((s) =>
        s.id === sampleId ? { ...s, specialistVerified: verified } : s,
      ),
    }));
  };

  const publishWaterSampleNotice = (sampleId: string) => {
    const sample = db.waterSamples.find((s) => s.id === sampleId);
    if (!sample || !sample.specialistVerified) return;
    const nextVer = (sample.publishedNoticeVersion ?? 0) + 1;
    const now = nowIsoDushanbe();
    mutate((prev) => ({
      ...prev,
      waterSamples: prev.waterSamples.map((s) =>
        s.id === sampleId ? { ...s, publishedNoticeVersion: nextVer } : s,
      ),
      auditLog: [
        {
          id: `audit-${Date.now()}`,
          actor: sample.responsible,
          action: 'publish_wq_notice',
          entityType: 'WaterQualitySample',
          entityId: sampleId,
          newSummary: `Опубликовано сообщение о качестве воды (протокол ${sample.protocolNo}, версия ${nextVer})`,
          createdAt: now,
        },
        ...prev.auditLog,
      ],
    }));
  };

  const addHydrometWarning: AppContextValue['addHydrometWarning'] = (params) => {
    const warning = createHydrometWarning({
      ...params,
      nowIso: nowIsoDushanbe(),
    });
    mutate((prev) => ({
      ...prev,
      hydrometWarnings: [warning, ...prev.hydrometWarnings],
    }));
  };

  // --- Resident Appeals (Addendum Section 4) ---

  const submitResidentAppeal: AppContextValue['submitResidentAppeal'] = (params) => {
    if (db.offlineSimulated) {
      return {
        ok: false,
        error:
          'Сетевой режим отключён (офлайн). Черновик сохранён локально — повторите отправку при восстановлении связи.',
      };
    }
    if (!params.description.trim() || !params.address.trim()) {
      return {
        ok: false,
        error: 'Заполните адрес и описание проблемы.',
      };
    }

    const now = nowIsoDushanbe();
    const { appeal, deduplicated } = createResidentAppealRecord({
      existingAppeals: db.residentAppeals,
      clientRequestId: params.clientRequestId,
      householdId: params.householdId,
      districtId: params.districtId,
      streetId: params.streetId,
      address: params.address,
      category: params.category,
      description: params.description,
      photoName: params.photoName,
      photoDataUrl: params.photoDataUrl,
      nowIso: now,
    });

    if (deduplicated) {
      return { ok: true, appeal, deduplicated: true };
    }

    mutate((prev) => ({
      ...prev,
      residentAppeals: [appeal, ...prev.residentAppeals],
      auditLog: [
        {
          id: `audit-${Date.now()}-app`,
          actor: `Житель ${params.householdId}`,
          action: 'create_appeal',
          entityType: 'ResidentAppeal',
          entityId: appeal.ticketNumber,
          newSummary: `${params.category} (${params.districtId})`,
          createdAt: now,
        },
        ...prev.auditLog,
      ],
    }));

    return { ok: true, appeal, deduplicated: false };
  };

  const replyToAppeal: AppContextValue['replyToAppeal'] = ({
    appealId,
    senderRole,
    senderLabel,
    text,
  }) => {
    if (db.offlineSimulated) {
      return {
        ok: false,
        error: 'Сетевой режим отключён (офлайн). Сообщение не отправлено.',
      };
    }
    if (!text.trim()) {
      return { ok: false, error: 'Введите текст сообщения.' };
    }

    const now = nowIsoDushanbe();
    mutate((prev) => ({
      ...prev,
      residentAppeals: prev.residentAppeals.map((a) => {
        if (a.id !== appealId) return a;
        const msg = {
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          senderRole,
          senderLabel,
          text: text.trim(),
          createdAt: now,
          readByResident: senderRole === 'resident',
          readByOperator: senderRole === 'operator',
        };
        const nextStatus: AppealStatus =
          senderRole === 'operator' && a.status === 'registered'
            ? 'in_progress'
            : a.status;
        return {
          ...a,
          status: nextStatus,
          firstResponseAt:
            senderRole === 'operator' && !a.firstResponseAt ? now : a.firstResponseAt,
          messages: [...a.messages, msg],
          updatedAt: now,
        };
      }),
      auditLog: [
        {
          id: `audit-${Date.now()}-msg`,
          actor: senderLabel,
          action: senderRole === 'operator' ? 'operator_reply_appeal' : 'resident_reply_appeal',
          entityType: 'ResidentAppeal',
          entityId: appealId,
          newSummary: text.trim().slice(0, 80),
          createdAt: now,
        },
        ...prev.auditLog,
      ],
    }));

    return { ok: true };
  };

  const updateAppealStatus: AppContextValue['updateAppealStatus'] = ({
    appealId,
    status,
    actor,
    assignee,
    linkedOutageId,
    closureReason,
    note,
  }) => {
    const now = nowIsoDushanbe();
    mutate((prev) => ({
      ...prev,
      residentAppeals: prev.residentAppeals.map((a) => {
        if (a.id !== appealId) return a;
        const statusChanged = a.status !== status;
        return {
          ...a,
          status,
          assignee: assignee !== undefined ? assignee : a.assignee,
          linkedOutageId:
            linkedOutageId !== undefined ? linkedOutageId || undefined : a.linkedOutageId,
          closureReason: closureReason !== undefined ? closureReason : a.closureReason,
          firstResponseAt:
            !a.firstResponseAt && status !== 'registered' ? now : a.firstResponseAt,
          statusHistory: statusChanged
            ? [
                ...a.statusHistory,
                {
                  id: `st-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                  fromStatus: a.status,
                  toStatus: status,
                  actor,
                  note: note || closureReason,
                  at: now,
                },
              ]
            : a.statusHistory,
          updatedAt: now,
        };
      }),
      auditLog: [
        {
          id: `audit-${Date.now()}-st`,
          actor,
          action: 'update_appeal_status',
          entityType: 'ResidentAppeal',
          entityId: appealId,
          newSummary: `${status}${closureReason ? ` (${closureReason})` : ''}`,
          createdAt: now,
        },
        ...prev.auditLog,
      ],
    }));
  };

  const confirmAppealResolution = (appealId: string, householdId: string) => {
    const now = nowIsoDushanbe();
    mutate((prev) => ({
      ...prev,
      residentAppeals: prev.residentAppeals.map((a) => {
        if (a.id !== appealId || a.householdId !== householdId) return a;
        return {
          ...a,
          residentConfirmed: true,
          status: 'closed',
          closureReason: a.closureReason || 'Подтверждено жителем',
          statusHistory: [
            ...a.statusHistory,
            {
              id: `st-${Date.now()}-conf`,
              fromStatus: a.status,
              toStatus: 'closed',
              actor: `Житель ${householdId}`,
              note: 'Житель подтвердил решение проблемы',
              at: now,
            },
          ],
          updatedAt: now,
        };
      }),
    }));
  };

  const reopenAppeal = (appealId: string, householdId: string, reason: string) => {
    const now = nowIsoDushanbe();
    mutate((prev) => ({
      ...prev,
      residentAppeals: prev.residentAppeals.map((a) => {
        if (a.id !== appealId || a.householdId !== householdId) return a;
        return {
          ...a,
          residentConfirmed: false,
          status: 'reopened',
          messages: reason.trim()
            ? [
                ...a.messages,
                {
                  id: `msg-${Date.now()}-reopen`,
                  senderRole: 'resident',
                  senderLabel: `Житель ${householdId}`,
                  text: `Повторно открыто: ${reason.trim()}`,
                  createdAt: now,
                  readByResident: true,
                  readByOperator: false,
                },
              ]
            : a.messages,
          statusHistory: [
            ...a.statusHistory,
            {
              id: `st-${Date.now()}-reopen`,
              fromStatus: a.status,
              toStatus: 'reopened',
              actor: `Житель ${householdId}`,
              note: reason.trim() || 'Проблема не решена',
              at: now,
            },
          ],
          updatedAt: now,
        };
      }),
    }));
  };

  const markAppealMessagesRead = (appealId: string, readerRole: 'resident' | 'operator') => {
    mutate((prev) => ({
      ...prev,
      residentAppeals: prev.residentAppeals.map((a) => {
        if (a.id !== appealId) return a;
        const hasUnread = a.messages.some((m) =>
          readerRole === 'resident' ? !m.readByResident : !m.readByOperator,
        );
        if (!hasUnread) return a;
        return {
          ...a,
          messages: a.messages.map((m) =>
            readerRole === 'resident'
              ? { ...m, readByResident: true }
              : { ...m, readByOperator: true },
          ),
        };
      }),
    }));
  };

  const setAppealOverdueHours = (hours: number) => {
    mutate((prev) => ({
      ...prev,
      appealOverdueHours: Math.max(0.5, hours),
    }));
  };

  // --- Economic Analytics (Addendum Section 3) ---

  const updateEconomicSettings = (patch: Partial<EconomicSettings>) => {
    mutate((prev) => ({
      ...prev,
      economicSettings: { ...prev.economicSettings, ...patch },
    }));
  };

  const upsertOutageEconomics = (input: OutageEconomicInput) => {
    const now = nowIsoDushanbe();
    mutate((prev) => {
      const exists = prev.outageEconomics.some((e) => e.outageId === input.outageId);
      return {
        ...prev,
        outageEconomics: exists
          ? prev.outageEconomics.map((e) =>
              e.outageId === input.outageId ? { ...input, updatedAt: now } : e,
            )
          : [{ ...input, updatedAt: now }, ...prev.outageEconomics],
        auditLog: [
          {
            id: `audit-${Date.now()}-econ`,
            actor: 'Диспетчер / Аналитик (демо)',
            action: 'update_economics',
            entityType: 'OutageEconomicInput',
            entityId: input.outageId,
            newSummary: `${input.marking}, тариф ${input.tariffSomoniPerM3 ?? '—'}`,
            createdAt: now,
          },
          ...prev.auditLog,
        ],
      };
    });
  };

  const value: AppContextValue = {
    db,
    lang,
    setLang,
    role,
    setRole,
    selectedOutageId,
    setSelectedOutageId,
    selectedOutage,
    currentVersion,
    updateOutageDraft,
    createNewOutage,
    publishOutage,
    extendOutage,
    confirmEmergencyOutage,
    confirmOutageRestoration,
    setOutageLifecycle,
    recordAttempt,
    recordAcknowledgement,
    addQuestion,
    updateQuestion,
    addStreet,
    addHousehold,
    updateHousehold,
    importHouseholdsBatch,
    activateReserveAini,
    advanceDemoStep,
    resetAllDemo,
    importJsonBackup,
    toggleOfflineMode,
    updateStationState,
    triggerStationEmergency,
    closeEmergency,
    assignTanker,
    updateTankerStatus,
    createAidRequest,
    updateAidRequestStatus,
    submitResidentReport,
    updateResidentReportStatus,
    toggleWaterParamNorm,
    verifyWaterSample,
    publishWaterSampleNotice,
    addHydrometWarning,
    submitResidentAppeal,
    replyToAppeal,
    updateAppealStatus,
    confirmAppealResolution,
    reopenAppeal,
    markAppealMessagesRead,
    setAppealOverdueHours,
    updateEconomicSettings,
    upsertOutageEconomics,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
