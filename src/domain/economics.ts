import {
  ConfidenceLevel,
  Household,
  Outage,
  OutageEconomicInput,
} from './types';
import { computeAffectedHouseholds } from './recipients';

export interface EconomicCalculationResult {
  expectedVolumeM3: number | null;
  undersuppliedVolumeM3: number | null;
  billableUndersuppliedM3: number | null;
  estimatedLostRevenue: number | null;
  revenueUnavailableReason: string | null;
  totalAdditionalCosts: number;
  savedVariableCost: number;
  preliminaryNetBurden: number | null;
  burdenUnavailableReason: string | null;
  confidence: ConfidenceLevel;
  isForecast: boolean;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Water Utility Economic Analytics methodology (Addendum Section 3.3).
 * Never fabricates lost revenue for fixed-rate tariffs or missing data.
 */
export function calculateOutageEconomics(
  input: OutageEconomicInput,
  isForecast: boolean,
): EconomicCalculationResult {
  const totalAdditionalCosts = round2(
    Math.max(0, input.materialsCost || 0) +
      Math.max(0, input.laborCost || 0) +
      Math.max(0, input.transportCost || 0) +
      Math.max(0, input.otherCost || 0),
  );
  const savedVariableCost = round2(Math.max(0, input.savedVariableCost || 0));

  const hasDuration = input.durationHours !== null && input.durationHours > 0;
  const hasBaseline =
    input.baselineFlowM3PerHour !== null && input.baselineFlowM3PerHour >= 0;

  if (!hasDuration || !hasBaseline) {
    return {
      expectedVolumeM3: null,
      undersuppliedVolumeM3: null,
      billableUndersuppliedM3: null,
      estimatedLostRevenue: null,
      revenueUnavailableReason: 'Недостаточно данных (укажите длительность и базовый расход м³/ч)',
      totalAdditionalCosts,
      savedVariableCost,
      preliminaryNetBurden: null,
      burdenUnavailableReason: 'Недостаточно данных для полной оценки выручки',
      confidence: 'insufficient',
      isForecast,
    };
  }

  const expectedVolumeM3 = round2(input.baselineFlowM3PerHour! * input.durationHours!);
  const actualSupplied = Math.max(0, input.actualSuppliedM3 ?? 0);
  const undersuppliedVolumeM3 = round2(Math.max(0, expectedVolumeM3 - actualSupplied));
  const deferred = Math.max(0, input.deferredConsumptionM3 || 0);
  const billableUndersuppliedM3 = round2(Math.max(0, undersuppliedVolumeM3 - deferred));

  if (input.paymentType === 'fixed') {
    return {
      expectedVolumeM3,
      undersuppliedVolumeM3,
      billableUndersuppliedM3,
      estimatedLostRevenue: null,
      revenueUnavailableReason:
        'Для фиксированной платы расчёт недополученной выручки неприменим без согласованной методики начисления и перерасчёта',
      totalAdditionalCosts,
      savedVariableCost,
      preliminaryNetBurden: null,
      burdenUnavailableReason:
        'Недостаточно данных (фиксированный тариф — выручка не оценивается автоматически)',
      confidence: 'low',
      isForecast,
    };
  }

  if (input.paymentType === 'other') {
    return {
      expectedVolumeM3,
      undersuppliedVolumeM3,
      billableUndersuppliedM3,
      estimatedLostRevenue: null,
      revenueUnavailableReason:
        'Недостаточно данных (для иного порядка оплаты требуется согласованная методика)',
      totalAdditionalCosts,
      savedVariableCost,
      preliminaryNetBurden: null,
      burdenUnavailableReason: 'Недостаточно данных для оценки выручки при ином порядке оплаты',
      confidence: 'low',
      isForecast,
    };
  }

  if (input.tariffSomoniPerM3 === null || input.tariffSomoniPerM3 <= 0) {
    return {
      expectedVolumeM3,
      undersuppliedVolumeM3,
      billableUndersuppliedM3,
      estimatedLostRevenue: null,
      revenueUnavailableReason: 'Недостаточно данных (не указан действующий тариф сомони/м³)',
      totalAdditionalCosts,
      savedVariableCost,
      preliminaryNetBurden: null,
      burdenUnavailableReason: 'Недостаточно данных (отсутствует тариф)',
      confidence: 'insufficient',
      isForecast,
    };
  }

  const estimatedLostRevenue = round2(billableUndersuppliedM3 * input.tariffSomoniPerM3);
  const preliminaryNetBurden = round2(
    estimatedLostRevenue + totalAdditionalCosts - savedVariableCost,
  );

  const confidence: ConfidenceLevel =
    input.marking === 'confirmed'
      ? 'high'
      : input.actualSuppliedM3 !== null
        ? 'medium'
        : 'low';

  return {
    expectedVolumeM3,
    undersuppliedVolumeM3,
    billableUndersuppliedM3,
    estimatedLostRevenue,
    revenueUnavailableReason: null,
    totalAdditionalCosts,
    savedVariableCost,
    preliminaryNetBurden,
    burdenUnavailableReason: null,
    confidence,
    isForecast,
  };
}

/**
 * Built-in training example from Addendum Section 3.4:
 * 3h * 40 m3/h = 120 m3 * 2.50 somoni/m3 = 300 somoni + 500 costs - 80 savings = 720 somoni.
 */
export function getTrainingExampleEconomics(): {
  input: OutageEconomicInput;
  result: EconomicCalculationResult;
} {
  const input: OutageEconomicInput = {
    outageId: 'training-example',
    durationHours: 3,
    affectedConnectionsOverride: 120,
    baselineFlowM3PerHour: 40,
    baselineSource: 'Учебный пример (раздел 3.4 ТЗ)',
    actualSuppliedM3: 0,
    tariffSomoniPerM3: 2.5,
    paymentType: 'metered',
    materialsCost: 300,
    laborCost: 120,
    transportCost: 80,
    otherCost: 0,
    savedVariableCost: 80,
    deferredConsumptionM3: 0,
    marking: 'demo',
    updatedAt: '2026-12-17T10:30:00+05:00',
  };
  return {
    input,
    result: calculateOutageEconomics(input, false),
  };
}

/**
 * Computes deduplicated affected households across multiple outages so overlapping zones
 * are never double-counted (Addendum Section 3.5).
 */
export function computeDeduplicatedAffectedCount(
  outages: Outage[],
  households: Household[],
): number {
  const streetSet = new Set<string>();
  for (const o of outages) {
    for (const sid of o.draft.streetIds) {
      streetSet.add(sid);
    }
  }
  return computeAffectedHouseholds(households, Array.from(streetSet)).length;
}
