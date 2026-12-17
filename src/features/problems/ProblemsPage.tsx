import React from 'react';
import { ExternalLink, Info, Zap, Droplets } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { useI18n } from '../../i18n';

export const ProblemsPage: React.FC = () => {
  const { lang } = useI18n();
  const isTj = lang === 'tj';

  const adbData = isTj
    ? [
        { name: 'Варзоб (ҳиссаи аҳолӣ)', value: 30 },
        { name: 'Кофарниҳон (ҳиссаи таъмин)', value: 32 },
        { name: 'Оби баҳисобнагирифта (>64%)', value: 64 },
      ]
    : [
        { name: 'Варзоб (доля населения)', value: 30 },
        { name: 'Кафирниган (доля подачи)', value: 32 },
        { name: 'Неучтённая вода (>64%)', value: 64 },
      ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          {isTj
            ? 'Мушкилоти обтаъминкунии шаҳри Душанбе (танҳо далелҳои санҷидашуда)'
            : 'Проблемы водоснабжения города Душанбе (только проверенные факты)'}
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          {isTj
            ? 'Ҳамаи рақамҳои зерин танҳо аз манбаъҳои кушодаи нишондодашуда гирифта шудаанд; прототип арзёбиҳои дигарро бофта намебарорад.'
            : 'Все приведённые ниже цифры взяты строго из указанных открытых источников; других оценок прототип не придумывает.'}
        </p>
      </div>

      {/* Verified Fact Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-sky-800 font-bold">
            <Droplets className="h-5 w-5" />
            <span>
              {isTj
                ? 'Манбаъҳои об, талафот ва фарсудашавии таҷҳизот'
                : 'Источники воды, потери и износ оборудования'}
            </span>
          </div>
          {isTj ? (
            <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
              <li>
                Ҳиссаи оби баҳисобнагирифта <strong>беш аз 64%</strong> арзёбӣ мешавад.
              </li>
              <li>
                Обгирии худҷори дарёи Варзоб <strong>тақрибан 30% аҳолиро</strong> таъмин мекунад.
              </li>
              <li>
                Чоҳҳои Кофарниҳон <strong>тақрибан 32% таъминотро</strong> ташкил медиҳанд ва{' '}
                <strong>48 аз 65 чоҳ</strong> ба иваз кардани таҷҳизот ниёз доранд.
              </li>
            </ul>
          ) : (
            <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
              <li>
                Доля неучтённой воды оценивается в <strong>более 64%</strong>.
              </li>
              <li>
                Самотёчный водозабор на реке Варзоб обеспечивает <strong>около 30% населения</strong>.
              </li>
              <li>
                Кафирниганские скважины обеспечивают <strong>около 32% подачи</strong>, при этом{' '}
                <strong>48 из 65 скважин</strong> требуют замены оборудования.
              </li>
            </ul>
          )}
          <div className="pt-2 border-t border-slate-100">
            <a
              href="https://www.adb.org/projects/58344-001/main"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:underline break-all"
            >
              <span>
                {isTj ? 'Манбаъ' : 'Источник'}: https://www.adb.org/projects/58344-001/main
              </span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 text-amber-800 font-bold">
            <Zap className="h-5 w-5" />
            <span>{isTj ? 'Вобастагӣ аз таъмини барқ' : 'Зависимость от электроснабжения'}</span>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">
            {isTj
              ? 'Қатъи нерӯи барқ кори иншооти обтаъминкуниро бозмедорад. Аз ин рӯ дар ObNazorat барқароршавии барқ, ба кор андохтани насос ва пайдоиши воқеии об ҳамчун ҳолатҳои алоҳида (дар модули садамаҳо) сабт мешаванд.'
              : 'Отключения электроэнергии приостанавливают работу объектов водоснабжения. Поэтому в ObNazorat восстановление электричества, запуск насоса и фактическое появление воды фиксируются как отдельные состояния (в модуле аварий).'}
          </p>
          <div className="pt-2 border-t border-slate-100">
            <a
              href="https://okd.tj/ru/faq/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:underline break-all"
            >
              <span>{isTj ? 'Манбаъ' : 'Источник'}: https://okd.tj/ru/faq/</span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>
          </div>
        </div>
      </div>

      {/* Chart strictly matching ADB figures */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          {isTj
            ? 'Нишондиҳандаҳои асосӣ аз лоиҳаи БОР 58344-001 (%)'
            : 'Ключевые показатели из проекта АБР 58344-001 (%)'}
        </h2>
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={adbData} layout="vertical" margin={{ left: 20, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" domain={[0, 80]} unit="%" tick={{ fontSize: 12 }} />
              <YAxis type="category" dataKey="name" width={205} tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(val: number) => [`${val}%`, isTj ? 'Нишондиҳанда' : 'Показатель']}
              />
              <Bar dataKey="value" fill="#0284c7" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Honest Boundary */}
      <div className="rounded-2xl border border-slate-200 bg-slate-100 p-4 flex items-start gap-3 text-xs text-slate-700">
        <Info className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
        <span>
          {isTj
            ? 'Ҳудуди ростқавлонаи лоиҳа: веб-барнома худаш қубурҳоро таъмир намекунад ва талафоти обро кам намекунад. Он зарари иттилоотиро ҳангоми қатъи об коҳиш медиҳад ва барои қарорҳои муҳандисӣ ва идоракунӣ маълумоти сохторӣ медиҳад.'
            : 'Честная граница проекта: само по себе веб-приложение не ремонтирует трубы и не снижает потери воды. Оно уменьшает информационный ущерб при отключениях и даёт структурированные данные для инженерных и управленческих решений.'}
        </span>
      </div>
    </div>
  );
};
