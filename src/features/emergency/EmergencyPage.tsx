import React, { useState } from 'react';
import { CloudRain, ShieldAlert, Truck, Zap, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { AlertLevel, BinaryEquipmentState, DistrictId, HydrometWarning } from '../../domain/types';
import { StatusBadge } from '../../ui/StatusBadge';
import { formatDushanbeDateTime } from '../../domain/validation';

export const EmergencyPage: React.FC = () => {
  const {
    db,
    lang,
    updateStationState,
    triggerStationEmergency,
    closeEmergency,
    assignTanker,
    updateTankerStatus,
    addHydrometWarning,
  } = useApp();
  const isTj = lang === 'tj';

  const [stationId, setStationId] = useState(db.stations[0]?.id ?? 'ns-01');
  const [emReason, setEmReason] = useState('Отключение электроэнергии на фидере');
  const [emLevel, setEmLevel] = useState<AlertLevel>('orange');
  const [emEta, setEmEta] = useState('уточняется');
  const [emFeedback, setEmFeedback] = useState('');

  // Tanker state
  const [tankerTarget, setTankerTarget] = useState('Поликлиника №1 (демо)');
  const [tankerStreet, setTankerStreet] = useState('rudaki');
  const [tankerTime, setTankerTime] = useState('14:00');
  const [tankerVol, setTankerVol] = useState(5000);
  const [tankerAssignee, setTankerAssignee] = useState('Водовоз №1');

  // Hydromet state
  const [hmHazard, setHmHazard] = useState<HydrometWarning['hazardType']>('heavy_rain');
  const [hmNote, setHmNote] = useState('Ожидаются обильные осадки, риск помутнения р. Варзоб');

  const handleRegisterEmergency = (e: React.FormEvent) => {
    e.preventDefault();
    triggerStationEmergency({
      stationId,
      reason: emReason.trim() || 'Сбой оборудования',
      level: emLevel,
      etaText: emEta.trim() || 'уточняется',
    });
    setEmFeedback('');
  };

  const handleCloseEm = (id: string) => {
    const res = closeEmergency(id);
    if (!res.ok) {
      setEmFeedback(res.error ?? 'Ошибка закрытия');
    } else {
      setEmFeedback('Авария закрыта после подтверждения подачи воды.');
    }
  };

  const handleAssignTanker = (e: React.FormEvent) => {
    e.preventDefault();
    assignTanker({
      emergencyId: db.emergencies[0]?.id,
      targetName: tankerTarget,
      streetId: tankerStreet,
      scheduledTime: tankerTime,
      volumeLiters: tankerVol,
      assignee: tankerAssignee,
    });
  };

  const handleAddHydromet = (e: React.FormEvent) => {
    e.preventDefault();
    addHydrometWarning({
      hazardType: hmHazard,
      source: 'Учебное предупреждение (без подключения к Гидромету)',
      validUntil: '18.12.2026 22:00',
      affectedDistrictIds: ['ismoili_somoni', 'firdavsi'] as DistrictId[],
      affectedIntake: 'Самотёчный водозабор (р. Варзоб)',
      note: hmNote,
    });
  };

  const levelBadge = (lvl: AlertLevel) => {
    const labels: Record<AlertLevel, { text: string; variant: 'success' | 'warning' | 'danger' }> = {
      green: { text: 'Зелёный — штатно', variant: 'success' },
      yellow: { text: 'Жёлтый — внимание', variant: 'warning' },
      orange: { text: 'Оранжевый — ограничение', variant: 'warning' },
      red: { text: 'Красный — авария', variant: 'danger' },
    };
    const info = labels[lvl];
    return <StatusBadge variant={info.variant}>{info.text}</StatusBadge>;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          ObNazorat Авария: Станции, подвоз воды и гидромет (ER-01..ER-08)
        </h1>
        <p className="text-sm text-slate-600">
          Независимая нумерация аварий A1, A2... Состояния Свет / Насос / Вода разделены (ER-07).
        </p>
      </div>

      {emFeedback && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-950 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
          <span>{emFeedback}</span>
        </div>
      )}

      {/* Pumping Stations */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {db.stations.map((st) => (
          <div key={st.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-extrabold text-slate-900">{st.code}</div>
                <div className="text-xs text-slate-500">{isTj ? st.nameTj : st.nameRu}</div>
              </div>
              <Zap className={`h-5 w-5 ${st.powerState === 'ok' ? 'text-emerald-600' : 'text-rose-600'}`} />
            </div>

            <div className="space-y-2 text-xs">
              {(
                [
                  ['powerState', isTj ? 'Барқ (таъминот)' : 'Свет (питание)'],
                  ['pumpState', isTj ? 'Насос' : 'Насос'],
                  ['waterState', isTj ? 'Таъмини об' : 'Подача воды'],
                ] as const
              ).map(([field, label]) => (
                <div key={field} className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700">{label}:</span>
                  <select
                    value={st[field]}
                    onChange={(e) =>
                      updateStationState(st.id, {
                        [field]: e.target.value as BinaryEquipmentState,
                      })
                    }
                    className={`rounded-lg border px-2 py-1 text-xs font-semibold ${
                      st[field] === 'ok'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-rose-300 bg-rose-50 text-rose-900'
                    }`}
                  >
                    <option value="ok">Норма</option>
                    <option value="off">Отключено</option>
                    <option value="fault">Сбой</option>
                    <option value="unknown">Уточняется</option>
                  </select>
                </div>
              ))}
            </div>
            <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
              Улиц: {st.streetIds.length} • Соцобъектов: {st.socialObjectIds.length} • Резерв:{' '}
              {st.reserveHours} ч
            </div>
          </div>
        ))}
      </div>

      {/* Register Emergency Form */}
      <form
        onSubmit={handleRegisterEmergency}
        className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5 space-y-3"
      >
        <div className="flex items-center gap-2 font-bold text-rose-950">
          <ShieldAlert className="h-5 w-5 text-rose-700" />
          <span>Зарегистрировать аварию (ER-02)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            value={stationId}
            onChange={(e) => setStationId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {db.stations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} ({s.streetIds.join(', ')})
              </option>
            ))}
          </select>
          <input
            type="text"
            value={emReason}
            onChange={(e) => setEmReason(e.target.value)}
            placeholder="Причина"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <select
            value={emLevel}
            onChange={(e) => setEmLevel(e.target.value as AlertLevel)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="yellow">Жёлтый (внимание)</option>
            <option value="orange">Оранжевый (ограничение)</option>
            <option value="red">Красный (авария)</option>
          </select>
          <input
            type="text"
            value={emEta}
            onChange={(e) => setEmEta(e.target.value)}
            placeholder="Срок или «уточняется»"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-rose-700 px-4 py-2 text-sm font-bold text-white hover:bg-rose-800"
        >
          Создать аварию (A{db.emergencies.length + 1})
        </button>
      </form>

      {/* Active Emergencies List */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          Журнал аварий ({db.emergencies.length})
        </h2>
        {db.emergencies.length === 0 ? (
          <p className="text-sm text-slate-500">Аварий не зарегистрировано.</p>
        ) : (
          <div className="space-y-3">
            {db.emergencies.map((em) => (
              <div
                key={em.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-extrabold text-slate-900">
                      Авария {em.code}
                    </span>
                    {levelBadge(em.level)}
                    <StatusBadge variant={em.status === 'closed' ? 'success' : 'danger'}>
                      {em.status === 'closed' ? 'Закрыта' : 'Открыта'}
                    </StatusBadge>
                    {em.savedOffline && (
                      <StatusBadge variant="neutral">Сохранено офлайн</StatusBadge>
                    )}
                  </div>
                  <p className="text-xs text-slate-700">
                    Причина: <strong>{em.reason}</strong> • Срок: <strong>{em.etaText}</strong> •
                    Затронуто семей: <strong>{em.affectedHouseholdIds.length}</strong> •
                    Соцобъектов (отдельно): <strong>{em.affectedSocialObjectIds.length}</strong>
                  </p>
                </div>
                {em.status !== 'closed' && (
                  <button
                    type="button"
                    onClick={() => handleCloseEm(em.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Закрыть аварию</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Water Tanker Dispatch & Hydromet */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Truck className="h-5 w-5 text-sky-700" />
            <span>Подвоз воды (ER-06: назначение ≠ доставка)</span>
          </div>

          <form onSubmit={handleAssignTanker} className="grid grid-cols-2 gap-2.5 text-sm">
            <input
              type="text"
              value={tankerTarget}
              onChange={(e) => setTankerTarget(e.target.value)}
              placeholder="Точка подвоза"
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
            />
            <select
              value={tankerStreet}
              onChange={(e) => setTankerStreet(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              {db.streets.map((s) => (
                <option key={s.id} value={s.id}>
                  ул. {s.nameRu}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={tankerTime}
              onChange={(e) => setTankerTime(e.target.value)}
              placeholder="Время"
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
            />
            <input
              type="number"
              value={tankerVol}
              onChange={(e) => setTankerVol(Number(e.target.value))}
              placeholder="Литров"
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={tankerAssignee}
              onChange={(e) => setTankerAssignee(e.target.value)}
              placeholder="Ответственный"
              className="col-span-2 rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="col-span-2 rounded-xl bg-sky-700 py-2 text-xs font-bold text-white hover:bg-sky-800"
            >
              Назначить подвоз (статус: Назначено)
            </button>
          </form>

          <div className="space-y-2 text-xs">
            {db.tankers.map((t) => (
              <div
                key={t.id}
                className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <strong>{t.targetName}</strong> • {t.volumeLiters} л • {t.scheduledTime} (
                  {t.assignee})
                </div>
                <select
                  value={t.status}
                  onChange={(e) => updateTankerStatus(t.id, e.target.value as typeof t.status)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                >
                  <option value="assigned">Назначено</option>
                  <option value="en_route">В пути</option>
                  <option value="delivered">Доставлено</option>
                  <option value="failed">Не выполнено</option>
                </select>
              </div>
            ))}
          </div>
        </div>

        {/* Hydromet Warnings (Section 11.7, H1) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <CloudRain className="h-5 w-5 text-teal-700" />
            <span>Гидрометеорологические предупреждения (Раздел 11.7)</span>
          </div>
          <p className="text-xs text-slate-600">
            Ввод учебного предупреждения помогает подготовить подвоз и службы, но{' '}
            <strong>не создаёт факт аварии</strong> и не оценивает качество воды (H1).
          </p>

          <form onSubmit={handleAddHydromet} className="space-y-2.5 text-xs">
            <select
              value={hmHazard}
              onChange={(e) => setHmHazard(e.target.value as HydrometWarning['hazardType'])}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2"
            >
              <option value="heavy_rain">Сильные осадки / помутнение Варзоба</option>
              <option value="flood">Паводок</option>
              <option value="mudflow">Сель</option>
              <option value="frost">Мороз</option>
              <option value="heat">Аномальная жара</option>
            </select>
            <input
              type="text"
              value={hmNote}
              onChange={(e) => setHmNote(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-teal-700 py-2 font-bold text-white hover:bg-teal-800"
            >
              Ввести учебное предупреждение
            </button>
          </form>

          <div className="space-y-2 text-xs">
            {db.hydrometWarnings.map((w) => (
              <div key={w.id} className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <div className="font-bold text-amber-950">
                  Угроза: {w.affectedIntake} (до {w.validUntil})
                </div>
                <p className="text-amber-900 mt-0.5">{w.note}</p>
                <div className="text-[11px] text-amber-800 mt-1">
                  Рекомендация: проверить службы, подготовить резерв •{' '}
                  {formatDushanbeDateTime(w.createdAt)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
