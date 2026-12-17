import React from 'react';
import { MapPin, Droplets, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { computeCoverage } from '../../domain/coverage';
import { StatusBadge } from '../../ui/StatusBadge';
import { formatDushanbeDateTime } from '../../domain/validation';

export const MapAndSchedulePage: React.FC = () => {
  const { db, lang } = useApp();

  const streetStatus = (streetId: string) => {
    const activeEmerg = db.emergencies.find(
      (e) => e.status !== 'closed' && e.streetIds.includes(streetId),
    );
    if (activeEmerg) {
      return { kind: 'emergency' as const, label: `Авария ${activeEmerg.code}`, color: '#e11d48' };
    }

    const activeOutageVersion = db.outages
      .filter((o) => o.currentVersionId && o.lifecycle !== 'restored' && o.lifecycle !== 'cancelled')
      .map((o) => db.versions.find((v) => v.id === o.currentVersionId))
      .find((v) => v && v.streetIds.includes(streetId));

    if (activeOutageVersion) {
      const cov = computeCoverage(activeOutageVersion, db.recipients, db.acknowledgements);
      return {
        kind: 'outage' as const,
        label: `V${activeOutageVersion.versionNo} • охват ${cov.formattedPercent}`,
        color: '#d97706',
      };
    }

    return { kind: 'normal' as const, label: 'Подача по графику', color: '#0d9488' };
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          ObNazorat Харита: Карта-схема Душанбе и график подачи
        </h1>
        <p className="text-sm text-slate-600">
          Автономная векторная карта-схема 4 районов Душанбе, водозаборов, насосных станций и улиц
          (работает без интернета; статусы цветом и текстом).
        </p>
      </div>

      {/* Offline SVG Map-Schema of Dushanbe */}
      <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <MapPin className="h-5 w-5 text-sky-700" />
            <span>Схема зон водоснабжения г. Душанбе (учебная схема)</span>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <StatusBadge variant="teal">Подача по графику</StatusBadge>
            <StatusBadge variant="warning">Плановое отключение</StatusBadge>
            <StatusBadge variant="danger">Авария на станции</StatusBadge>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox="0 0 820 440"
            className="w-full min-w-[580px] rounded-2xl border border-slate-200 bg-sky-50/40"
            role="img"
            aria-label="Схема районов водоснабжения Душанбе"
          >
            {/* Varzob River */}
            <path
              d="M 410 10 C 425 110, 395 210, 410 430"
              stroke="#38bdf8"
              strokeWidth="12"
              strokeLinecap="round"
              fill="none"
              opacity="0.45"
            />
            <text x="422" y="34" fontSize="11" fontWeight="700" fill="#0369a1">
              р. Варзоб (Самотёчный водозабор ~30%)
            </text>

            {/* District 1: Исмоили Сомони (North-Center) */}
            <rect x="260" y="55" width="300" height="140" rx="18" fill="#ffffff" stroke="#0284c7" strokeWidth="2" />
            <text x="276" y="80" fontSize="14" fontWeight="800" fill="#0f172a">
              р-н Исмоили Сомони
            </text>

            {/* District 2: Сино (West) */}
            <rect x="30" y="130" width="210" height="210" rx="18" fill="#ffffff" stroke="#0d9488" strokeWidth="2" />
            <text x="46" y="156" fontSize="14" fontWeight="800" fill="#0f172a">
              р-н Сино
            </text>

            {/* District 3: Фирдавси (South) */}
            <rect x="260" y="220" width="300" height="185" rx="18" fill="#ffffff" stroke="#0284c7" strokeWidth="2" />
            <text x="276" y="246" fontSize="14" fontWeight="800" fill="#0f172a">
              р-н Фирдавси
            </text>

            {/* District 4: Шохмансур (East) */}
            <rect x="580" y="110" width="210" height="240" rx="18" fill="#ffffff" stroke="#0d9488" strokeWidth="2" />
            <text x="596" y="136" fontSize="14" fontWeight="800" fill="#0f172a">
              р-н Шохмансур
            </text>

            {/* Kafirnigan note */}
            <text x="584" y="388" fontSize="11" fontWeight="700" fill="#0f766e">
              Кафирниганские скважины (~32% подачи)
            </text>

            {/* Street Nodes */}
            {[
              { id: 'rudaki', x: 280, y: 100, w: 120 },
              { id: 'somoni', x: 420, y: 100, w: 120 },
              { id: 'sino', x: 50, y: 185, w: 170 },
              { id: 'firdavsi', x: 280, y: 270, w: 160 },
              { id: 'aini', x: 600, y: 170, w: 170 },
            ].map((node) => {
              const st = db.streets.find((s) => s.id === node.id);
              const status = streetStatus(node.id);
              return (
                <g key={node.id}>
                  <rect
                    x={node.x}
                    y={node.y}
                    width={node.w}
                    height="62"
                    rx="10"
                    fill="#f8fafc"
                    stroke={status.color}
                    strokeWidth="2.5"
                  />
                  <text x={node.x + 10} y={node.y + 22} fontSize="12" fontWeight="800" fill="#0f172a">
                    ул. {st ? (lang === 'tj' ? st.nameTj : st.nameRu) : node.id}
                  </text>
                  <text x={node.x + 10} y={node.y + 42} fontSize="10.5" fontWeight="700" fill={status.color}>
                    {status.label}
                  </text>
                </g>
              );
            })}

            {/* Pumping Stations */}
            {db.stations.map((station, idx) => {
              const coords = [
                { x: 495, y: 172 },
                { x: 470, y: 285 },
                { x: 115, y: 285 },
              ][idx] ?? { x: 100, y: 100 };
              const hasIssue = station.waterState !== 'ok' || station.powerState !== 'ok';
              return (
                <g key={station.id}>
                  <circle
                    cx={coords.x}
                    cy={coords.y}
                    r="16"
                    fill={hasIssue ? '#ffe4e6' : '#ccfbf1'}
                    stroke={hasIssue ? '#e11d48' : '#0f766e'}
                    strokeWidth="2"
                  />
                  <text
                    x={coords.x}
                    y={coords.y + 4}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="800"
                    fill={hasIssue ? '#9f1239' : '#115e59'}
                  >
                    {station.code}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Water Supply Schedule: Plan vs Fact (Section 11.5) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <Droplets className="h-5 w-5 text-teal-700" />
          <span>График подачи воды по улицам (план и фактическое состояние)</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Улица</th>
                <th className="py-2 pr-4">Источник</th>
                <th className="py-2 pr-4">План подачи</th>
                <th className="py-2 pr-4">Фактическое состояние</th>
                <th className="py-2">Срок / обновление</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {db.supplySchedules.map((entry) => {
                const st = db.streets.find((s) => s.id === entry.streetId);
                const live = streetStatus(entry.streetId);
                return (
                  <tr key={entry.id}>
                    <td className="py-3 pr-4 font-bold text-slate-900">
                      ул. {st ? (lang === 'tj' ? st.nameTj : st.nameRu) : entry.streetId}
                    </td>
                    <td className="py-3 pr-4 text-slate-600 text-xs">{entry.sourceName}</td>
                    <td className="py-3 pr-4 font-mono text-xs">{entry.plannedWindow}</td>
                    <td className="py-3 pr-4">
                      {live.kind === 'emergency' ? (
                        <StatusBadge variant="danger">
                          <AlertTriangle className="h-3 w-3" />
                          <span>{live.label}</span>
                        </StatusBadge>
                      ) : live.kind === 'outage' ? (
                        <StatusBadge variant="warning">{live.label}</StatusBadge>
                      ) : entry.actualStatus === 'intermittent' ? (
                        <StatusBadge variant="warning">Перебои (учебный факт)</StatusBadge>
                      ) : (
                        <StatusBadge variant="success">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>По графику</span>
                        </StatusBadge>
                      )}
                    </td>
                    <td className="py-3 text-xs text-slate-500">
                      до {entry.validUntil} • {formatDushanbeDateTime(entry.updatedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
