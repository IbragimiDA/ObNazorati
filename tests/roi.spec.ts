import { describe, expect, it } from 'vitest';
import { DEFAULT_ROI, calcRoi } from '../src/domain/roi';

describe('calcRoi', () => {
  it('считает базовые допущения', () => {
    const r = calcRoi(DEFAULT_ROI);
    expect(r.callsSaving).toBe(2700);
    expect(r.timeSaving).toBe(1500);
    expect(r.waterSaving).toBe(50000);
    expect(r.monthlyBenefit).toBe(54200);
    expect(r.monthlyNet).toBe(39200);
    expect(r.paybackMonths).toBe(6.4);
    expect(r.paybackMonthsWithoutWater).toBeNull();
    expect(r.yearOneNet).toBe(220400);
    expect(r.roiYearOnePct).toBeCloseTo(88.16, 2);
    expect(r.costPerHouseholdPerYear).toBe(8.6);
    expect(r.cumulative).toHaveLength(25);
    expect(r.cumulative[0].value).toBe(-250000);
  });

  it('без сокращения потерь не окупается', () => {
    expect(calcRoi({ ...DEFAULT_ROI, lossReductionPct: 0 }).paybackMonths).toBeNull();
  });
});
