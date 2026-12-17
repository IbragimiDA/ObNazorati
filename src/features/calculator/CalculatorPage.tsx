import React, { useState } from 'react';
import { Calculator } from 'lucide-react';
import { useI18n } from '../../i18n';
import { DEFAULT_TARIFFS, calcWaterBill } from '../../domain/tariff';

const inputCls =
  'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none';

export const CalculatorPage: React.FC = () => {
  const { lang } = useI18n();
  const tj = lang === 'tj';
  const [residents, setResidents] = useState('4');
  const [volume, setVolume] = useState('12');
  const [normTariff, setNormTariff] = useState(String(DEFAULT_TARIFFS.normPerPerson));
  const [meterTariff, setMeterTariff] = useState(String(DEFAULT_TARIFFS.meterPerM3));

  const bill = calcWaterBill({
    residents: Number(residents),
    volumeM3: Number(volume),
    normPerPerson: Number(normTariff),
    meterPerM3: Number(meterTariff),
  });
  const cur = tj ? 'сомонӣ' : 'сомони';
  const fmt = (n: number) => n.toFixed(2);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">
        {tj ? 'Ҳисоби пардохт: бо ҳисобкунак ё бе он' : 'Калькулятор: со счётчиком или без'}
      </h1>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Calculator className="h-5 w-5 text-sky-700" />
            <span>{tj ? 'Маълумот' : 'Данные'}</span>
          </div>
          <div>
            <label htmlFor="calc-residents" className="text-sm font-semibold text-slate-700">
              {tj ? 'Шумораи сокинон' : 'Число жильцов'}
            </label>
            <input
              id="calc-residents"
              type="number"
              min={1}
              value={residents}
              onChange={(e) => setResidents(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="calc-volume" className="text-sm font-semibold text-slate-700">
              {tj ? 'Масрафи моҳона, м³' : 'Расход в месяц, м³'}
            </label>
            <input
              id="calc-volume"
              type="number"
              min={0}
              value={volume}
              onChange={(e) => setVolume(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="font-bold text-slate-900">{tj ? 'Тарифҳо' : 'Тарифы'}</div>
          <div>
            <label htmlFor="calc-norm" className="text-sm font-semibold text-slate-700">
              {tj ? 'Меъёр, сомонӣ ба як нафар' : 'Норматив, сомони на человека'}
            </label>
            <input
              id="calc-norm"
              type="number"
              min={0}
              step="0.01"
              value={normTariff}
              onChange={(e) => setNormTariff(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label htmlFor="calc-meter" className="text-sm font-semibold text-slate-700">
              {tj ? 'Бо ҳисобкунак, сомонӣ барои м³' : 'По счётчику, сомони за м³'}
            </label>
            <input
              id="calc-meter"
              type="number"
              min={0}
              step="0.01"
              value={meterTariff}
              onChange={(e) => setMeterTariff(e.target.value)}
              className={inputCls}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-sm font-semibold text-slate-600">
            {tj ? 'Аз рӯи меъёр (бе ҳисобкунак)' : 'По нормативу (без счётчика)'}
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {fmt(bill.byNorm)} {cur}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-sm font-semibold text-slate-600">
            {tj ? 'Аз рӯи ҳисобкунак' : 'По счётчику'}
          </div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {fmt(bill.byMeter)} {cur}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-sky-200 bg-sky-50 p-5 text-lg font-extrabold text-sky-900">
        {tj ? 'Сарфа дар як моҳ' : 'Экономия в месяц'}: {fmt(bill.saving)} {cur}
      </div>

      <p className="text-xs text-slate-500">
        Тарифы с 01.09.2025 (решение № 531), источник: Азия-Плюс, 06.09.2025. Расчёт ориентировочный.
      </p>
    </div>
  );
};
