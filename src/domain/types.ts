export type Lang = 'ru' | 'tj';

export type DemoRole = 'dispatcher' | 'resident' | 'governance';

export type DistrictId = 'ismoili_somoni' | 'sino' | 'firdavsi' | 'shohmansur';

export interface District {
  id: DistrictId;
  nameRu: string;
  nameTj: string;
}

export interface Street {
  id: string;
  districtId: DistrictId;
  mahalla: string;
  nameRu: string;
  nameTj: string;
  isReserve?: boolean;
}

export type ChannelType = 'telegram' | 'whatsapp' | 'sms' | 'call' | 'mahalla' | 'none';

export type ChannelStatus = 'verified' | 'unverified' | 'missing' | 'unavailable';

export interface Household {
  id: string;
  code: string; // e.g., H-01
  streetId: string;
  house: string;
  channel: ChannelType;
  maskedContact: string;
  verified: boolean;
  channelUnavailable?: boolean;
  active: boolean;
  needsHelp?: boolean; // Voluntary flag; visible ONLY to authorized dispatcher role
  isReserve?: boolean; // Reserve households (e.g. Aini H-16..H-18)
  verifiedAt?: string;
}

export type OutageType = 'plan' | 'emergency';

export type OutageCauseCategory =
  | 'technical_works'
  | 'accident'
  | 'power_outage'
  | 'pump_stop'
  | 'other';

export type OutageLifecycle =
  | 'draft'
  | 'published'
  | 'updated'
  | 'in_progress'
  | 'extended'
  | 'awaiting_check'
  | 'restored'
  | 'closed'
  | 'cancelled';

export interface OutageDraft {
  reason: string;
  causeCategory?: OutageCauseCategory;
  description: string;
  date: string; // DD.MM.YYYY
  startTime: string; // HH:MM
  restoreDate: string; // DD.MM.YYYY
  restoreTime: string; // HH:MM
  dispatchContact: string;
  streetIds: string[];
  districtId?: DistrictId;
  zoneName?: string;
  responsibleOperator?: string;
  infoSource?: string;
  affectedHouseholdsOverride?: number | null;
  affectedSocialObjectsOverride?: number | null;
  altWaterConfirmed?: boolean;
  altWaterLocation?: string;
  altWaterSchedule?: string;
  altWaterConfirmedBy?: string;
  important: boolean;
}

