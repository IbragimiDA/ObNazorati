import React, { useState } from 'react';
import { TrendingUp } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DEFAULT_ROI, calcRoi, type RoiInput } from '../../domain/roi';

const inputCls =
  'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none';
const cardCls = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-xs';
const h2Cls = 'text-xl font-extrabold text-slate-900';

type Field = { key: keyof RoiInput; label: string };
const GROUPS: { title: string; fields: Field[] }[] = [
  {
    title: 'Масштаб и звонки',
    fields: [
      { key: 'households', label: 'Домохозяйств в охвате' },
      { key: 'outagesPerMonth', label: 'Отключений в месяц' },
      { key: 'callsPerOutage', label: 'Звонков в диспетчерскую на одно отключение' },
      { key: 'callReductionPct', label: 'Сокращение звонков, %' },
      { key: 'costPerCall', label: 'Стоимость обработки звонка, сомони' },
    ],
  },
  {
    title: 'Время диспетчера и потери воды',
    fields: [
      { key: 'hoursSavedPerOutage', label: 'Экономия времени диспетчера на отключение, ч' },
      { key: 'hourCost', label: 'Стоимость часа работы, сомони' },
      { key: 'waterSuppliedM3PerMonth', label: 'Подача воды в сеть, м³ в месяц' },
      {
        key: 'lossReductionPct',
        label: 'Сокращение потерь за счёт быстрых сообщений об утечках, % от подачи',
      },
      { key: 'costPerM3', label: 'Себестоимость 1 м³, сомони' },
    ],
  },
  {
    title: 'Затраты',
    fields: [
      { key: 'implementationCost', label: 'Внедрение, разово, сомони' },
      { key: 'operatingCostPerMonth', label: 'Эксплуатация в месяц, сомони' },
    ],
  },
];

const BENEFITS = [
  {
    title: 'Жителю',
    text: 'Узнаёт об отключении заранее и по своему адресу, а не из слухов. Видит ожидаемое время возобновления и может задать вопрос.',
  },
  {
    title: 'Диспетчеру',
    text: 'Список затронутых семей строится сам. Очередь показывает, с кем связаться повторно и почему — вместо ручных списков и обзвона вслепую.',
  },
  {
    title: 'Руководству водоканала и хукумату',
    text: 'Измеримый охват по актуальной версии графика, аварийность и обращения по районам — основа для решений о ремонте сети.',
  },
  {
    title: 'Донорам и проектам модернизации',
    text: 'Отчётность по информированию жителей и карта жалоб на утечки — данные, которые сегодня никто не собирает.',
  },
];

const STAGES = [
  {
    title: '1. Пилот — 3 месяца, один район',
    text: 'Бесплатно для водоканала, за счёт гранта или проекта модернизации. Цель — измерить охват, время публикации изменений и число звонков до и после.',
  },
  {
    title: '2. Город — договор с водоканалом',
    text: 'Разовое внедрение и ежемесячная эксплуатация: сервер, каналы связи, поддержка. Решение принимается по цифрам пилота, а не по обещаниям.',
  },
  {
    title: '3. Другие города Таджикистана',
    text: 'Тот же продукт по подписке с оплатой за число домохозяйств. Справочник адресов уже построен как город → район → махалля → улица.',
  },
];

const DECISION_ROWS = [
  ['ГУП «Душанбеводоканал»', 'меньше звонков и жалоб, контроль диспетчерской', 'панель охвата и очередь повторных контактов'],
  ['Хукумат города', 'жители предупреждены, нет скандалов в СМИ', 'обзор по районам'],
  ['Доноры (ADB, Всемирный банк)', 'измеримый результат проектов модернизации', 'отчёты CSV и KPI пилота'],
];

const KPIS = [
  'Охват: ≥ 90 % домохозяйств подтвердили актуальную версию до начала отключения',
  'Публикация изменения графика: ≤ 5 минут',
  'Домохозяйства с неизвестным каналом: ≤ 5 % через 3 месяца',
  'Вопросы жителей с ответом: ≥ 95 % за 24 часа',
  'Звонки «когда дадут воду?»: −30 % к базовому уровню',
];

const fmt = (n: number): string => n.toLocaleString('ru-RU');

const initialValues = (): Record<keyof RoiInput, string> =>
  Object.fromEntries(
    Object.entries(DEFAULT_ROI).map(([k, v]) => [k, String(v)]),
  ) as Record<keyof RoiInput, string>;

