import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  Download,
  Info,
  Repeat,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import {
  DistrictId,
  EconomicDataMarking,
  OutageCauseCategory,
  OutageEconomicInput,
  OutageType,
  PaymentType,
} from '../../domain/types';
import {
  calculateOutageEconomics,
  computeDeduplicatedAffectedCount,
  getTrainingExampleEconomics,
} from '../../domain/economics';
import { computeDurationHours } from '../../domain/validation';
import { buildCsvString } from '../../domain/csv';
import { downloadTextFile } from '../../ui/utils';
import { StatusBadge } from '../../ui/StatusBadge';

export const EconomicsPage: React.FC = () => {
  const { db, lang, upsertOutageEconomics } = useApp();
  const isTj = lang === 'tj';

  const [districtFilter, setDistrictFilter] = useState<'all' | DistrictId>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | OutageType>('all');
  const [causeFilter, setCauseFilter] = useState<'all' | OutageCauseCategory>('all');
  const [selectedId, setSelectedId] = useState<string>(db.outages[0]?.id ?? 'outage-1');

  const trainingExample = useMemo(() => getTrainingExampleEconomics(), []);

  const filteredOutages = useMemo(() => {
    return db.outages.filter((o) => {
      if (typeFilter !== 'all' && o.type !== typeFilter) return false;
      if (causeFilter !== 'all' && (o.draft.causeCategory ?? 'technical_works') !== causeFilter) {
        return false;
      }
      if (districtFilter !== 'all') {
        const streetInDistrict = o.draft.streetIds.some((sid) => {
          const st = db.streets.find((s) => s.id === sid);
          return st?.districtId === districtFilter;
        });
        if (!streetInDistrict && o.draft.districtId !== districtFilter) return false;
      }
      return true;
    });
  }, [db.outages, db.streets, districtFilter, typeFilter, causeFilter]);

  const getInputForOutage = (outageId: string): OutageEconomicInput => {
    const existing = db.outageEconomics.find((e) => e.outageId === outageId);
    if (existing) return existing;
    const outage = db.outages.find((o) => o.id === outageId);
    const autoHours = outage
      ? computeDurationHours(
          outage.draft.date,
          outage.draft.startTime,
          outage.draft.restoreDate,
          outage.draft.restoreTime,
        )
      : null;
    return {
      outageId,
      durationHours: autoHours,
      baselineFlowM3PerHour: null,
      baselineSource: '',
      actualSuppliedM3: null,
      tariffSomoniPerM3: db.economicSettings.defaultTariffSomoniPerM3,
      paymentType: db.economicSettings.defaultPaymentType,
      materialsCost: 0,
      laborCost: 0,
      transportCost: 0,
      otherCost: 0,
      savedVariableCost: 0,
      deferredConsumptionM3: 0,
      marking: 'preliminary',
      updatedAt: new Date().toISOString(),
    };
  };

  const rows = useMemo(() => {
    return filteredOutages.map((outage) => {
      const input = getInputForOutage(outage.id);
      const isForecast = outage.lifecycle !== 'restored' && outage.lifecycle !== 'closed';
      const calc = calculateOutageEconomics(input, isForecast);
      return { outage, input, calc };
    });
  }, [filteredOutages, db.outageEconomics, db.economicSettings]);

  const deduplicatedHouseholds = useMemo(
    () => computeDeduplicatedAffectedCount(filteredOutages, db.households),
    [filteredOutages, db.households],
  );

  const totals = useMemo(() => {
    let totalHours = 0;
    let totalUndersupplied = 0;
    let totalLostRevenue = 0;
    let hasAnyRevenue = false;
    let totalCosts = 0;
    let totalSavings = 0;
    let totalBurden = 0;
    let hasAnyBurden = false;

    for (const r of rows) {
      totalHours += r.input.durationHours ?? 0;
      totalUndersupplied += r.calc.undersuppliedVolumeM3 ?? 0;
      totalCosts += r.calc.totalAdditionalCosts;
      totalSavings += r.calc.savedVariableCost;
      if (r.calc.estimatedLostRevenue !== null) {
        totalLostRevenue += r.calc.estimatedLostRevenue;
        hasAnyRevenue = true;
      }
      if (r.calc.preliminaryNetBurden !== null) {
        totalBurden += r.calc.preliminaryNetBurden;
        hasAnyBurden = true;
      }
    }

    return {
      totalHours: Math.round(totalHours * 100) / 100,
      totalUndersupplied: Math.round(totalUndersupplied * 100) / 100,
      totalLostRevenue: hasAnyRevenue ? Math.round(totalLostRevenue * 100) / 100 : null,
      totalCosts: Math.round(totalCosts * 100) / 100,
      totalSavings: Math.round(totalSavings * 100) / 100,
      totalBurden: hasAnyBurden ? Math.round(totalBurden * 100) / 100 : null,
    };
  }, [rows]);

  // Recurring street issues
  const recurringStreets = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of filteredOutages) {
      for (const sid of o.draft.streetIds) {
        counts.set(sid, (counts.get(sid) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .filter(([, cnt]) => cnt > 1)
      .map(([sid, cnt]) => ({
        streetName: db.streets.find((s) => s.id === sid)?.nameRu ?? sid,
        count: cnt,
      }));
  }, [filteredOutages, db.streets]);

  const activeOutage = db.outages.find((o) => o.id === selectedId) ?? db.outages[0];
  const activeInput = activeOutage ? getInputForOutage(activeOutage.id) : null;
  const activeIsForecast = activeOutage
    ? activeOutage.lifecycle !== 'restored' && activeOutage.lifecycle !== 'closed'
    : true;
  const activeCalc = activeInput ? calculateOutageEconomics(activeInput, activeIsForecast) : null;

  const updateActiveField = (patch: Partial<OutageEconomicInput>) => {
    if (!activeInput) return;
    upsertOutageEconomics({ ...activeInput, ...patch });
  };

  const handleExportCsv = () => {
    const headers = [
      'outage_id',
      'title',
      'type',
      'lifecycle',
      'forecast_or_actual',
      'marking',
      'duration_hours',
      'baseline_m3_per_hour',
      'actual_supplied_m3',
      'undersupplied_m3',
      'deferred_m3',
      'payment_type',
      'tariff_somoni_per_m3',
      'estimated_lost_revenue_somoni',
      'additional_costs_somoni',
      'saved_variable_cost_somoni',
      'preliminary_net_burden_somoni',
      'confidence',
      'methodology_note',
    ];
    const dataRows = rows.map(({ outage, input, calc }) => [
      outage.id,
      outage.title,
      outage.type,
      outage.lifecycle,
      calc.isForecast ? 'Прогноз (не закрыт)' : 'Факт',
      input.marking,
      input.durationHours ?? 'Недостаточно данных',
      input.baselineFlowM3PerHour ?? 'Недостаточно данных',
      input.actualSuppliedM3 ?? 0,
      calc.undersuppliedVolumeM3 ?? 'Недостаточно данных',
      input.deferredConsumptionM3,
      input.paymentType,
      input.tariffSomoniPerM3 ?? 'Недостаточно данных',
      calc.estimatedLostRevenue ?? calc.revenueUnavailableReason ?? 'Недостаточно данных',
      calc.totalAdditionalCosts,
      calc.savedVariableCost,
      calc.preliminaryNetBurden ?? calc.burdenUnavailableReason ?? 'Недостаточно данных',
      calc.confidence,
      'Методика (раздел 3.3 ТЗ): Недопоставка = max(0, Расход*Часы - Факт); Нагрузка = Выручка + ДопРасходы - Экономия. Без автосписаний.',
    ]);
    downloadTextFile(
      'obnazorat-economics.csv',
      buildCsvString(headers, dataRows),
      'text/csv;charset=utf-8',
    );
  };

  const markingLabel = (m: EconomicDataMarking) =>
    m === 'confirmed'
      ? isTj
        ? 'Аз ҷониби корманди масъул тасдиқ шудааст'
        : 'Подтверждено ответственным сотрудником'
      : m === 'preliminary'
        ? isTj
          ? 'Арзёбии пешакӣ'
          : 'Предварительная оценка'
        : isTj
          ? 'Маълумоти намоишӣ'
          : 'Демонстрационные данные';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {isTj
              ? 'Таҳлили иқтисодии идораи обтаъминкунӣ (арзёбии пешакӣ)'
              : 'Экономическая аналитика водоканала (предварительная оценка)'}
          </h1>
          <p className="text-sm text-slate-600">
            {isTj
              ? 'Арзёбии ҷудогонаи ҳаҷми дастнорасшудаи об (м³), даромади эҳтимолӣ, хароҷоти иловагӣ, сарфа ва бори холиси иқтисодӣ (сомонӣ). Бе ҷарима ва ҳисобкунии худкор.'
              : 'Раздельная оценка недопоставленного объёма (м³), расчётной выручки, затрат, экономии и предварительной чистой нагрузки (сомони). Без автоматических списаний и штрафов.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          <Download className="h-4 w-4" />
          <span>{isTj ? 'Содироти CSV (бо методика)' : 'Экспорт CSV (с методикой)'}</span>
        </button>
      </div>

      {/* Training Example Banner (Section 3.4) */}
      <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-amber-950 text-sm">
            <BookOpen className="h-4 w-4 text-amber-700" />
            <span>
              {isTj
                ? 'Мисоли таълимии намоишӣ (бахши 3.4 Супориши техникӣ)'
                : 'Демонстрационный учебный пример (Раздел 3.4 ТЗ)'}
            </span>
          </div>
          <StatusBadge variant="warning">
            {isTj
              ? 'Маълумоти намоишӣ (тарифҳои воқеии Душанбе нестанд)'
              : 'Демонстрационные данные (не реальные тарифы Душанбе)'}
          </StatusBadge>
        </div>
        <p className="text-xs text-amber-900">
          {isTj ? (
            <>
              Қатъи об <strong>{trainingExample.input.durationHours} соат</strong>, сарфи меъёрӣ{' '}
              <strong>{trainingExample.input.baselineFlowM3PerHour} м³/соат</strong>, таъмини
              воқеӣ <strong>{trainingExample.input.actualSuppliedM3} м³</strong> → ҳаҷми
              норасои об <strong>{trainingExample.result.undersuppliedVolumeM3} м³</strong>. Бо
              тарифи шартӣ{' '}
              <strong>{trainingExample.input.tariffSomoniPerM3?.toFixed(2)} сомонӣ/м³</strong>{' '}
              арзёбии даромади нагирифташуда ={' '}
              <strong>{trainingExample.result.estimatedLostRevenue} сомонӣ</strong>. Хароҷоти
              иловагӣ <strong>{trainingExample.result.totalAdditionalCosts} сомонӣ</strong> −
              сарфаи хароҷоти тағйирёбанда{' '}
              <strong>{trainingExample.result.savedVariableCost} сомонӣ</strong> = бори пешакии
              холис{' '}
              <strong className="text-sm text-amber-950">
                {trainingExample.result.preliminaryNetBurden} сомонӣ
              </strong>
              .
            </>
          ) : (
            <>
              Отключение <strong>{trainingExample.input.durationHours} ч</strong>, базовый расход{' '}
              <strong>{trainingExample.input.baselineFlowM3PerHour} м³/ч</strong>, фактическая
              подача <strong>{trainingExample.input.actualSuppliedM3} м³</strong> → недопоставленный
              объём <strong>{trainingExample.result.undersuppliedVolumeM3} м³</strong>. При условном
              тарифе <strong>{trainingExample.input.tariffSomoniPerM3?.toFixed(2)} сомони/м³</strong>{' '}
              оценка недополученной выручки ={' '}
              <strong>{trainingExample.result.estimatedLostRevenue} сомони</strong>. Доп. расходы{' '}
              <strong>{trainingExample.result.totalAdditionalCosts} сомони</strong> − экономия
              переменных затрат <strong>{trainingExample.result.savedVariableCost} сомони</strong> =
              предварительная чистая нагрузка{' '}
              <strong className="text-sm text-amber-950">
                {trainingExample.result.preliminaryNetBurden} сомони
              </strong>
              .
            </>
          )}
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center gap-3 shadow-xs">
        <select
          value={districtFilter}
          onChange={(e) => setDistrictFilter(e.target.value as 'all' | DistrictId)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
        >
          <option value="all">{isTj ? 'Ҳамаи 4 ноҳияи Душанбе' : 'Все 4 района Душанбе'}</option>
          {db.districts.map((d) => (
            <option key={d.id} value={d.id}>
              {isTj ? d.nameTj : d.nameRu}
            </option>
          ))}
        </select>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | OutageType)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
        >
          <option value="all">{isTj ? 'Ҳамаи намудҳо (нақшавӣ + садама)' : 'Все типы (план + авария)'}</option>
          <option value="plan">{isTj ? 'Нақшавӣ' : 'Плановые'}</option>
          <option value="emergency">{isTj ? 'Садамавӣ' : 'Аварийные'}</option>
        </select>

        <select
          value={causeFilter}
          onChange={(e) => setCauseFilter(e.target.value as 'all' | OutageCauseCategory)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
        >
          <option value="all">{isTj ? 'Ҳамаи сабабҳо' : 'Все причины'}</option>
          <option value="technical_works">{isTj ? 'Корҳои техникӣ' : 'Технические работы'}</option>
          <option value="accident">{isTj ? 'Садама дар шабака' : 'Авария'}</option>
          <option value="power_outage">{isTj ? 'Қатъи барқ' : 'Отключение электроэнергии'}</option>
          <option value="pump_stop">{isTj ? 'Боздошти насосҳо' : 'Остановка насосов'}</option>
          <option value="other">{isTj ? 'Сабаби дигар' : 'Иная причина'}</option>
        </select>

        {recurringStreets.length > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-rose-700 font-semibold ml-auto">
            <Repeat className="h-3.5 w-3.5" />
            <span>
              {isTj ? 'Минтақаҳои такроршаванда:' : 'Повторяющиеся зоны:'}{' '}
              {recurringStreets.map((s) => `${s.streetName} (${s.count})`).join(', ')}
            </span>
          </div>
        )}
      </div>

      {/* Aggregated KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] text-slate-500">{isTj ? 'Соатҳои қатъи об' : 'Часы отключения'}</div>
          <div className="text-xl font-extrabold text-slate-900">
            {totals.totalHours} {isTj ? 'соат' : 'ч'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] text-slate-500">
            {isTj ? 'Хонаводаҳо (бе такрор)' : 'Домохозяйств (без дублей)'}
          </div>
          <div className="text-xl font-extrabold text-slate-900">{deduplicatedHouseholds}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] text-slate-500">{isTj ? 'Норасои об' : 'Недопоставка воды'}</div>
          <div className="text-xl font-extrabold text-sky-800">{totals.totalUndersupplied} м³</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] text-slate-500">{isTj ? 'Арзёбии даромад' : 'Оценка выручки'}</div>
          <div className="text-xl font-extrabold text-amber-800">
            {totals.totalLostRevenue !== null
              ? `${totals.totalLostRevenue} ${isTj ? 'сомонӣ' : 'сомони'}`
              : isTj
                ? 'Маълумот нокифоя'
                : 'Недостаточно данных'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="text-[11px] text-slate-500">
            {isTj ? 'Хароҷот − сарфа' : 'Доп. расходы − экономия'}
          </div>
          <div className="text-sm font-extrabold text-slate-900 mt-1">
            {totals.totalCosts} − {totals.totalSavings} {isTj ? 'сомонӣ' : 'сомони'}
          </div>
        </div>
        <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3.5">
          <div className="text-[11px] text-teal-800 font-semibold">
            {isTj ? 'Бори холиси иқтисодӣ' : 'Чистая нагрузка'}
          </div>
          <div className="text-xl font-extrabold text-teal-950">
            {totals.totalBurden !== null
              ? `${totals.totalBurden} ${isTj ? 'сомонӣ' : 'сомони'}`
              : isTj
                ? 'Маълумот нокифоя'
                : 'Недостаточно данных'}
          </div>
        </div>
      </div>

      {/* Incident Economic Editor & Breakdown */}
      {activeOutage && activeInput && activeCalc && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-sky-700" />
                <h2 className="text-base font-bold text-slate-900">
                  Карточка инцидента и исходные данные
                </h2>
              </div>
              <select
                value={activeOutage.id}
                onChange={(e) => setSelectedId(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
              >
                {db.outages.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap gap-2">
              <StatusBadge variant={activeCalc.isForecast ? 'warning' : 'success'}>
                {activeCalc.isForecast
                  ? 'Прогноз (инцидент не закрыт)'
                  : 'Фактические данные (закрыт/восстановлен)'}
              </StatusBadge>
              <StatusBadge
                variant={
                  activeInput.marking === 'confirmed'
                    ? 'success'
                    : activeInput.marking === 'preliminary'
                      ? 'info'
                      : 'warning'
                }
              >
                {markingLabel(activeInput.marking)}
              </StatusBadge>
              <StatusBadge variant="neutral">
                Достоверность:{' '}
                {activeCalc.confidence === 'high'
                  ? 'высокая'
                  : activeCalc.confidence === 'medium'
                    ? 'средняя'
                    : activeCalc.confidence === 'low'
                      ? 'низкая'
                      : 'недостаточно данных'}
              </StatusBadge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Длительность (часов)
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={activeInput.durationHours ?? ''}
                  onChange={(e) =>
                    updateActiveField({
                      durationHours: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Базовый расход (м³/ч)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={activeInput.baselineFlowM3PerHour ?? ''}
                  onChange={(e) =>
                    updateActiveField({
                      baselineFlowM3PerHour: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  placeholder="Не указано"
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Факт. подача (м³)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={activeInput.actualSuppliedM3 ?? ''}
                  onChange={(e) =>
                    updateActiveField({
                      actualSuppliedM3: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Тип оплаты
                </label>
                <select
                  value={activeInput.paymentType}
                  onChange={(e) =>
                    updateActiveField({ paymentType: e.target.value as PaymentType })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="metered">По прибору учёта (объёмная)</option>
                  <option value="fixed">Фиксированная плата</option>
                  <option value="other">Иной порядок</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Тариф (сомони/м³)
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={activeInput.tariffSomoniPerM3 ?? ''}
                  onChange={(e) =>
                    updateActiveField({
                      tariffSomoniPerM3: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Отложенное потребление (м³)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={activeInput.deferredConsumptionM3}
                  onChange={(e) =>
                    updateActiveField({ deferredConsumptionM3: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Материалы (сомони)
                </label>
                <input
                  type="number"
                  min={0}
                  value={activeInput.materialsCost}
                  onChange={(e) =>
                    updateActiveField({ materialsCost: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Труд и транспорт (сомони)
                </label>
                <input
                  type="number"
                  min={0}
                  value={activeInput.laborCost + activeInput.transportCost}
                  onChange={(e) =>
                    updateActiveField({
                      laborCost: Number(e.target.value) || 0,
                      transportCost: 0,
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Экономия переменных затрат (сомони)
                </label>
                <input
                  type="number"
                  min={0}
                  value={activeInput.savedVariableCost}
                  onChange={(e) =>
                    updateActiveField({ savedVariableCost: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Маркировка данных
                </label>
                <select
                  value={activeInput.marking}
                  onChange={(e) =>
                    updateActiveField({ marking: e.target.value as EconomicDataMarking })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="demo">Демонстрационные данные</option>
                  <option value="preliminary">Предварительная оценка</option>
                  <option value="confirmed">Подтверждено ответственным сотрудником</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Источник базового расхода
                </label>
                <input
                  type="text"
                  value={activeInput.baselineSource}
                  onChange={(e) => updateActiveField({ baselineSource: e.target.value })}
                  placeholder="Показания приборов учёта / утверждённый расчёт"
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Calculation Breakdown Panel */}
          <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5 space-y-3 h-fit">
            <h3 className="text-base font-extrabold text-sky-950">Детализация расчёта</h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between border-b border-sky-200/70 pb-1.5">
                <span className="text-slate-600">Ожидаемый объём:</span>
                <span className="font-bold">
                  {activeCalc.expectedVolumeM3 !== null
                    ? `${activeCalc.expectedVolumeM3} м³`
                    : 'Недостаточно данных'}
                </span>
              </div>
              <div className="flex justify-between border-b border-sky-200/70 pb-1.5">
                <span className="text-slate-600">Недопоставленный объём:</span>
                <span className="font-bold">
                  {activeCalc.undersuppliedVolumeM3 !== null
                    ? `${activeCalc.undersuppliedVolumeM3} м³`
                    : 'Недостаточно данных'}
                </span>
              </div>
              <div className="flex justify-between border-b border-sky-200/70 pb-1.5">
                <span className="text-slate-600">Оценка недополученной выручки:</span>
                <span className="font-bold">
                  {activeCalc.estimatedLostRevenue !== null
                    ? `${activeCalc.estimatedLostRevenue} сомони`
                    : 'Недостаточно данных'}
                </span>
              </div>
              <div className="flex justify-between border-b border-sky-200/70 pb-1.5">
                <span className="text-slate-600">Дополнительные затраты:</span>
                <span className="font-bold">{activeCalc.totalAdditionalCosts} сомони</span>
              </div>
              <div className="flex justify-between border-b border-sky-200/70 pb-1.5">
                <span className="text-slate-600">Экономия переменных затрат:</span>
                <span className="font-bold text-emerald-700">
                  −{activeCalc.savedVariableCost} сомони
                </span>
              </div>
              <div className="flex justify-between pt-1 text-sm">
                <span className="font-bold text-sky-950">Чистая нагрузка:</span>
                <span className="font-extrabold text-sky-950">
                  {activeCalc.preliminaryNetBurden !== null
                    ? `${activeCalc.preliminaryNetBurden} сомони`
                    : 'Недостаточно данных'}
                </span>
              </div>
            </div>

            {(activeCalc.revenueUnavailableReason || activeCalc.burdenUnavailableReason) && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
                <Info className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  {activeCalc.revenueUnavailableReason || activeCalc.burdenUnavailableReason}
                </span>
              </div>
            )}

            <p className="text-[11px] text-slate-500">
              Расчётный недопоставленный объём не равен физическим потерям воды в сети, а
              ожидаемая выручка не является бухгалтерским убытком.
            </p>
          </div>
        </div>
      )}

      {/* Comparison Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3 overflow-x-auto">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <BarChart3 className="h-5 w-5 text-sky-700" />
          <span>Сравнение инцидентов</span>
        </div>
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-slate-500">
              <th className="py-2 pr-3">Инцидент</th>
              <th className="py-2 pr-3">Тип / Статус</th>
              <th className="py-2 pr-3">Часы</th>
              <th className="py-2 pr-3">Недопоставка</th>
              <th className="py-2 pr-3">Выручка</th>
              <th className="py-2 pr-3">Нагрузка</th>
              <th className="py-2">Маркировка</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map(({ outage, input, calc }) => (
              <tr
                key={outage.id}
                onClick={() => setSelectedId(outage.id)}
                className="cursor-pointer hover:bg-slate-50"
              >
                <td className="py-2 pr-3 font-semibold text-slate-900">{outage.title}</td>
                <td className="py-2 pr-3">
                  {outage.type === 'emergency' ? 'Авария' : 'Плановое'} •{' '}
                  {calc.isForecast ? 'Прогноз' : 'Факт'}
                </td>
                <td className="py-2 pr-3">{input.durationHours ?? '—'} ч</td>
                <td className="py-2 pr-3">
                  {calc.undersuppliedVolumeM3 !== null ? `${calc.undersuppliedVolumeM3} м³` : '—'}
                </td>
                <td className="py-2 pr-3">
                  {calc.estimatedLostRevenue !== null
                    ? `${calc.estimatedLostRevenue} сом.`
                    : 'Недостаточно данных'}
                </td>
                <td className="py-2 pr-3 font-bold">
                  {calc.preliminaryNetBurden !== null
                    ? `${calc.preliminaryNetBurden} сом.`
                    : 'Недостаточно данных'}
                </td>
                <td className="py-2">{markingLabel(input.marking)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
