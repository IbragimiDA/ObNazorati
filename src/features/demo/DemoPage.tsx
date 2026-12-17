import React, { useMemo, useState } from 'react';
import { Play, RotateCcw, CheckCircle2 } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { useApp } from '../../state/AppContext';
import { computeCoverage } from '../../domain/coverage';
import { buildFollowUpQueue } from '../../domain/queue';
import { StatusBadge } from '../../ui/StatusBadge';

export const DemoPage: React.FC = () => {
  const { db, lang, advanceDemoStep, resetAllDemo } = useApp();
  const isTj = lang === 'tj';
  const [lastMsg, setLastMsg] = useState<string>('');

  const handleNext = () => {
    const res = advanceDemoStep();
    setLastMsg(res.summary);
  };

  const handleReset = () => {
    resetAllDemo();
    setLastMsg('Демо сброшено к исходному учебному состоянию (15 стартовых семей, черновик).');
  };

  const o1 = db.outages.find((o) => o.id === 'outage-1') ?? db.outages[0];
  const versions = useMemo(
    () =>
      db.versions
        .filter((v) => v.outageId === o1.id)
        .sort((a, b) => a.versionNo - b.versionNo),
    [db.versions, o1.id],
  );

  const currentV = versions[versions.length - 1] ?? null;
  const currentCoverage = currentV
    ? computeCoverage(currentV, db.recipients, db.acknowledgements)
    : null;
  const currentQueue = currentV
    ? buildFollowUpQueue({
        version: currentV,
        recipients: db.recipients,
        households: db.households,
        attempts: db.deliveryAttempts,
        acknowledgements: db.acknowledgements,
        questions: db.questions,
        allVersions: db.versions,
      })
    : [];

  const chartData = versions.map((v) => {
    const cov = computeCoverage(v, db.recipients, db.acknowledgements);
    return {
      name: `V${v.versionNo}`,
      percent: cov.percent ?? 0,
      label: `${cov.confirmedCount}/${cov.activeCount}`,
    };
  });

  const stepsInfo = isTj
    ? [
        {
          step: 1,
          title: 'Қадами 1: V1 — Рӯдакӣ ва Сомонӣ (20.12.2026, 09:00–16:00)',
          expected: '8 оила; тасдиқ карданд H-01, H-02, H-05 (3/8 = 37,5%); хато H-07; савол H-06.',
        },
        {
          step: 2,
          title: 'Қадами 2: V2 — иваз ба 11:00–18:00 + кӯчаи Фирдавсӣ',
          expected: '12 оила (+4 нав); 3 ҷавоби пешина кӯҳна шуд (V1); фарогирӣ 0/12 (0%); дар навбат 12.',
        },
        {
          step: 3,
          title: 'Қадами 3: Тасдиқҳои нави V2 (H-01, H-02, H-09)',
          expected: 'Фарогирӣ то 3/12 (25%) боло рафт; дар навбат 9 оила монд.',
        },
        {
          step: 4,
          title: 'Қадами 4: V3 — кӯчаи Айнӣ илова шуд (бе ивази вақт)',
          expected: '15 оила (+3 нав H-16..H-18); тасдиқҳои пешина нигоҳ дошта шуданд — 3/15 (20%).',
        },
      ]
    : [
        {
          step: 1,
          title: 'Шаг 1: V1 — Рудаки и Сомони (20.12.2026, 09:00–16:00)',
          expected: '8 семей; подтвердили H-01, H-02, H-05 (3/8 = 37,5%); ошибка H-07; вопрос H-06.',
        },
        {
          step: 2,
          title: 'Шаг 2: V2 — перенос на 11:00–18:00 + улица Фирдавси',
          expected: '12 семей (+4 новых); 3 прежних ответа устарели (V1); охват 0/12 (0%); в очереди 12.',
        },
        {
          step: 3,
          title: 'Шаг 3: Новые подтверждения V2 (H-01, H-02, H-09)',
          expected: 'Охват вырос до 3/12 (25%); в очереди осталось 9 семей.',
        },
        {
          step: 4,
          title: 'Шаг 4: V3 — добавлена ул. Айни (без смены времени)',
          expected: '15 семей (+3 новых H-16..H-18); прежние подтверждения сохранены — 3/15 (20%).',
        },
      ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Демонстрация учебного сценария (Раздел 9)
          </h1>
          <p className="text-sm text-slate-600">
            Все числа вычисляются из данных доменным ядром в реальном времени и не зашиты в
            интерфейс.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-700 to-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:opacity-95"
          >
            <Play className="h-4 w-4" />
            <span>Следующий шаг ({Math.min(db.demoStep + 1, 4)}/4)</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800 hover:bg-rose-100"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Сбросить</span>
          </button>
        </div>
      </div>

      {lastMsg && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm font-semibold text-teal-950 flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-teal-700 shrink-0" />
          <span>{lastMsg}</span>
        </div>
      )}

      {/* Steps Timeline */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {stepsInfo.map((s) => {
          const done = db.demoStep >= s.step;
          const active = db.demoStep + 1 === s.step;
          return (
            <div
              key={s.step}
              className={`rounded-2xl border p-4 transition ${
                done
                  ? 'border-emerald-300 bg-emerald-50/70'
                  : active
                    ? 'border-sky-400 bg-sky-50/70'
                    : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-slate-900">{s.title}</span>
                <StatusBadge variant={done ? 'success' : active ? 'info' : 'neutral'}>
                  {done ? 'Выполнено' : active ? 'Далее' : 'Ожидает'}
                </StatusBadge>
              </div>
              <p className="text-xs text-slate-600 mt-1.5">{s.expected}</p>
            </div>
          );
        })}
      </div>

      {/* Live Computed State & Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">
            Вычисленные показатели текущей версии
          </h2>
          {currentV && currentCoverage ? (
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
                <div className="text-xs text-slate-500">Текущая версия</div>
                <div className="text-xl font-extrabold text-sky-900">
                  V{currentV.versionNo} (rev.{currentV.scheduleRev})
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
                <div className="text-xs text-slate-500">Затронуто семей</div>
                <div className="text-xl font-extrabold text-slate-900">
                  {currentCoverage.activeCount}
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3 border border-emerald-200">
                <div className="text-xs text-emerald-700">Актуальный охват</div>
                <div className="text-xl font-extrabold text-emerald-900">
                  {currentCoverage.confirmedCount}/{currentCoverage.activeCount} (
                  {currentCoverage.formattedPercent})
                </div>
              </div>
              <div className="rounded-xl bg-amber-50 p-3 border border-amber-200">
                <div className="text-xs text-amber-700">В очереди повтора</div>
                <div className="text-xl font-extrabold text-amber-900">{currentQueue.length}</div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Нажмите «Следующий шаг», чтобы выполнить публикацию V1.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 mb-3">
            Динамика охвата по версиям (вычисляется из данных)
          </h2>
          {chartData.length === 0 ? (
            <div className="h-48 flex items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-500">
              Данные появятся после шага 1.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value: number, _name, props) => [
                      `${value}% (${props.payload.label})`,
                      'Охват',
                    ]}
                  />
                  <Bar dataKey="percent" fill="#0284c7" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