export const BusinessPage: React.FC = () => {
  const [values, setValues] = useState<Record<keyof RoiInput, string>>(initialValues);

  const input = Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, Number(v)]),
  ) as RoiInput;
  const r = calcRoi(input);

  return (
    <div className="space-y-8">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
        <TrendingUp className="h-6 w-6 shrink-0 text-sky-700" />
        <span>Экономика и внедрение</span>
      </h1>

      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
        Все цифры на этой странице — допущения команды для расчёта, а не данные ГУП «Душанбеводоканал». Они не
        согласованы с водоканалом и должны быть заменены фактическими перед пилотом. Измените любое поле — расчёт
        пересчитается.
      </div>

      <section className="space-y-3">
        <h2 className={h2Cls}>Кому и что это даёт</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {BENEFITS.map((b) => (
            <div key={b.title} className={cardCls}>
              <div className="font-bold text-slate-900">{b.title}</div>
              <p className="mt-1 text-sm text-slate-700">{b.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className={h2Cls}>Расчёт окупаемости</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {GROUPS.map((g) => (
            <fieldset key={g.title} className={`${cardCls} space-y-3`}>
              <legend className="px-1 font-bold text-slate-900">{g.title}</legend>
              {g.fields.map((f) => (
                <div key={f.key}>
                  <label htmlFor={`roi-${f.key}`} className="text-sm font-semibold text-slate-700">
                    {f.label}
                  </label>
                  <input
                    id={`roi-${f.key}`}
                    type="number"
                    min={0}
                    step="any"
                    value={values[f.key]}
                    onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              ))}
            </fieldset>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setValues(initialValues())}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Сбросить допущения
        </button>

        <div className="grid gap-4 md:grid-cols-2">
          <div className={cardCls}>
            <div className="text-sm font-semibold text-slate-600">Польза в месяц</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">{fmt(r.monthlyBenefit)} сомони</div>
            <ul className="mt-2 space-y-1 text-sm text-slate-700">
              <li>Звонки: {fmt(r.callsSaving)} сомони</li>
              <li>Время диспетчера: {fmt(r.timeSaving)} сомони</li>
              <li>Потери воды: {fmt(r.waterSaving)} сомони</li>
            </ul>
          </div>
          <div className={cardCls}>
            <div className="text-sm font-semibold text-slate-600">Чистый эффект в месяц</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">{fmt(r.monthlyNet)} сомони</div>
          </div>
          <div className={cardCls}>
            <div className="text-sm font-semibold text-slate-600">Окупаемость</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {r.paybackMonths === null ? 'Не окупается при этих допущениях' : `${fmt(r.paybackMonths)} мес.`}
            </div>
          </div>
          <div className={cardCls}>
            <div className="text-sm font-semibold text-slate-600">Чистый эффект за первый год</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">{fmt(r.yearOneNet)} сомони</div>
          </div>
          <div className={cardCls}>
            <div className="text-sm font-semibold text-slate-600">Затраты на одно домохозяйство в год</div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {r.costPerHouseholdPerYear === null ? '—' : `${fmt(r.costPerHouseholdPerYear)} сомони`}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
          {r.paybackMonthsWithoutWater !== null
            ? `Без эффекта от сокращения потерь воды: ${fmt(r.paybackMonthsWithoutWater)} мес.`
            : `Без эффекта от сокращения потерь воды проект не окупается: экономия на звонках и времени диспетчера (${fmt(
                r.callsSaving + r.timeSaving,
              )} сомони в месяц) меньше затрат на эксплуатацию. Сокращение потерь — главное и самое неопределённое допущение расчёта.`}
        </div>

        <div className={cardCls}>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={r.cumulative} margin={{ top: 8, right: 16, bottom: 4, left: 8 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis tickFormatter={(v: number) => fmt(v)} width={80} />
                <Tooltip formatter={(v) => fmt(Number(v))} labelFormatter={(m) => `Месяц ${String(m)}`} />
                <ReferenceLine y={0} stroke="#64748b" />
                <Line type="monotone" dataKey="value" stroke="#0369a1" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-slate-500">Накопленный эффект за 24 месяца, сомони</p>
        </div>

        <p className="text-xs text-slate-500">
          Потери воды (NRW) более 64 % — оценка ADB, проект 58344-001. Целевое сокращение звонков −30 % — KPI
          пилота, предложение команды.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className={h2Cls}>Как продаём</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {STAGES.map((s) => (
            <div key={s.title} className={cardCls}>
              <div className="font-bold text-slate-900">{s.title}</div>
              <p className="mt-1 text-sm text-slate-700">{s.text}</p>
            </div>
          ))}
        </div>
        <h3 className="font-bold text-slate-900">Кто принимает решение</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="py-2 pr-3">Кто</th>
                <th className="py-2 pr-3">Что для него важно</th>
                <th className="py-2">Что показываем</th>
              </tr>
            </thead>
            <tbody>
              {DECISION_ROWS.map((row) => (
                <tr key={row[0]} className="border-b border-slate-100 align-top text-slate-700">
                  <td className="py-2 pr-3 font-semibold text-slate-900">{row[0]}</td>
                  <td className="py-2 pr-3">{row[1]}</td>
                  <td className="py-2">{row[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className={h2Cls}>KPI пилота</h2>
        <ul className={`${cardCls} list-disc space-y-1 pl-9 text-sm text-slate-700`}>
          {KPIS.map((k) => (
            <li key={k}>{k}</li>
          ))}
        </ul>
        <p className="text-xs text-slate-500">Целевые значения — предложение команды, согласуются с водоканалом.</p>
      </section>
    </div>
  );
};
