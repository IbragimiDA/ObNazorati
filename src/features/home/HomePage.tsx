import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  CheckCheck,
  GitBranch,
  PhoneForwarded,
  Play,
  ShieldCheck,
} from 'lucide-react';
import { Logo } from '../../ui/Logo';
import { useI18n } from '../../i18n';

export const HomePage: React.FC = () => {
  const { lang } = useI18n();

  const steps = [
    {
      num: '01',
      icon: BellRing,
      title: lang === 'tj' ? 'Сохтани ҷадвал ва хабар' : 'Черновик и автосписок',
      desc:
        lang === 'tj'
          ? 'Диспетчер кӯчаҳо ва вақтро интихоб мекунад; система рӯйхати хонаводаҳоро бе такрор месозад.'
          : 'Диспетчер выбирает улицы и время работ; система автоматически собирает семьи без дублей.',
    },
    {
      num: '02',
      icon: GitBranch,
      title: lang === 'tj' ? 'Нусхаҳои тағйирнаёбанда (V1, V2...)' : 'Неизменяемые версии V1, V2...',
      desc:
        lang === 'tj'
          ? 'Ҳангоми иваз шудани вақт тасдиқҳои пешина «Кӯҳна шуд» мешаванд ва ба фарогирӣ намедароянд.'
          : 'При переносе времени старые ответы помечаются «Устарело» и не создают ложного охвата.',
    },
    {
      num: '03',
      icon: CheckCheck,
      title: lang === 'tj' ? 'Ирсол ≠ Гирифтан' : 'Отправлено ≠ Получено',
      desc:
        lang === 'tj'
          ? 'Ҳар кӯшиши тамос, тасдиқи сокин ва савол дар алоҳидагӣ нигоҳ дошта мешавад.'
          : 'Попытка связи, подтверждение текущей версии и вопрос жителя хранятся раздельно.',
    },
    {
      num: '04',
      icon: PhoneForwarded,
      title: lang === 'tj' ? 'Навбати тамосҳои такрорӣ' : 'Очередь повторных контактов',
      desc:
        lang === 'tj'
          ? 'Занг ва варақаи чопии маҳалла барои онҳое, ки смартфон надоранд, баробар кор мекунанд.'
          : 'Приоритетная очередь подсказывает, кому позвонить или передать лист махалли.',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="rounded-3xl border border-sky-200 bg-gradient-to-br from-sky-50 via-white to-teal-50 p-6 sm:p-10 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <Logo size={46} />
          <div>
            <span className="inline-block rounded-full bg-teal-100 px-3 py-0.5 text-xs font-bold text-teal-900">
              Хакатон WSIP-1 • Душанбе • Кейс 5
            </span>
          </div>
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
          ObNazorat — {lang === 'tj' ? '«Ҳар хонавода хабардор»' : '«Каждый дом в курсе»'}
        </h1>
        <p className="mt-2 text-base font-semibold text-teal-800">
          {lang === 'tj'
            ? 'Об = об • Назорат = мушоҳидаи огоҳсозӣ ва робитаи дуҷониба'
            : 'Об = вода • Назорат = контроль информирования и обратной связи'}
        </p>

        <p className="mt-4 max-w-3xl text-sm sm:text-base text-slate-700 leading-relaxed">
          {lang === 'tj'
            ? 'Платформаи назорати огоҳсозии хонаводаҳо дар шаҳри Душанбе: диспетчер пешакӣ сокинонро аз қатъи об огоҳ мекунад, мебинад, ки маҳз ҷадвали амалкунандаро кӣ тасдиқ кардааст ва бо кӣ бояд такроран тамос гирад.'
            : 'Платформа своевременного оповещения домохозяйств города Душанбе: диспетчер заранее сообщает о работах, видит, кто подтвердил именно актуальную версию графика, и получает готовую очередь повторных контактов через мессенджеры, звонок и махаллю.'}
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/dispatcher/demo"
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-700 to-teal-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:opacity-95"
          >
            <Play className="h-4 w-4" />
            <span>{lang === 'tj' ? 'Кушодани намоиш' : 'Открыть демо'}</span>
          </Link>
          <Link
            to="/dispatcher/dashboard"
            className="inline-flex items-center gap-2 rounded-2xl border border-sky-300 bg-white px-5 py-3 text-sm font-semibold text-sky-900 hover:bg-sky-50"
          >
            <span>{lang === 'tj' ? 'Ҷойи кории диспетчер' : 'Рабочее место диспетчера'}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/resident"
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <span>{lang === 'tj' ? 'Кабинети сокин' : 'Экран жителя'}</span>
          </Link>
          <Link
            to="/governance"
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <span>{lang === 'tj' ? 'Шарҳи роҳбарият' : 'Обзор для руководства'}</span>
          </Link>
        </div>
      </section>

      {/* Problem Highlight */}
      <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-6 w-6 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              {lang === 'tj' ? 'Принсипи асосии ObNazorat' : 'Главный принцип ObNazorat'}
            </h2>
            <p className="text-sm text-slate-800 mt-1">
              {lang === 'tj' ? (
                <>
                  Дар паёмрасонҳои оддӣ <strong>«фиристода шуд»</strong>-ро ҳамчун{' '}
                  <strong>«гирифта шуд»</strong> мешуморанд ва пас аз тағйири вақт тасдиқи кӯҳна
                  ҳамчун розигӣ ба ҷадвали нав ба назар мерасад. ObNazorat ҳар як ҷавобро ба
                  нусхаи мушаххаси ҷадвал мепайвандад:{' '}
                  <strong>«ҷадвали кӯҳнаро гирифт» ≠ «ҷадвали навро медонад»</strong>.
                </>
              ) : (
                <>
                  В обычном чате или рассылке <strong>«отправлено»</strong> принимают за{' '}
                  <strong>«получено»</strong>, а после переноса времени старое «ок» выглядит как
                  согласие с новым графиком. ObNazorat привязывает каждый ответ к версии и ревизии
                  графика: <strong>«получил старый график» ≠ «знает новый»</strong>.
                </>
              )}
            </p>
          </div>
        </div>
      </section>

      {/* How it works: 4 steps */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-slate-900">
          {lang === 'tj' ? 'Чӣ тавр кор мекунад (4 қадам)' : 'Как это работает (4 шага)'}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {steps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.num}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex gap-4"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 border border-sky-100">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-teal-700">
                    {lang === 'tj' ? `ҚАДАМИ ${s.num}` : `ШАГ ${s.num}`}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5">{s.title}</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{s.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
