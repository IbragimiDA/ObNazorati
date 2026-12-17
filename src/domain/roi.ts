export const DEFAULT_ROI = {
  households: 50000,
  outagesPerMonth: 20,
  callsPerOutage: 150,
  callReductionPct: 30,
  costPerCall: 3,
  hoursSavedPerOutage: 3,
  hourCost: 25,
  waterSuppliedM3PerMonth: 10000000,
  lossReductionPct: 0.5,
  costPerM3: 1,
  implementationCost: 250000,
  operatingCostPerMonth: 15000,
};

export type RoiInput = typeof DEFAULT_ROI;

export interface RoiResult {
  callsSaving: number;
  timeSaving: number;
  waterSaving: number;
  monthlyBenefit: number;
  monthlyNet: number;
  paybackMonths: number | null;
  monthlyNetWithoutWater: number;
  paybackMonthsWithoutWater: number | null;
  yearOneNet: number;
  roiYearOnePct: number | null;
  costPerHouseholdPerYear: number | null;
  cumulative: { month: number; value: number }[];
}

const clean = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);
const money = (n: number): number => Math.round(n * 100) / 100;
const round1 = (n: number): number => Math.round(n * 10) / 10;

export function calcRoi(raw: RoiInput): RoiResult {
  const i: RoiInput = {
    households: clean(raw.households),
    outagesPerMonth: clean(raw.outagesPerMonth),
    callsPerOutage: clean(raw.callsPerOutage),
    callReductionPct: clean(raw.callReductionPct),
    costPerCall: clean(raw.costPerCall),
    hoursSavedPerOutage: clean(raw.hoursSavedPerOutage),
    hourCost: clean(raw.hourCost),
    waterSuppliedM3PerMonth: clean(raw.waterSuppliedM3PerMonth),
    lossReductionPct: clean(raw.lossReductionPct),
    costPerM3: clean(raw.costPerM3),
    implementationCost: clean(raw.implementationCost),
    operatingCostPerMonth: clean(raw.operatingCostPerMonth),
  };
  const callsSaving = money(i.outagesPerMonth * i.callsPerOutage * (i.callReductionPct / 100) * i.costPerCall);
  const timeSaving = money(i.outagesPerMonth * i.hoursSavedPerOutage * i.hourCost);
  const waterSaving = money(i.waterSuppliedM3PerMonth * (i.lossReductionPct / 100) * i.costPerM3);
  const monthlyBenefit = money(callsSaving + timeSaving + waterSaving);
  const monthlyNet = money(monthlyBenefit - i.operatingCostPerMonth);
  const monthlyNetWithoutWater = money(callsSaving + timeSaving - i.operatingCostPerMonth);
  const payback = (net: number): number | null =>
    net > 0 ? round1(i.implementationCost / net) : null;
  const yearOneNet = money(12 * monthlyNet - i.implementationCost);
  const cumulative = Array.from({ length: 25 }, (_, month) => ({
    month,
    value: money(-i.implementationCost + month * monthlyNet),
  }));
  return {
    callsSaving,
    timeSaving,
    waterSaving,
    monthlyBenefit,
    monthlyNet,
    paybackMonths: payback(monthlyNet),
    monthlyNetWithoutWater,
    paybackMonthsWithoutWater: payback(monthlyNetWithoutWater),
    yearOneNet,
    roiYearOnePct:
      i.implementationCost > 0 ? money((yearOneNet / i.implementationCost) * 100) : null,
    costPerHouseholdPerYear:
      i.households > 0
        ? money((i.implementationCost + 12 * i.operatingCostPerMonth) / i.households)
        : null,
    cumulative,
  };
}
