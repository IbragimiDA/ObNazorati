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
import { useI18n } from '../../i18n';

const inputCls =
  'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none';
const cardCls = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-xs';
const h2Cls = 'text-xl font-extrabold text-slate-900';

type Field = { key: keyof RoiInput; label: string };

const fmt = (n: number): string => n.toLocaleString('ru-RU');

const initialValues = (): Record<keyof RoiInput, string> =>
  Object.fromEntries(
    Object.entries(DEFAULT_ROI).map(([k, v]) => [k, String(v)]),
  ) as Record<keyof RoiInput, string>;

export const BusinessPage: React.FC = () => {
  const { lang } = useI18n();
  const isTj = lang === 'tj';
  const [values, setValues] = useState<Record<keyof RoiInput, string>>(initialValues);

  const GROUPS: { title: string; fields: Field[] }[] = isTj
    ? [
        {
          title: 'Миқёс ва зангҳо',
          fields: [
            { key: 'households', label: 'Хонаводаҳо дар фарогирӣ' },
            { key: 'outagesPerMonth', label: 'Қатъи об дар як моҳ' },
            { key: 'callsPerOutage', label: 'Зангҳо ба диспетчерӣ барои як қатъшавӣ' },
            { key: 'callReductionPct', label: 'Камшавии зангҳо, %' },
            { key: 'costPerCall', label: 'Арзиши коркарди як занг, сомонӣ' },
          ],
        },
        {
          title: 'Вақти диспетчер ва талафоти об',
          fields: [
            { key: 'hoursSavedPerOutage', label: 'Сарфаи вақти диспетчер ба як қатъшавӣ, соат' },
            { key: 'hourCost', label: 'Арзиши як соати кор, сомонӣ' },
            { key: 'waterSuppliedM3PerMonth', label: 'Таъмини об ба шабака, м³ дар моҳ' },
            {
              key: 'lossReductionPct',
              label: 'Коҳиши талафот аз ҳисоби паёмҳои зуди шоридан, % аз таъмин',
            },
            { key: 'costPerM3', label: 'Арзиши аслии 1 м³, сомонӣ' },
          ],
        },
        {
          title: 'Хароҷот',
          fields: [
            { key: 'implementationCost', label: 'Татбиқ, якдафъаина, сомонӣ' },
            { key: 'operatingCostPerMonth', label: 'Истифодабарӣ дар як моҳ, сомонӣ' },
          ],
        },
      ]
    : [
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

  const BENEFITS = isTj
    ? [
        {
          title: 'Ба сокин',
          text: 'Аз қатъи об пешакӣ ва аз рӯи суроғаи худ хабардор мешавад, на аз овозаҳо. Вақти тахминии барқароршавиро мебинад ва савол дода метавонад.',
        },
        {
          title: 'Ба диспетчер',
          text: 'Рӯйхати оилаҳои дахлдор худкор сохта мешавад. Навбат нишон медиҳад, ки бо кӣ ва чаро такрор тамос гирифтан лозим аст — ба ҷои рӯйхатҳои дастӣ.',
        },
        {
          title: 'Ба роҳбарияти водоканал ва ҳукумат',
          text: 'Фарогирии ченшаванда аз рӯи нусхаи ҷории ҷадвал, садаманокӣ ва муроҷиатҳо аз рӯи ноҳияҳо — асос барои қарор оид ба таъмири шабака.',
        },
        {
          title: 'Ба донорҳо ва лоиҳаҳои навсозӣ',
          text: 'Ҳисоботдиҳӣ оид ба огоҳсозии сокинон ва харитаи шикоятҳо дар бораи шоридани об — маълумоте, ки имрӯз касе ҷамъ намекунад.',
        },
      ]
    : [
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

  const STAGES = isTj
    ? [
        {
          title: '1. Пилот — 3 моҳ, як ноҳия',
          text: 'Барои водоканал ройгон, аз ҳисоби грант ё лоиҳаи навсозӣ. Ҳадаф — чен кардани фарогирӣ, вақти нашри тағйирот ва шумораи зангҳо пеш ва баъд.',
        },
        {
          title: '2. Шаҳр — шартнома бо водоканал',
          text: 'Татбиқи якдафъаина ва истифодабарии моҳона: сервер, роҳҳои алоқа, дастгирӣ. Қарор аз рӯи рақамҳои пилот қабул мешавад, на ваъдаҳо.',
        },
        {
          title: '3. Дигар шаҳрҳои Тоҷикистон',
          text: 'Ҳамон маҳсулот бо обуна аз рӯи шумораи хонаводаҳо. Маълумотномаи суроғаҳо аллакай чун шаҳр → ноҳия → маҳалла → кӯча сохта шудааст.',
        },
      ]
    : [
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

  const DECISION_ROWS = isTj
    ? [
        [
          'КВД «Душанбеводоканал»',
          'кам шудани зангҳо ва шикоятҳо, назорати диспетчерӣ',
          'лавҳаи фарогирӣ ва навбати тамосҳои такрорӣ',
        ],
        [
          'Ҳукумати шаҳр',
          'сокинон пешакӣ огоҳанд, баҳсҳо дар ВАО нест',
          'шарҳ аз рӯи ноҳияҳо',
        ],
        [
          'Донорҳо (ADB, Бонки Ҷаҳонӣ)',
          'натиҷаи ченшавандаи лоиҳаҳои навсозӣ',
          'ҳисоботҳои CSV ва KPI-и пилот',
        ],
      ]
    : [
        ['ГУП «Душанбеводоканал»', 'меньше звонков и жалоб, контроль диспетчерской', 'панель охвата и очередь повторных контактов'],
        ['Хукумат города', 'жители предупреждены, нет скандалов в СМИ', 'обзор по районам'],
        ['Доноры (ADB, Всемирный банк)', 'измеримый результат проектов модернизации', 'отчёты CSV и KPI пилота'],
      ];

  const KPIS = isTj
    ? [
        'Фарогирӣ: ≥ 90 % хонаводаҳо нусхаи ҷории ҷадвалро пеш аз қатъи об тасдиқ карданд',
        'Нашри тағйири ҷадвал: ≤ 5 дақиқа',
        'Хонаводаҳои бо роҳи номаълуми тамос: ≤ 5 % пас аз 3 моҳ',
        'Саволҳои сокинон бо ҷавоб: ≥ 95 % дар 24 соат',
        'Зангҳои «об кай меояд?»: −30 % нисбат ба сатҳи аввала',
      ]
    : [
        'Охват: ≥ 90 % домохозяйств подтвердили актуальную версию до начала отключения',
        'Публикация изменения графика: ≤ 5 минут',
        'Домохозяйства с неизвестным каналом: ≤ 5 % через 3 месяца',
        'Вопросы жителей с ответом: ≥ 95 % за 24 часа',
        'Звонки «когда дадут воду?»: −30 % к базовому уровню',
      ];

  const input = Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, Number(v)]),
  ) as RoiInput;
  const r = calcRoi(input);
  const somoniLabel = isTj ? 'сомонӣ' : 'сомони';

  return (
    <div className="space-y-8">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
        <TrendingUp className="h-6 w-6 shrink-0 text-sky-700" />
        <span>{isTj ? 'Иқтисод ва татбиқ' : 'Экономика и внедрение'}</span>
      </h1>

      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
        {isTj
          ? 'Ҳамаи рақамҳо дар ин саҳифа — фарзияҳои даста барои ҳисоб мебошанд, на маълумоти КВД «Душанбеводоканал». Онҳо бо водоканал мувофиқа нашудаанд ва пеш аз пилот бояд бо маълумоти воқеӣ иваз карда шаванд. Ҳар майдонро иваз кунед — ҳисоб аз нав иҷро мешавад.'
          : 'Все цифры на этой странице — допущения команды для расчёта, а не данные ГУП «Душанбеводоканал». Они не согласованы с водоканалом и должны быть заменены фактическими перед пилотом. Измените любое поле — расчёт пересчитается.'}
      </div>

      <section className="space-y-3">
        <h2 className={h2Cls}>{isTj ? 'Ба кӣ ва чӣ медиҳад' : 'Кому и что это даёт'}</h2>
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
        <h2 className={h2Cls}>{isTj ? 'Ҳисоби бозпардохт (ROI)' : 'Расчёт окупаемости'}</h2>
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
          {isTj ? 'Бозсозии фарзияҳо' : 'Сбросить допущения'}
        </button>

        <div className="grid gap-4 md:grid-cols-2">
          <div className={cardCls}>
            <div className="text-sm font-semibold text-slate-600">
              {isTj ? 'Фоида дар як моҳ' : 'Польза в месяц'}
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {fmt(r.monthlyBenefit)} {somoniLabel}
            </div>
            <ul className="mt-2 space-y-1 text-sm text-slate-700">
              <li>
                {isTj ? 'Зангҳо' : 'Звонки'}: {fmt(r.callsSaving)} {somoniLabel}
              </li>
              <li>
                {isTj ? 'Вақти диспетчер' : 'Время диспетчера'}: {fmt(r.timeSaving)} {somoniLabel}
              </li>
              <li>
                {isTj ? 'Талафоти об' : 'Потери воды'}: {fmt(r.waterSaving)} {somoniLabel}
              </li>
            </ul>
          </div>
          <div className={cardCls}>
            <div className="text-sm font-semibold text-slate-600">
              {isTj ? 'Самараи холис дар як моҳ' : 'Чистый эффект в месяц'}
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {fmt(r.monthlyNet)} {somoniLabel}
            </div>
          </div>
          <div className={cardCls}>
            <div className="text-sm font-semibold text-slate-600">
              {isTj ? 'Муҳлати бозпардохт' : 'Окупаемость'}
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {r.paybackMonths === null
                ? isTj
                  ? 'Бо ин фарзияҳо барнамегардад'
                  : 'Не окупается при этих допущениях'
                : `${fmt(r.paybackMonths)} ${isTj ? 'моҳ' : 'мес.'}`}
            </div>
          </div>
          <div className={cardCls}>
            <div className="text-sm font-semibold text-slate-600">
              {isTj ? 'Самараи холис дар соли аввал' : 'Чистый эффект за первый год'}
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {fmt(r.yearOneNet)} {somoniLabel}
            </div>
          </div>
          <div className={cardCls}>
            <div className="text-sm font-semibold text-slate-600">
              {isTj ? 'Хароҷот ба як хонавода дар сол' : 'Затраты на одно домохозяйство в год'}
            </div>
            <div className="mt-1 text-2xl font-extrabold text-slate-900">
              {r.costPerHouseholdPerYear === null
                ? '—'
                : `${fmt(r.costPerHouseholdPerYear)} ${somoniLabel}`}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
          {r.paybackMonthsWithoutWater !== null
            ? isTj
              ? `Бе самараи коҳиши талафоти об: ${fmt(r.paybackMonthsWithoutWater)} моҳ.`
              : `Без эффекта от сокращения потерь воды: ${fmt(r.paybackMonthsWithoutWater)} мес.`
            : isTj
              ? `Бе самараи коҳиши талафоти об лоиҳа худро намепӯшонад: сарфа аз зангҳо ва вақти диспетчер (${fmt(
                  r.callsSaving + r.timeSaving,
                )} сомонӣ дар моҳ) аз хароҷоти истифодабарӣ камтар аст. Коҳиши талафот — фарзияи асосӣ ва номуайянтарин дар ҳисоб аст.`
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
                <Tooltip
                  formatter={(v) => fmt(Number(v))}
                  labelFormatter={(m) => `${isTj ? 'Моҳи' : 'Месяц'} ${String(m)}`}
                />
                <ReferenceLine y={0} stroke="#64748b" />
                <Line type="monotone" dataKey="value" stroke="#0369a1" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {isTj
              ? 'Самараи ҷамъшуда дар 24 моҳ, сомонӣ'
              : 'Накопленный эффект за 24 месяца, сомони'}
          </p>
        </div>

        <p className="text-xs text-slate-500">
          {isTj
            ? 'Талафоти об (NRW) беш аз 64 % — арзёбии ADB, лоиҳаи 58344-001. Ҳадафи коҳиши зангҳо −30 % — KPI-и пилот, пешниҳоди даста.'
            : 'Потери воды (NRW) более 64 % — оценка ADB, проект 58344-001. Целевое сокращение звонков −30 % — KPI пилота, предложение команды.'}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className={h2Cls}>{isTj ? 'Чӣ тавр татбиқ мекунем' : 'Как продаём'}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {STAGES.map((s) => (
            <div key={s.title} className={cardCls}>
              <div className="font-bold text-slate-900">{s.title}</div>
              <p className="mt-1 text-sm text-slate-700">{s.text}</p>
            </div>
          ))}
        </div>
        <h3 className="font-bold text-slate-900">
          {isTj ? 'Кӣ қарор қабул мекунад' : 'Кто принимает решение'}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="py-2 pr-3">{isTj ? 'Кӣ' : 'Кто'}</th>
                <th className="py-2 pr-3">{isTj ? 'Барои ӯ чӣ муҳим аст' : 'Что для него важно'}</th>
                <th className="py-2">{isTj ? 'Чӣ нишон медиҳем' : 'Что показываем'}</th>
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
        <h2 className={h2Cls}>{isTj ? 'KPI-и пилот' : 'KPI пилота'}</h2>
        <ul className={`${cardCls} list-disc space-y-1 pl-9 text-sm text-slate-700`}>
          {KPIS.map((k) => (
            <li key={k}>{k}</li>
          ))}
        </ul>
        <p className="text-xs text-slate-500">
          {isTj
            ? 'Нишондиҳандаҳои мақсаднок — пешниҳоди даста, бо водоканал мувофиқа карда мешаванд.'
            : 'Целевые значения — предложение команды, согласуются с водоканалом.'}
        </p>
      </section>
    </div>
  );
};
