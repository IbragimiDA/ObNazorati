import React from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  HelpCircle,
  PhoneForwarded,
  Users,
} from 'lucide-react';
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
import { computeAffectedHouseholds, getChannelStatus } from '../../domain/recipients';
import { StatusBadge } from '../../ui/StatusBadge';
import { useI18n } from '../../i18n';

export const DashboardPage: React.FC = () => {
  const { db, lang, selectedOutage, setSelectedOutageId, currentVersion } = useApp();
  const { t } = useI18n();

  const affected = currentVersion
    ? db.recipients.filter((r) => r.versionId === currentVersion.id && !r.isRemoved)
    : computeAffectedHouseholds(db.households, selectedOutage.draft.streetIds).map((h) => ({
        id: h.id,
        versionId: 'draft',
        householdId: h.id,
        isNew: true,
        isRemoved: false,
      }));

  const coverage = currentVersion
    ? computeCoverage(currentVersion, db.recipients, db.acknowledgements)
    : {
        activeCount: affected.length,
        confirmedCount: 0,
        percent: affected.length === 0 ? null : 0,
        formattedPercent: affected.length === 0 ? t.common.noRecipients : '0%',
      };

  const queue = currentVersion
    ? buildFollowUpQueue({
        version: currentVersion,
        recipients: db.recipients,
        households: db.households,
        attempts: db.deliveryAttempts,
        acknowledgements: db.acknowledgements,
        questions: db.questions,
        allVersions: db.versions,
        nowIso: db.lastUpdatedAt,
        urgentThresholdHours: db.urgentThresholdHours,
      })
    : [];

  const attemptsCount = currentVersion
    ? db.deliveryAttempts.filter(
        (a) => a.versionId === currentVersion.id && a.result !== 'not_sent',
      ).length
    : 0;

  const newRecipientsCount = currentVersion
    ? db.recipients.filter(
        (r) => r.versionId === currentVersion.id && !r.isRemoved && r.isNew,
      ).length
    : affected.length;

  const noChannelCount = affected.filter((r) => {
    const h = db.households.find((x) => x.id === r.householdId);
    return h ? getChannelStatus(h) !== 'verified' : false;
  }).length;

  const openQuestionsCount = db.questions.filter(
    (q) => q.outageId === selectedOutage.id && q.status !== 'closed',
  ).length;

  // Chart data across published versions of this outage
  const outageVersions = db.versions
    .filter((v) => v.outageId === selectedOutage.id)
    .sort((a, b) => a.versionNo - b.versionNo);

  const chartData = outageVersions.map((v) => {
    const cov = computeCoverage(v, db.recipients, db.acknowledgements);
    return {
      name: `V${v.versionNo}`,
      coverage: cov.percent ?? 0,
      confirmed: cov.confirmedCount,
      total: cov.activeCount,
    };
  });

  const streetNames = selectedOutage.draft.streetIds
    .map((id) => {
      const s = db.streets.find((st) => st.id === id);
      return s ? (lang === 'tj' ? s.nameTj : s.nameRu) : id;
    })
    .join(', ');

  const isTj = lang === 'tj';

  return (
    <div className="space-y-6">
      {/* Header + Outage Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {isTj
              ? `Лавҳаи диспетчер ${currentVersion ? `— нусхаи V${currentVersion.versionNo}` : '— лоиҳа'}`
              : `Панель диспетчера ${currentVersion ? `— версия V${currentVersion.versionNo}` : '— черновик'}`}
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {selectedOutage.title}: {selectedOutage.draft.date}, {selectedOutage.draft.startTime}–
            {selectedOutage.draft.restoreTime} • {isTj ? 'кӯч.' : 'ул.'}{' '}
            {streetNames || (isTj ? 'интихоб нашудааст' : 'не выбраны')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedOutage.id}
            onChange={(e) => setSelectedOutageId(e.target.value)}
            aria-label={isTj ? 'Интихоби қатъи об' : 'Выбор отключения'}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800"
          >
            {db.outages.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title} ({o.currentVersionId ? (isTj ? 'нашр.' : 'опубл.') : isTj ? 'лоиҳа' : 'черновик'})
              </option>
            ))}
          </select>

          <Link
            to="/dispatcher/followups"
            className="inline-flex items-center gap-2 rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800"
          >
            <PhoneForwarded className="h-4 w-4" />
            <span>{isTj ? 'Ба навбат гузаштан' : 'Перейти в очередь'}</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* 8 KPI Cards (FR-17) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-sky-100 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{isTj ? 'Хонаводаҳои фарогирифта' : 'Затронуто семей'}</span>
            <Users className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{coverage.activeCount}</div>
          <div className="text-xs text-slate-500 mt-0.5">
            {isTj ? 'қабулкунандагони фаъол' : 'активных получателей'}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>{isTj ? 'Фарогирии нусхаи ҷорӣ' : 'Охват актуальной версии'}</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-700">
            {coverage.confirmedCount} / {coverage.activeCount}
          </div>
          <div className="text-xs font-semibold text-emerald-700 mt-0.5">
            {coverage.formattedPercent}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Очередь повтора</span>
            <PhoneForwarded className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-700">{queue.length}</div>
          <div className="text-xs text-slate-500 mt-0.5">семей требуют действия</div>
        </div>

        <div className="rounded-2xl border border-teal-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Новых получателей</span>
            <Bell className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-teal-700">{newRecipientsCount}</div>
          <div className="text-xs text-slate-500 mt-0.5">добавлены в версии</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Попытки связи</span>
            <Clock className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{attemptsCount}</div>
          <div className="text-xs text-slate-500 mt-0.5">отдельно от подтверждений</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Подтверждения (акт.)</span>
            <CheckCircle2 className="h-4 w-4 text-teal-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">{coverage.confirmedCount}</div>
          <div className="text-xs text-slate-500 mt-0.5">привязаны к текущей ревизии</div>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Без проверенного канала</span>
            <AlertCircle className="h-4 w-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-rose-700">{noChannelCount}</div>
          <div className="text-xs text-slate-500 mt-0.5">нужен обход / проверка</div>
        </div>

        <div className="rounded-2xl border border-indigo-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Открытые вопросы</span>
            <HelpCircle className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-indigo-700">{openQuestionsCount}</div>
          <div className="text-xs text-slate-500 mt-0.5">не закрыты диспетчером</div>
        </div>
      </div>

      {/* Empty / Draft CTA */}
      {!currentVersion && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="font-bold text-sky-950">Отключение ещё не опубликовано (Черновик)</div>
            <p className="text-sm text-sky-800 mt-1">
              Проверьте улицы и время, посмотрите блок «Что изменится» и нажмите «Опубликовать V1»
              — или запустите пошаговую демонстрацию.
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              to="/dispatcher/outages"
              className="rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800"
            >
              Открыть отключение
            </Link>
            <Link
              to="/dispatcher/demo"
              className="rounded-xl border border-sky-300 bg-white px-4 py-2 text-sm font-semibold text-sky-900 hover:bg-sky-100"
            >
              Открыть демо-сценарий
            </Link>
          </div>
        </div>
      )}

      {/* Priority Queue Preview + Coverage Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-slate-900">
              Срочные строки очереди ({queue.length})
            </h2>
            <Link
              to="/dispatcher/followups"
              className="text-xs font-semibold text-sky-700 hover:underline"
            >
              Вся очередь →
            </Link>
          </div>

          {queue.length === 0 ? (
            <div className="rounded-xl bg-slate-50 p-6 text-center text-sm text-slate-600">
              {currentVersion
                ? 'Все затронутые семьи подтвердили актуальную версию и нет открытых вопросов.'
                : 'Опубликуйте версию V1, чтобы сформировалась очередь контактов.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2 pr-3">Семья</th>
                    <th className="py-2 pr-3">Улица</th>
                    <th className="py-2 pr-3">Причина</th>
                    <th className="py-2">Действие</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {queue.slice(0, 6).map((item) => {
                    const st = db.streets.find((s) => s.id === item.household.streetId);
                    return (
                      <tr key={item.household.id}>
                        <td className="py-2.5 pr-3 font-bold text-slate-900">
                          {item.household.code}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-700">
                          {st ? (lang === 'tj' ? st.nameTj : st.nameRu) : item.household.streetId}
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusBadge
                            variant={
                              item.priority <= 2
                                ? 'danger'
                                : item.priority === 3
                                  ? 'warning'
                                  : 'info'
                            }
                          >
                            {item.allReasons[0]}
                          </StatusBadge>
                        </td>
                        <td className="py-2.5 text-xs font-semibold text-sky-800">
                          {item.recommendedAction}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-slate-900 mb-3">Охват по версиям (%)</h2>
          {chartData.length === 0 ? (
            <div className="h-52 flex items-center justify-center rounded-xl bg-slate-50 text-xs text-slate-500 text-center p-4">
              График появится после публикации первой версии V1.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                  <Tooltip
                    formatter={(val: number, _name, props) => [
                      `${val}% (${props.payload.confirmed}/${props.payload.total})`,
                      'Охват',
                    ]}
                  />
                  <Bar dataKey="coverage" fill="#0d9488" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
