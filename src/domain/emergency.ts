import {
  AlertLevel,
  EmergencyEvent,
  Household,
  HydrometWarning,
  PumpingStation,
  SocialObject,
  WaterQualityParam,
  WaterQualitySample,
  WaterTankerTask,
} from './types';
import { computeAffectedHouseholds } from './recipients';

/**
 * ER-01..ER-03: Creates an EmergencyEvent from a PumpingStation outage.
 * Household count and social objects are calculated separately (S1: social objects do NOT inflate household count).
 */
export function registerStationEmergency(params: {
  station: PumpingStation;
  existingEmergencies: EmergencyEvent[];
  households: Household[];
  socialObjects: SocialObject[];
  reason: string;
  level: AlertLevel;
  etaText: string;
  offlineSimulated: boolean;
  nowIso: string;
}): EmergencyEvent {
  const {
    station,
    existingEmergencies,
    households,
    socialObjects,
    reason,
    level,
    etaText,
    offlineSimulated,
    nowIso,
  } = params;

  const nextNum = existingEmergencies.length + 1;
  const affectedHouseholds = computeAffectedHouseholds(households, station.streetIds, false);
  const stationSocialIds = new Set(station.socialObjectIds);
  const affectedSocials = socialObjects.filter(
    (s) => stationSocialIds.has(s.id) || station.streetIds.includes(s.streetId),
  );

  return {
    id: `em-${nextNum}-${Date.now()}`,
    code: `A${nextNum}`,
    stationId: station.id,
    reason,
    level,
    startedAt: nowIso,
    etaText: etaText.trim() || 'уточняется',
    streetIds: [...station.streetIds],
    affectedHouseholdIds: affectedHouseholds.map((h) => h.id),
    affectedSocialObjectIds: affectedSocials.map((s) => s.id),
    status: 'open',
    savedOffline: offlineSimulated,
    notes: [],
    createdAt: nowIso,
  };
}

/**
 * ER-07: Power restored != Pump running != Water flowing.
 * An emergency CANNOT be marked closed unless waterState === 'ok'.
 */
export function canCloseEmergency(station: PumpingStation): boolean {
  return station.waterState === 'ok';
}

/**
 * ER-06 / S2: Creating a water tanker dispatch starts strictly as 'assigned' (never 'delivered').
 */
export function createWaterTankerTask(params: {
  emergencyId?: string;
  targetName: string;
  streetId: string;
  scheduledTime: string;
  volumeLiters: number;
  assignee: string;
  nowIso: string;
}): WaterTankerTask {
  return {
    id: `tank-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    emergencyId: params.emergencyId,
    targetName: params.targetName,
    streetId: params.streetId,
    scheduledTime: params.scheduledTime,
    volumeLiters: params.volumeLiters,
    assignee: params.assignee,
    status: 'assigned',
    createdAt: params.nowIso,
  };
}

export type ParamEvaluation = 'norm' | 'exceeded' | 'not_evaluated';

/**
 * WQ-03 / Q1: Evaluates a water quality parameter ONLY against an approved norm.
 * If normMax is null/missing, returns 'not_evaluated' ("не оценено").
 */
export function evaluateWaterParam(param: WaterQualityParam): ParamEvaluation {
  if (param.normMax === null || param.normMax === undefined) {
    return 'not_evaluated';
  }
  if (param.normMin !== null && param.normMin !== undefined && param.value < param.normMin) {
    return 'exceeded';
  }
  if (param.value > param.normMax) {
    return 'exceeded';
  }
  return 'norm';
}

export function evaluateWaterSample(sample: WaterQualitySample): {
  status: 'ok' | 'attention' | 'not_evaluated';
  exceededCount: number;
  notEvaluatedCount: number;
} {
  let exceededCount = 0;
  let notEvaluatedCount = 0;
  for (const p of sample.params) {
    const res = evaluateWaterParam(p);
    if (res === 'exceeded') exceededCount++;
    if (res === 'not_evaluated') notEvaluatedCount++;
  }
  if (exceededCount > 0) return { status: 'attention', exceededCount, notEvaluatedCount };
  if (notEvaluatedCount === sample.params.length) {
    return { status: 'not_evaluated', exceededCount, notEvaluatedCount };
  }
  return { status: 'ok', exceededCount, notEvaluatedCount };
}

/**
 * H1: Adding a hydromet warning NEVER creates an EmergencyEvent or marks water unsafe.
 */
export function createHydrometWarning(params: {
  hazardType: HydrometWarning['hazardType'];
  source: string;
  validUntil: string;
  affectedDistrictIds: HydrometWarning['affectedDistrictIds'];
  affectedIntake: string;
  note: string;
  nowIso: string;
}): HydrometWarning {
  return {
    id: `hm-${Date.now()}`,
    hazardType: params.hazardType,
    source: params.source,
    validUntil: params.validUntil,
    affectedDistrictIds: params.affectedDistrictIds,
    affectedIntake: params.affectedIntake,
    note: params.note,
    isTraining: true,
    createdAt: params.nowIso,
  };
}
