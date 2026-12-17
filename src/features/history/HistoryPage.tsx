import React, { useMemo, useState } from 'react';
import { GitCompare, History as HistoryIcon } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { computeCoverage, getConfirmationStatus } from '../../domain/coverage';
import { formatDushanbeDateTime } from '../../domain/validation';
import { StatusBadge } from '../../ui/StatusBadge';

export const HistoryPage: React.FC = () => {
  const { db, lang, selectedOutage, currentVersion } = useApp();
  const isTj = lang === 'tj';
  const [inspectHouseholdId, setInspectHouseholdId] = useState('H-01');

  const outageVersions = useMemo(
    () =>
      db.versions
        .filter((v) => v.outageId === selectedOutage.id)
        .sort((a, b) => a.versionNo - b.versionNo),
    [db.versions, selectedOutage.id],
  );

  // Household explanation (Section 18.3 step 6: "Открыть историю одной семьи и объяснить причину")
  const householdTimeline = useMemo(() => {
    const h = db.households.find((x) => x.id === inspectHouseholdId);
    if (!h) return null;
    const attempts = db.deliveryAttempts
      .filter((a) => a.outageId === selectedOutage.id && a.householdId === h.id)
      .sort((a, b) => b.at.localeCompare(a.at));
    const acks = db.acknowledgements
      .filter((a) => a.outageId === selectedOutage.id && a.householdId === h.id)
      .sort((a, b) => b.at.localeCompare(a.at));
    const conf = currentVersion
      ? getConfirmationStatus(h.id, currentVersion, db.acknowledgements, db.versions)
      : null;

    return { household: h, attempts, acks, conf };
  }, [db, inspectHouseholdId, selectedOutage.id, currentVersion]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          {isTj ? 'Таърихи нусхаҳо, муқоиса ва аудит' : 'История версий, сравнение и аудит'}
        </h1>
        <p className="text-sm text-slate-600">
          {isTj
            ? 'Нусхаҳои тағйирнаёбандаи ҷадвал ва пайгирии пурраи вазъияти ҳар оила.'
            : 'Неизменяемые версии графика и полная трассировка статуса каждой семьи.'}
        </p>
      </div>

      {/* Version Comparison Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <GitCompare className="h-5 w-5 text-sky-700" />
          <span>
            {isTj
              ? `Муқоисаи нусхаҳо (${selectedOutage.title})`
              : `Сравнение версий (${selectedOutage.title})`}
          </span>
        </div>

        {outageVersions.length === 0 ? (
          <p className="text-sm text-slate-500">
            {isTj ? 'Ҳоло нусхаҳои нашршуда нестанд.' : 'Опубликованных версий пока нет.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">{isTj ? 'Нусха' : 'Версия'}</th>
                  <th className="py-2 pr-4">{isTj ? 'Бознигарӣ' : 'Ревизия'}</th>
                  <th className="py-2 pr-4">{isTj ? 'Вақти кор' : 'Окно времени'}</th>
                  <th className="py-2 pr-4">{isTj ? 'Кӯчаҳо' : 'Улицы'}</th>
                  <th className="py-2 pr-4">{isTj ? 'Нав / хориҷшуда' : 'Новых / исключено'}</th>
                  <th className="py-2">{isTj ? 'Фарогирӣ' : 'Охват'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {outageVersions.map((v) => {
                  const cov = computeCoverage(v, db.recipients, db.acknowledgements);
                  const recs = db.recipients.filter((r) => r.versionId === v.id);
                  const newCount = recs.filter((r) => r.isNew && !r.isRemoved).length;
                  const remCount = recs.filter((r) => r.isRemoved).length;
                  const streetsLabel = v.streetIds
                    .map((id) => db.streets.find((s) => s.id === id)?.nameRu ?? id)
                    .join(', ');
                  return (
                    <tr key={v.id}>
                      <td className="py-3 pr-4 font-extrabold text-sky-900">
                        V{v.versionNo}
                        <div className="text-[11px] font-normal text-slate-500">
                          {v.statusKind}
                        </div>
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs">rev.{v.scheduleRev}</td>
                      <td className="py-3 pr-4">
                        {v.date}, {v.startTime}–{v.restoreTime}
                      </td>
                      <td className="py-3 pr-4 text-slate-700">{streetsLabel}</td>
                      <td className="py-3 pr-4 text-xs">
                        +{newCount} новых / -{remCount} искл.
                      </td>
                      <td className="py-3 font-bold text-teal-800">
                        {cov.confirmedCount}/{cov.activeCount} ({cov.formattedPercent})
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inspect single household history */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="font-bold text-slate-900">
            Разбор статуса одной семьи (почему она в текущем статусе)
          </div>
          <select
            value={inspectHouseholdId}
            onChange={(e) => setInspectHouseholdId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium"
          >
            {db.households.map((h) => (
              <option key={h.id} value={h.id}>
                {h.code} ({db.streets.find((s) => s.id === h.streetId)?.nameRu})
              </option>
            ))}
          </select>
        </div>

        {householdTimeline && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <div className="text-xs font-bold uppercase text-slate-500">
                Текущий статус по V{currentVersion?.versionNo ?? '—'}
              </div>
              {householdTimeline.conf ? (
                <div className="flex items-center gap-2">
                  <StatusBadge
                    variant={
                      householdTimeline.conf.status === 'confirmed'
                        ? 'success'
                        : householdTimeline.conf.status === 'stale'
                          ? 'warning'
                          : 'info'
                    }
                  >
                    {householdTimeline.conf.status === 'confirmed'
                      ? `Подтверждено V${currentVersion?.versionNo}`
                      : householdTimeline.conf.status === 'stale'
                        ? `Устарело — подтверждалось только V${householdTimeline.conf.staleVersionNo}`
                        : `Ожидается подтверждение (${householdTimeline.conf.status})`}
                  </StatusBadge>
                </div>
              ) : (
                <p className="text-xs text-slate-500">Нет опубликованной версии.</p>
              )}

              <div className="text-xs font-bold uppercase text-slate-500 pt-2">
                Подтверждения (хронология)
              </div>
              {householdTimeline.acks.length === 0 ? (
                <p className="text-xs text-slate-500">Ответов нет.</p>
              ) : (
                <ul className="space-y-1 text-xs">
                  {householdTimeline.acks.map((a) => (
                    <li key={a.id} className="text-slate-700">
                      • {formatDushanbeDateTime(a.at)}: <strong>{a.answer}</strong> (ревизия{' '}
                      {a.scheduleRev})
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <div className="text-xs font-bold uppercase text-slate-500">Попытки связи</div>
              {householdTimeline.attempts.length === 0 ? (
                <p className="text-xs text-slate-500">Попыток связи не зафиксировано.</p>
              ) : (
                <ul className="space-y-1 text-xs">
                  {householdTimeline.attempts.map((a) => (
                    <li key={a.id} className="text-slate-700">
                      • {formatDushanbeDateTime(a.at)}: {a.channel} →{' '}
                      <strong>{a.result}</strong> {a.note ? `(${a.note})` : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Immutable Audit Log */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <HistoryIcon className="h-5 w-5 text-teal-700" />
          <span>Журнал аудита (только добавление)</span>
        </div>
        <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 text-xs">
          {db.auditLog.map((entry) => (
            <div key={entry.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-slate-500">
                  {formatDushanbeDateTime(entry.createdAt)}
                </span>{' '}
                • <span className="font-bold text-slate-800">{entry.actor}</span> •{' '}
                <span className="font-semibold text-sky-800">{entry.action}</span>
                {entry.newSummary && <span className="text-slate-700"> — {entry.newSummary}</span>}
              </div>
              {entry.oldSummary && (
                <span className="text-slate-400">было: {entry.oldSummary}</span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