export interface Outage {
  id: string;
  title: string;
  type: OutageType;
  lifecycle: OutageLifecycle;
  draft: OutageDraft;
  currentVersionId: string | null;
  actualStartAt?: string;
  actualRestoreAt?: string;
  extensionReason?: string;
  emergencyConfirmedByOperator?: boolean;
  restorationConfirmedBy?: string;
  restorationNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type VersionStatusKind = 'initial' | 'updated' | 'cancelled' | 'restored';

export interface NotificationVersion {
  id: string;
  outageId: string;
  versionNo: number;
  scheduleRev: number;
  date: string;
  startTime: string;
  restoreDate: string;
  restoreTime: string;
  reason: string;
  description: string;
  dispatchContact: string;
  streetIds: string[];
  texts: {
    ru: string;
    tj: string;
  };
  statusKind: VersionStatusKind;
  author: string;
  createdAt: string;
}

export interface Recipient {
  id: string;
  versionId: string;
  householdId: string;
  isNew: boolean;
  isRemoved: boolean;
}

export type DeliveryAttemptResult =
  | 'not_sent'
  | 'demo_sent'
  | 'call_done'
  | 'mahalla_handed'
  | 'error';

export interface DeliveryAttempt {
  id: string;
  outageId: string;
  versionId: string;
  recipientId: string;
  householdId: string;
  channel: ChannelType;
  result: DeliveryAttemptResult;
  isDemo: boolean;
  note?: string;
  actor: string;
  at: string;
}

export type AcknowledgementAnswer =
  | 'received'
  | 'not_received'
  | 'needs_clarification'
  | 'no_answer';

export type ConfirmationStatus =
  | 'pending'
  | 'confirmed'
  | 'not_received'
  | 'needs_clarification'
  | 'no_answer'
  | 'stale';

export interface Acknowledgement {
  id: string;
  outageId: string;
  versionId: string;
  scheduleRev: number;
  householdId: string;
  answer: AcknowledgementAnswer;
  actor: string;
  at: string;
}

export type QuestionStatus = 'new' | 'in_progress' | 'answered' | 'closed';

export interface Question {
  id: string;
  outageId: string;
  versionId: string;
  householdId: string;
  text: string;
  status: QuestionStatus;
  answer?: string;
  assignee?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  entityType: string;
  entityId: string;
  oldSummary?: string;
  newSummary?: string;
  createdAt: string;
}

export interface PublishPreview {
  nextVersionNo: number;
  nextScheduleRev: number;
  scheduleChanged: boolean;
  addedStreetIds: string[];
  removedStreetIds: string[];
  newHouseholdIds: string[];
  removedHouseholdIds: string[];
  removedAlreadyNotifiedIds: string[];
  staleConfirmationHouseholdIds: string[];
  missingChannelHouseholdIds: string[];
  totalActiveRecipients: number;
  conflictingOutages: Outage[];
}

export interface QueueItem {
  household: Household;
  recipient: Recipient;
  priority: 1 | 2 | 3 | 4 | 5 | 6;
  primaryReason:
    | 'channel_missing_or_unverified'
    | 'delivery_error'
    | 'stale_confirmation'
    | 'new_recipient'
    | 'no_current_confirmation'
    | 'open_question';
  allReasons: string[];
  recommendedAction: string;
  recommendedChannel: ChannelType;
  isUrgent: boolean;
  channelStatus: ChannelStatus;
  latestAttempt?: DeliveryAttempt;
  confirmationStatus: ConfirmationStatus;
  staleVersionNo?: number;
  openQuestions: Question[];
}

// --- Extension Modules (P1/P2) ---

export type AlertLevel = 'green' | 'yellow' | 'orange' | 'red';

export type BinaryEquipmentState = 'ok' | 'off' | 'fault' | 'unknown';

export interface PumpingStation {
  id: string;
  code: string; // НС-01, НС-02, НС-03
  nameRu: string;
  nameTj: string;
  districtId: DistrictId;
  streetIds: string[];
  socialObjectIds: string[];
  powerState: BinaryEquipmentState;
  pumpState: BinaryEquipmentState;
  waterState: BinaryEquipmentState;
  reserveHours: number;
  updatedAt: string;
  source: string;
}

export interface EmergencyEvent {
  id: string;
  code: string; // A1, A2...
  stationId: string;
  reason: string;
  level: AlertLevel;
  startedAt: string;
  etaText: string; // e.g., "уточняется" or "18:00"
  streetIds: string[];
  affectedHouseholdIds: string[];
  affectedSocialObjectIds: string[];
  status: 'open' | 'water_checking' | 'closed';
  savedOffline: boolean;
  notes: string[];
  createdAt: string;
}

export type SocialObjectKind = 'clinic' | 'hospital' | 'school' | 'kindergarten';

export interface SocialObject {
  id: string;
  nameRu: string;
  nameTj: string;
  kind: SocialObjectKind;
  districtId: DistrictId;
  streetId: string;
  reserveLiters: number;
  contactName: string;
  maskedPhone: string;
}

export type TankerStatus = 'assigned' | 'en_route' | 'delivered' | 'failed';

export interface WaterTankerTask {
  id: string;
  emergencyId?: string;
  targetName: string;
  streetId: string;
  scheduledTime: string;
  volumeLiters: number;
  assignee: string;
  status: TankerStatus;
  createdAt: string;
}

export type AidRequestStatus =
  | 'new'
  | 'verified'
  | 'assigned'
  | 'en_route'
  | 'delivered'
  | 'failed';

export interface AidRequest {
  id: string;
  householdId: string;
  streetId: string;
  description: string;
  status: AidRequestStatus;
  assignee?: string;
  createdAt: string;
}

export interface ResidentIssueReport {
  id: string;
  streetId: string;
  house: string;
  category: 'leak' | 'no_water' | 'low_pressure' | 'turbidity';
  description: string;
  status: 'new' | 'in_progress' | 'resolved';
  assignee?: string;
  createdAt: string;
}

export interface WaterQualityParam {
  key: string;
  nameRu: string;
  nameTj: string;
  value: number;
  unit: string;
  normMax: number | null; // null => "не оценено" (Q1)
  normMin?: number | null;
}

export interface WaterQualitySample {
  id: string;
  zoneName: string;
  districtId: DistrictId;
  pointName: string;
  sampledAt: string;
  analyzedAt: string;
  labName: string;
  protocolNo: string;
  responsible: string;
  specialistVerified: boolean;
  publishedNoticeVersion: number | null;
  params: WaterQualityParam[];
}

export interface HydrometWarning {
  id: string;
  hazardType: 'heavy_rain' | 'turbidity_varzob' | 'flood' | 'mudflow' | 'frost' | 'heat';
  source: string;
  validUntil: string;
  affectedDistrictIds: DistrictId[];
  affectedIntake: string;
  note: string;
  isTraining: boolean; // H1: never creates an automatic emergency fact
  createdAt: string;
}

export interface SupplyScheduleEntry {
  id: string;
  streetId: string;
  districtId: DistrictId;
  sourceName: string;
  plannedWindow: string;
  actualStatus: 'normal' | 'intermittent' | 'outage' | 'low_pressure';
  validUntil: string;
  updatedAt: string;
}

// --- Resident-Operator Two-Way Communication (Addendum Section 4) ---

export type AppealCategory =
  | 'no_water'
  | 'low_pressure'
  | 'leak'
  | 'water_quality'
  | 'notification_error'
  | 'other';

export type AppealStatus =
  | 'registered'
  | 'in_progress'
  | 'awaiting_clarification'
  | 'solution_sent'
  | 'closed'
  | 'reopened';

export type AppealPriority = 'high' | 'medium' | 'normal';

export interface AppealMessage {
  id: string;
  senderRole: 'resident' | 'operator';
  senderLabel: string;
  text: string;
  createdAt: string;
  readByResident: boolean;
  readByOperator: boolean;
}

export interface AppealStatusChange {
  id: string;
  fromStatus: AppealStatus | null;
  toStatus: AppealStatus;
  actor: string;
  note?: string;
  at: string;
}

export interface ResidentAppeal {
  id: string;
  ticketNumber: string;
  clientRequestId?: string;
  householdId: string;
  districtId: DistrictId;
  streetId: string;
  address: string;
  category: AppealCategory;
  priority: AppealPriority;
  description: string;
  photoName?: string;
  photoDataUrl?: string;
  status: AppealStatus;
  assignee?: string;
  linkedOutageId?: string;
  closureReason?: string;
  residentConfirmed?: boolean;
  messages: AppealMessage[];
  statusHistory: AppealStatusChange[];
  createdAt: string;
  updatedAt: string;
  firstResponseAt?: string;
}

// --- Water Utility Economic Analytics (Addendum Section 3) ---

export type PaymentType = 'metered' | 'fixed' | 'other';
export type EconomicDataMarking = 'demo' | 'preliminary' | 'confirmed';
export type ConfidenceLevel = 'high' | 'medium' | 'low' | 'insufficient';

export interface EconomicSettings {
  defaultTariffSomoniPerM3: number;
  defaultPaymentType: PaymentType;
  currencyLabel: string;
}

export interface OutageEconomicInput {
  outageId: string;
  durationHours: number | null;
  affectedConnectionsOverride?: number | null;
  baselineFlowM3PerHour: number | null;
  baselineSource: string;
  actualSuppliedM3: number | null;
  tariffSomoniPerM3: number | null;
  paymentType: PaymentType;
  materialsCost: number;
  laborCost: number;
  transportCost: number;
  otherCost: number;
  savedVariableCost: number;
  deferredConsumptionM3: number;
  marking: EconomicDataMarking;
  updatedAt: string;
}

export interface AppDatabase {
  districts: District[];
  streets: Street[];
  households: Household[];
  outages: Outage[];
  versions: NotificationVersion[];
  recipients: Recipient[];
  deliveryAttempts: DeliveryAttempt[];
  acknowledgements: Acknowledgement[];
  questions: Question[];
  auditLog: AuditLogEntry[];
  stations: PumpingStation[];
  emergencies: EmergencyEvent[];
  socialObjects: SocialObject[];
  tankers: WaterTankerTask[];
  aidRequests: AidRequest[];
  residentReports: ResidentIssueReport[];
  residentAppeals: ResidentAppeal[];
  appealOverdueHours: number;
  economicSettings: EconomicSettings;
  outageEconomics: OutageEconomicInput[];
  waterSamples: WaterQualitySample[];
  hydrometWarnings: HydrometWarning[];
  supplySchedules: SupplyScheduleEntry[];
  urgentThresholdHours: number;
  offlineSimulated: boolean;
  demoStep: number;
  lastUpdatedAt: string;
}
