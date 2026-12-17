export const DEFAULT_TARIFFS = { normPerPerson: 28.07, meterPerM3: 2.6 };

export interface WaterBillInput {
  residents: number;
  volumeM3: number;
  normPerPerson: number;
  meterPerM3: number;
}

const clean = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);
const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export function calcWaterBill(input: WaterBillInput): { byNorm: number; byMeter: number; saving: number } {
  const byNorm = round2(clean(input.residents) * clean(input.normPerPerson));
  const byMeter = round2(clean(input.volumeM3) * clean(input.meterPerM3));
  return { byNorm, byMeter, saving: round2(byNorm - byMeter) };
}
