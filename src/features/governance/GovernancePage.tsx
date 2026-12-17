import React, { useMemo } from 'react';
import { Download, Printer, Lock } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { computeCoverage } from '../../domain/coverage';
import { buildCsvString } from '../../domain/csv';
import { formatDushanbeDateTime } from '../../domain/validation';
import { StatusBadge } from '../../ui/StatusBadge';
import { downloadTextFile } from '../../ui/utils';
import { useI18n } from '../../i18n';

/**
 * Governance Overview (Section 30.2: GOV-01..GOV-06):
 * - GOV-01: Read-only (NO buttons to edit schedules or publish)
 * - GOV-02: NO personal data (NO family addresses, phones, or needsHelp flags)
 * - GOV-03: Cards for 4 districts of Dushanbe; empty districts show "нет данных"
 * - GOV-04: Numbers match dispatcher dashboard strictly
 * - GOV-05: Update time + explicit "учебные данные" label on screen and in print
 * - GOV-06: CSV export & print summary without personal data
 */
export const GovernancePage: React.FC = () => {
  const { db, lang } = useApp();
  const { t } = useI18n();

  const districtStats = useMemo(() => {
    return db.districts.map((district) => {
      const districtStreetIds = new Set(
        db.streets.filter((s) => s.districtId === district.id).map((s) => s.id),
      );

      // Find active published outages touching this district
      const activeOutages = db.outages.filter((o) => {
        if (!o.currentVersionId) return false;
        if (o.lifecycle === 'restored' || o.lifecycle === 'cancelled') return false;
        const v = db.versions.find((ver) => ver.id === o.currentVersionId);
        if (!v) return false;
        return v.streetIds.some((sid) => districtStreetIds.has(sid));
      });

      if (activeOutages.length === 0) {
        return {
          district,
          hasData: false,
          activeOutagesCount: 0,
          affectedFamilies: 0,
          confirmedFamilies: 0,
          coveragePercent: null as number | null,
          openQuestions: 0,
        };
      }

      const affectedIds = new Set<string>();
      const confirmedIds = new Set<string>();
      let openQuestions = 0;

      for (const o of activeOutages) {
        const v = db.versions.find((ver) => ver.id === o.currentVersionId);
        if (!v) continue;
        const recs = db.recipients.filter((r) => r.versionId === v.id && !r.isRemoved);
        for (const r of recs) {
          const hh = db.households.find((h) => h.id === r.householdId);
          if (!hh || !districtStreetIds.has(hh.streetId)) continue;
          affectedIds.add(hh.id);
          const ack = db.acknowledgements
            .filter((a) => a.outageId === v.outageId && a.householdId === hh.id)
            .sort((a, b) => a.at.localeCompare(b.at))
            .pop();
          if (ack && ack.answer === 'received' && ack.scheduleRev === v.scheduleRev) {
            confirmedIds.add(hh.id);
          }
        }
        openQuestions += db.questions.filter((q) => {
          if (q.outageId !== o.id || q.status === 'closed') return false;
          const hh = db.households.find((h) => h.id === q.householdId);
          return hh ? districtStreetIds.has(hh.streetId) : false;
        }).length;
      }

      const coveragePercent =
        affectedIds.size === 0
          ? null
          : Math.round((confirmedIds.size / affectedIds.size) * 1000) / 10;

      return {
        district,
        hasData: affectedIds.size > 0,
        activeOutagesCount: activeOutages.length,
        affectedFamilies: affectedIds.size,
        confirmedFamilies: confirmedIds.size,
        coveragePercent,
        openQuestions,
      };
    });
  }, [db]);

  const activeOutageRows = useMemo(() => {
    return db.outages
      .filter((o) => o.currentVersionId && o.lifecycle !== 'restored' && o.lifecycle !== 'cancelled')
      .map((o) => {
        const v = db.versions.find((ver) => ver.id === o.currentVersionId)!;
        const cov = computeCoverage(v, db.recipients, db.acknowledgements);
        const openQ = db.questions.filter(
          (q) => q.outageId === o.id && q.status !== 'closed',
        ).length;
        return { outage: o, version: v, coverage: cov, openQuestions: openQ };
      });
  }, [db]);

  const handleExportGovernanceCsv = () => {
    const headers = [
      'district',
      'data_status',
      'active_outages',
      'affected_families',
      'confirmed_families',
      'coverage_percent',
      'open_questions',
      'dataset_note',
      'updated_at_dushanbe',
    ];
    const rows = districtStats.map((d) => [
      d.district.nameRu,
      d.hasData ? 'активные данные' : 'нет данных',
      d.hasData ? d.activeOutagesCount : 'нет данных',
      d.hasData ? d.affectedFamilies : 'нет данных',
      d.hasData ? d.confirmedFamilies : 'нет данных',
      d.coveragePercent !== null ? `${d.coveragePercent}%` : 'нет данных',
      d.hasData ? d.openQuestions : 'нет данных',
      'учебные данные (без ПДн)',
      formatDushanbeDateTime(db.lastUpdatedAt),
    ]);
    downloadTextFile(
      'obnazorat-governance-summary.csv',
      buildCsvString(headers, rows),
      'text/csv;charset=utf-8',
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <StatusBadge variant="info">
              <Lock className="h-3 w-3" />
              <span>{lang === 'tj' ? 'Танҳо барои хондан (GOV-01)' : 'Только чтение (GOV-01)'}</span>
            </StatusBadge>
            <StatusBadge variant="warning">
              {lang === 'tj'
                ? 'Маълумоти таълимӣ • Бе маълумоти шахсӣ'
                : 'Учебные данные • Без персональных данных'}
            </StatusBadge>
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {lang === 'tj'
              ? 'Шарҳ барои мақомот ва роҳбарияти соҳаи об'
              : 'Обзор для органов и руководителей водного сектора'}
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            {lang === 'tj' ? 'Навсозӣ (Asia/Dushanbe):' : 'Обновлено (Asia/Dushanbe):'}{' '}
            <strong>{formatDushanbeDateTime(db.lastUpdatedAt)}</strong> •{' '}
            {lang === 'tj'
              ? 'Танҳо нишондиҳандаҳои ҷамъбастӣ аз рӯи 4 ноҳияи Душанбе нишон дода шудаанд.'
              : 'Показаны только агрегированные показатели по 4 районам Душанбе.'}
          </p>
        </div>

        <div className="no-print flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportGovernanceCsv}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-sky-800"
          >
            <Download className="h-4 w-4" />
            <span>{t.common.exportCsv}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            <span>Печать сводки</span>
          </button>
        </div>
      </div>

      {/* 4 Districts of Dushanbe (GOV-03) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {districtStats.map((d) => (
          <div
            key={d.district.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-slate-900">
                {lang === 'tj' ? d.district.nameTj : d.district.nameRu}
              </h2>
              <StatusBadge variant={d.hasData ? 'teal' : 'neutral'}>
                {d.hasData ? `${d.activeOutagesCount} активн.` : 'нет данных'}
              </StatusBadge>
            </div>

            {!d.hasData ? (
              <div className="rounded-xl bg-slate-50 p-4 text-center text-xs font-medium text-slate-500 border border-slate-100">
                нет данных
              </div>
            ) : (
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Затронуто семей:</span>
                  <span className="font-bold text-slate-900">{d.affectedFamilies}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Охват актуальной версии:</span>
                  <span className="font-bold text-emerald-700">
                    {d.confirmedFamilies}/{d.affectedFamilies} ({d.coveragePercent}%)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Открытых вопросов:</span>
                  <span className="font-bold text-indigo-700">{d.openQuestions}</span>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Active Outages Table (GOV-04) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            Сводка по активным отключениям (без адресов и контактов)
          </h2>
          <span className="text-xs font-semibold text-amber-800">Метка: учебные данные</span>
        </div>

        {activeOutageRows.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            нет данных (активных опубликованных отключений нет).
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Отключение</th>
                  <th className="py-2 pr-4">Версия</th>
                  <th className="py-2 pr-4">Окно времени</th>
                  <th className="py-2 pr-4">Затронуто семей</th>
                  <th className="py-2 pr-4">Охват</th>
                  <th className="py-2">Открытые вопросы</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeOutageRows.map((row) => (
                  <tr key={row.outage.id}>
                    <td className="py-3 pr-4 font-bold text-slate-900">{row.outage.title}</td>
                    <td className="py-3 pr-4">V{row.version.versionNo}</td>
                    <td className="py-3 pr-4">
                      {row.version.date}, {row.version.startTime}–{row.version.restoreTime}
                    </td>
                    <td className="py-3 pr-4">{row.coverage.activeCount}</td>
                    <td className="py-3 pr-4 font-bold text-emerald-700">
                      {row.coverage.confirmedCount}/{row.coverage.activeCount} (
                      {row.coverage.formattedPercent})
                    </td>
                    <td className="py-3 font-semibold text-indigo-700">{row.openQuestions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
