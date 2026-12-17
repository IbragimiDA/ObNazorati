import { describe, expect, it } from 'vitest';
import { DEFAULT_TARIFFS, calcWaterBill } from '../src/domain/tariff';

describe('calcWaterBill', () => {
  it('computes norm vs meter for 4 residents and 12 m3', () => {
    expect(calcWaterBill({ residents: 4, volumeM3: 12, ...DEFAULT_TARIFFS })).toEqual({
      byNorm: 112.28,
      byMeter: 31.2,
      saving: 81.08,
    });
  });

  it('treats negative and NaN input as zero', () => {
    expect(
      calcWaterBill({ residents: -3, volumeM3: NaN, normPerPerson: 28.07, meterPerM3: 2.6 }),
    ).toEqual({ byNorm: 0, byMeter: 0, saving: 0 });
  });
});
