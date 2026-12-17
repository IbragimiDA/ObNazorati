import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Plus,
  Send,
  ShieldAlert,
  XCircle,
  Droplets,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { buildPublishPreview } from '../../domain/versions';
import {
  addHoursToDushanbeDateTime,
  computeDurationHours,
  formatDushanbeDateTime,
  validateOutageDraft,
} from '../../domain/validation';
import { buildNotificationTexts } from '../../domain/templates';
import { DistrictId, OutageCauseCategory } from '../../domain/types';
import { StatusBadge } from '../../ui/StatusBadge';
import { Modal } from '../../ui/Modal';

export const OutagesPage: React.FC = () => {
  const {
    db,
    lang,
    selectedOutage,
    setSelectedOutageId,
    currentVersion,
    updateOutageDraft,
    createNewOutage,
    publishOutage,
    extendOutage,
    confirmEmergencyOutage,
    confirmOutageRestoration,
    setOutageLifecycle,
    addStreet,
    activateReserveAini,
  } = useApp();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'publish' | 'cancel'>('publish');
  const [publishFeedback, setPublishFeedback] = useState<string>('');

  // Extend modal
  const [extendOpen, setExtendOpen] = useState(false);
  const [extendDate, setExtendDate] = useState('');
  const [extendTime, setExtendTime] = useState('');
  const [extendReason, setExtendReason] = useState('');

  // Restore modal (requires authorized employee confirmation)
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreBy, setRestoreBy] = useState('Диспетчер Мадина (демо)');
  const [restoreActualAt, setRestoreActualAt] = useState('');
  const [restoreNote, setRestoreNote] = useState('');

  // Inline add street modal/form
  const [newStreetOpen, setNewStreetOpen] = useState(false);
  const [newStreetName, setNewStreetName] = useState('');
  const [newStreetDistrict, setNewStreetDistrict] = useState<DistrictId>('shohmansur');
  const [newStreetMahalla, setNewStreetMahalla] = useState('demo-5');

  const draft = selectedOutage.draft;
  const validation = useMemo(() => validateOutageDraft(draft), [draft]);
  const computedHours = useMemo(
    () => computeDurationHours(draft.date, draft.startTime, draft.restoreDate, draft.restoreTime),
    [draft.date, draft.startTime, draft.restoreDate, draft.restoreTime],
  );
  const affectedSocialCount = useMemo(
    () => db.socialObjects.filter((so) => draft.streetIds.includes(so.streetId)).length,
    [db.socialObjects, draft.streetIds],
  );

  const preview = useMemo(
    () =>
      buildPublishPreview({
        outage: selectedOutage,
        draft,
        allOutages: db.outages,
        versions: db.versions,
        recipients: db.recipients,
        households: db.households,
        attempts: db.deliveryAttempts,
        acknowledgements: db.acknowledgements,
        statusKind: currentVersion ? 'updated' : 'initial',
      }),
    [selectedOutage, draft, db, currentVersion],
  );

  const previewTexts = useMemo(
    () =>
      buildNotificationTexts({
        draft,
        streets: db.streets,
        versionNo: preview.nextVersionNo,
        statusKind: currentVersion ? 'updated' : 'initial',
        previousVersion: currentVersion,
      }),
    [draft, db.streets, preview.nextVersionNo, currentVersion],
  );

  const toggleStreet = (streetId: string) => {
    const exists = draft.streetIds.includes(streetId);
    const next = exists
      ? draft.streetIds.filter((s) => s !== streetId)
      : [...draft.streetIds, streetId];
    if (streetId === 'aini' && !exists) {
      activateReserveAini();
    }
    updateOutageDraft(selectedOutage.id, { streetIds: next });
  };

  const handleConfirmPublish = () => {
    const kind =
      confirmAction === 'cancel'
        ? 'cancelled'
        : currentVersion
          ? 'updated'
          : 'initial';

    const res = publishOutage(selectedOutage.id, kind);
    setConfirmOpen(false);
    if (res.ok) {
      setPublishFeedback(`Опубликована неизменяемая версия V${res.versionNo}`);
    } else {
      setPublishFeedback(res.error ?? 'Ошибка публикации');
    }
  };

  const handleCreateDraft = (type: 'plan' | 'emergency' = 'plan') => {
    createNewOutage(
      {
        reason:
          type === 'emergency'
            ? 'Остановка насосов при отключении электроэнергии'
            : 'Плановый ремонт сети',
        causeCategory: type === 'emergency' ? 'pump_stop' : 'technical_works',
        description:
          type === 'emergency'
            ? 'Аварийное отключение (ожидает подтверждения оператора)'
            : 'Учебная заявка на ремонт',
        date: '22.12.2026',
        startTime: '09:00',
        restoreDate: '22.12.2026',
        restoreTime: '12:00',
        dispatchContact: '115 / +992 37 221-00-00 (демо)',
        streetIds: ['sino'],
        districtId: 'sino',
        zoneName: 'мкр. Сино (демо-3)',
        responsibleOperator: 'Диспетчер Мадина (демо)',
        infoSource: type === 'emergency' ? 'Дежурный оператор / НС' : 'Плановый график',
        important: type === 'emergency',
      },
      undefined,
      type,
    );
    setPublishFeedback(
      type === 'emergency'
        ? 'Создан черновик аварийного отключения (требуется подтверждение оператора).'
        : 'Создан новый черновик планового отключения.',
    );
  };

  const applyDurationPreset = (hours: number) => {
    const next = addHoursToDushanbeDateTime(draft.date, draft.startTime, hours);
    if (!next) return;
    updateOutageDraft(selectedOutage.id, {
      restoreDate: next.date,
      restoreTime: next.time,
    });
  };

  const handleExtendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = extendOutage({
      outageId: selectedOutage.id,
      restoreDate: extendDate,
      restoreTime: extendTime,
      extensionReason: extendReason,
    });
    if (res.ok) {
      setExtendOpen(false);
      setExtendReason('');
      setPublishFeedback(
        `Срок отключения продлён! Опубликована новая версия V${res.versionNo} (прежняя версия сохранена).`,
      );
    } else {
      setPublishFeedback(res.error ?? 'Ошибка продления');
    }
  };

  const handleRestoreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = confirmOutageRestoration({
      outageId: selectedOutage.id,
      confirmedBy: restoreBy,
      actualRestoreAt: restoreActualAt || formatDushanbeDateTime(new Date().toISOString()),
      note: restoreNote,
    });
    if (res.ok) {
      setRestoreOpen(false);
      setRestoreNote('');
      setPublishFeedback(
        `Восстановление подтверждено сотрудником (${restoreBy}). Опубликовано сообщение V${res.versionNo}.`,
      );
    } else {
      setPublishFeedback(res.error ?? 'Ошибка подтверждения восстановления');
    }
  };

  const handleAddStreet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStreetName.trim()) return;
    const id = addStreet({
      nameRu: newStreetName.trim(),
      nameTj: newStreetName.trim(),
      districtId: newStreetDistrict,
      mahalla: newStreetMahalla.trim() || 'demo',
    });
    updateOutageDraft(selectedOutage.id, { streetIds: [...draft.streetIds, id] });
    setNewStreetName('');
    setNewStreetOpen(false);
  };

  const isTj = lang === 'tj';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {isTj
              ? 'Қатъи об: лоиҳа ва нашри нусхаҳо'
              : 'Отключения: черновик и публикация версий'}
          </h1>
          <p className="text-sm text-slate-600">
            {isTj
              ? 'Таҳрири лоиҳа нусхаи қаблиро тағйир намедиҳад. Тугмаи «Нашр кардан» нусхаи тағйирнаёбандаи V1, V2... месозад.'
              : 'Правка черновика не меняет прошлую версию. Нажатие «Опубликовать» создаёт неизменяемый снимок V1, V2...'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedOutage.id}
            onChange={(e) => setSelectedOutageId(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            {db.outages.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => handleCreateDraft('plan')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-white px-3 py-2 text-sm font-semibold text-sky-900 hover:bg-sky-50"
          >
            <Plus className="h-4 w-4" />
            <span>{isTj ? 'Нақшавӣ' : 'Плановое'}</span>
          </button>
          <button
            type="button"
            onClick={() => handleCreateDraft('emergency')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-900 hover:bg-rose-100"
          >
            <ShieldAlert className="h-4 w-4" />
            <span>{isTj ? 'Садамавӣ' : 'Аварийное'}</span>
          </button>
        </div>
      </div>

      {publishFeedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-semibold text-teal-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-teal-700 shrink-0" />
          <span>{publishFeedback}</span>
        </div>
      )}

      {/* Conflict Warning (FR-20) */}
      {preview.conflictingOutages.length > 0 && (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">Предупреждение о пересечении отключений</div>
            <p className="text-xs mt-1">
              Обнаружено пересечение по улице и времени с:{' '}
              {preview.conflictingOutages.map((c) => c.title).join(', ')}. Проверьте перед
              публикацией.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form (2 cols) */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Параметры черновика ({currentVersion ? `текущая V${currentVersion.versionNo}` : 'черновик'})
            </h2>
            <StatusBadge variant={currentVersion ? 'teal' : 'neutral'}>
              {{
                draft: 'Черновик',
                published: 'Опубликовано',
                updated: 'Обновлено',
                in_progress: 'Идут работы',
                extended: 'Продлено',
                awaiting_check: 'Ожидает проверки',
                restored: 'Вода восстановлена',
                closed: 'Закрыто',
                cancelled: 'Отменено',
              }[selectedOutage.lifecycle]}
            </StatusBadge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Причина отключения *
              </label>
              <input
                type="text"
                value={draft.reason}
                onChange={(e) => updateOutageDraft(selectedOutage.id, { reason: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              {validation.errors.reason && (
                <p className="text-xs text-rose-600 mt-1">{validation.errors.reason}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Контакт диспетчерской *
              </label>
              <input
                type="text"
                value={draft.dispatchContact}
                onChange={(e) =>
                  updateOutageDraft(selectedOutage.id, { dispatchContact: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              {validation.errors.dispatchContact && (
                <p className="text-xs text-rose-600 mt-1">{validation.errors.dispatchContact}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Дата начала (ДД.ММ.ГГГГ) *
              </label>
              <input
                type="text"
                value={draft.date}
                onChange={(e) =>
                  updateOutageDraft(selectedOutage.id, {
                    date: e.target.value,
                    restoreDate:
                      draft.restoreDate === draft.date || !draft.restoreDate
                        ? e.target.value
                        : draft.restoreDate,
                  })
                }
                placeholder="20.12.2026"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Время начала (ЧЧ:ММ) *
              </label>
              <input
                type="text"
                value={draft.startTime}
                onChange={(e) =>
                  updateOutageDraft(selectedOutage.id, { startTime: e.target.value })
                }
                placeholder="09:00"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              {validation.errors.startTime && (
                <p className="text-xs text-rose-600 mt-1">{validation.errors.startTime}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Дата окончания (ДД.ММ.ГГГГ)
              </label>
              <input
                type="text"
                value={draft.restoreDate}
                onChange={(e) =>
                  updateOutageDraft(selectedOutage.id, { restoreDate: e.target.value })
                }
                placeholder="20.12.2026"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ожидаемое окончание (ЧЧ:ММ) *
              </label>
              <input
                type="text"
                value={draft.restoreTime}
                onChange={(e) =>
                  updateOutageDraft(selectedOutage.id, { restoreTime: e.target.value })
                }
                placeholder="16:00"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              {validation.errors.restoreTime && (
                <p className="text-xs text-rose-600 mt-1">{validation.errors.restoreTime}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Категория причины
              </label>
              <select
                value={draft.causeCategory ?? 'technical_works'}
                onChange={(e) =>
                  updateOutageDraft(selectedOutage.id, {
                    causeCategory: e.target.value as OutageCauseCategory,
                  })
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="technical_works">Технические работы</option>
                <option value="accident">Авария на сети</option>
                <option value="power_outage">Отключение электроэнергии</option>
                <option value="pump_stop">Остановка насосов</option>
                <option value="other">Иная причина</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Микрорайон / зона обслуживания
              </label>
              <input
                type="text"
                value={draft.zoneName ?? ''}
                onChange={(e) =>
                  updateOutageDraft(selectedOutage.id, { zoneName: e.target.value })
                }
                placeholder="Например: мкр. 33 / зона НС-01"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ответственный оператор
              </label>
              <input
                type="text"
                value={draft.responsibleOperator ?? ''}
                onChange={(e) =>
                  updateOutageDraft(selectedOutage.id, { responsibleOperator: e.target.value })
                }
                placeholder="Диспетчер Мадина (демо)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Источник информации
              </label>
              <input
                type="text"
                value={draft.infoSource ?? ''}
                onChange={(e) =>
                  updateOutageDraft(selectedOutage.id, { infoSource: e.target.value })
                }
                placeholder="Плановый график / бригада №2"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Flexible Duration Presets (3, 6, 12, 24, 48, 72h) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Clock className="h-3.5 w-3.5 text-sky-700" />
                <span>Быстрый выбор длительности (можно указать любое время вручную):</span>
              </div>
              <span className="text-xs font-semibold text-sky-800">
                Расчётная длительность: {computedHours !== null ? `${computedHours} ч` : '—'} •
                Соцобъектов в зоне: {affectedSocialCount}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[3, 6, 12, 24, 48, 72].map((hrs) => (
                <button
                  key={hrs}
                  type="button"
                  onClick={() => applyDurationPreset(hrs)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                    computedHours === hrs
                      ? 'border-sky-600 bg-sky-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-sky-50'
                  }`}
                >
                  {hrs} ч
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Описание</label>
            <textarea
              rows={2}
              value={draft.description}
              onChange={(e) =>
                updateOutageDraft(selectedOutage.id, { description: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {/* Streets picker */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700">
                Затронутые улицы Душанбе *
              </label>
              <button
                type="button"
                onClick={() => setNewStreetOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Добавить новую улицу
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {db.streets.map((s) => {
                const checked = draft.streetIds.includes(s.id);
                const district = db.districts.find((d) => d.id === s.districtId);
                return (
                  <label
                    key={s.id}
                    className={`cursor-pointer inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${
                      checked
                        ? 'border-sky-500 bg-sky-50 text-sky-950 font-semibold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleStreet(s.id)}
                      className="rounded text-sky-600"
                    />
                    <span>{lang === 'tj' ? s.nameTj : s.nameRu}</span>
                    <span className="text-[11px] text-slate-500">
                      ({district?.nameRu ?? s.districtId}
                      {s.isReserve ? ', резерв' : ''})
                    </span>
                  </label>
                );
              })}
            </div>
            {validation.errors.streetIds && (
              <p className="text-xs text-rose-600 mt-1">{validation.errors.streetIds}</p>
            )}
          </div>

          {/* Alternative Water Supply (shown to residents ONLY if confirmed) */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 space-y-2">
            <label className="flex items-center gap-2 text-xs font-bold text-emerald-950">
              <input
                type="checkbox"
                checked={Boolean(draft.altWaterConfirmed)}
                onChange={(e) =>
                  updateOutageDraft(selectedOutage.id, { altWaterConfirmed: e.target.checked })
                }
              />
              <span>
                Альтернативное водоснабжение / подвоз подтверждены ответственными службами (без
                подтверждения жителям не показывается)
              </span>
            </label>
            {draft.altWaterConfirmed && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <input
                  type="text"
                  value={draft.altWaterLocation ?? ''}
                  onChange={(e) =>
                    updateOutageDraft(selectedOutage.id, { altWaterLocation: e.target.value })
                  }
                  placeholder="Место выдачи (например: у школы №12)"
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={draft.altWaterSchedule ?? ''}
                  onChange={(e) =>
                    updateOutageDraft(selectedOutage.id, { altWaterSchedule: e.target.value })
                  }
                  placeholder="Время / порядок выдачи (12:00–14:00)"
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={draft.altWaterConfirmedBy ?? ''}
                  onChange={(e) =>
                    updateOutageDraft(selectedOutage.id, { altWaterConfirmedBy: e.target.value })
                  }
                  placeholder="Кем подтверждено (служба подвоза)"
                  className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            )}
          </div>

          {currentVersion && (
            <label className="flex items-center gap-2 text-xs text-slate-700 pt-1">
              <input
                type="checkbox"
                checked={draft.important}
                onChange={(e) =>
                  updateOutageDraft(selectedOutage.id, { important: e.target.checked })
                }
              />
              <span>
                Отметить как «Важное изменение» (принудительно запросить новое подтверждение у всех
                семей)
              </span>
            </label>
          )}

          {/* Notification Preview before Publish */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
            <div className="text-xs font-bold uppercase text-slate-500">
              Предпросмотр сообщения (TJ / RU) перед публикацией V{preview.nextVersionNo}
            </div>
            <p className="text-xs text-slate-800 bg-white rounded-lg p-2.5 border border-slate-200">
              <strong>RU:</strong> {previewTexts.ru}
            </p>
            <p className="text-xs text-slate-800 bg-white rounded-lg p-2.5 border border-slate-200">
              <strong>TJ:</strong> {previewTexts.tj}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            {selectedOutage.type === 'emergency' && !selectedOutage.emergencyConfirmedByOperator ? (
              <button
                type="button"
                disabled={!validation.valid}
                onClick={() => {
                  const res = confirmEmergencyOutage(
                    selectedOutage.id,
                    draft.responsibleOperator || 'Дежурный оператор (демо)',
                  );
                  if (res.ok) {
                    setPublishFeedback(
                      `Авария подтверждена оператором! Экстренное оповещение V${res.versionNo} сформировано.`,
                    );
                  } else {
                    setPublishFeedback(res.error ?? 'Ошибка подтверждения');
                  }
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-rose-700 disabled:opacity-40"
              >
                <ShieldAlert className="h-4 w-4" />
                <span>Подтвердить аварию и оповестить V{preview.nextVersionNo}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!validation.valid}
                onClick={() => {
                  setConfirmAction('publish');
                  setConfirmOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-700 to-teal-600 px-5 py-2.5 text-sm font-bold text-white shadow-xs hover:opacity-95 disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
                <span>Опубликовать V{preview.nextVersionNo}</span>
              </button>
            )}

            {currentVersion && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setExtendDate(draft.restoreDate || draft.date);
                    setExtendTime(draft.restoreTime);
                    setExtendOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100"
                >
                  <Clock className="h-4 w-4" />
                  <span>Продлить срок</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOutageLifecycle(selectedOutage.id, 'in_progress')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2.5 text-sm font-semibold text-sky-900 hover:bg-sky-100"
                >
                  <span>Начался</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRestoreActualAt(formatDushanbeDateTime(new Date().toISOString()));
                    setRestoreOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
                >
                  <Droplets className="h-4 w-4" />
                  <span>Подтвердить восстановление</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOutageLifecycle(selectedOutage.id, 'closed')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <span>Закрыть</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction('cancel');
                    setConfirmOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800 hover:bg-rose-100"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Отменить</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* "Что изменится" Panel (FR-10) */}
        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5 space-y-4 h-fit">
          <h2 className="text-base font-extrabold text-sky-950">
            Что изменится (до публикации)
          </h2>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between border-b border-sky-200/70 pb-2">
              <span className="text-slate-600">Версия:</span>
              <span className="font-bold text-slate-900">
                {currentVersion ? `V${currentVersion.versionNo}` : 'Черновик'} → V
                {preview.nextVersionNo}
              </span>
            </div>

            <div className="flex justify-between border-b border-sky-200/70 pb-2">
              <span className="text-slate-600">Ревизия графика:</span>
              <span className="font-bold text-slate-900">
                {preview.scheduleChanged ? 'Изменится' : 'Сохранится (время то же)'}
              </span>
            </div>

            <div className="flex justify-between border-b border-sky-200/70 pb-2">
              <span className="text-slate-600">Всего получателей:</span>
              <span className="font-bold text-slate-900">{preview.totalActiveRecipients}</span>
            </div>

            <div className="flex justify-between border-b border-sky-200/70 pb-2">
              <span className="text-slate-600">Новых семей:</span>
              <span className="font-bold text-teal-800">{preview.newHouseholdIds.length}</span>
            </div>

            <div className="flex justify-between border-b border-sky-200/70 pb-2">
              <span className="text-slate-600">Устареет подтверждений:</span>
              <span className="font-bold text-amber-800">
                {preview.staleConfirmationHouseholdIds.length}
              </span>
            </div>

            <div className="flex justify-between border-b border-sky-200/70 pb-2">
              <span className="text-slate-600">Исключено семей:</span>
              <span className="font-bold text-rose-800">
                {preview.removedHouseholdIds.length}
                {preview.removedAlreadyNotifiedIds.length > 0 &&
                  ` (${preview.removedAlreadyNotifiedIds.length} сообщить об отмене)`}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-slate-600">Без проверенного канала:</span>
              <span className="font-bold text-rose-700">
                {preview.missingChannelHouseholdIds.length}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-white p-3 text-xs text-slate-600 border border-sky-100">
            {preview.scheduleChanged
              ? 'Время или дата изменены: прежние подтверждения получат метку «Устарело» и не войдут в охват новой версии.'
              : 'Время и дата не менялись: подтверждения прежних семей останутся действительными!'}
          </div>
        </div>
      </div>

      {/* Confirm Publish Modal */}
      <Modal
        open={confirmOpen}
        title={
          confirmAction === 'cancel'
            ? 'Подтвердить отмену отключения?'
            : `Опубликовать неизменяемую версию V${preview.nextVersionNo}?`
        }
        onClose={() => setConfirmOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700"
            >
              Отмена
            </button>
            <button
              type="button"
              onClick={handleConfirmPublish}
              className="rounded-xl bg-sky-700 px-4 py-2 text-sm font-bold text-white hover:bg-sky-800"
            >
              Подтвердить публикацию
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-700">
          Будет создана неизменяемая запись <strong>V{preview.nextVersionNo}</strong> для{' '}
          <strong>{preview.totalActiveRecipients}</strong> семей. Прошлые версии останутся в истории
          без изменений.
        </p>
      </Modal>

      {/* Add Street Modal */}
      <Modal
        open={newStreetOpen}
        title="Добавить новую улицу в справочник Душанбе"
        onClose={() => setNewStreetOpen(false)}
      >
        <form onSubmit={handleAddStreet} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Название улицы *
            </label>
            <input
              type="text"
              required
              value={newStreetName}
              onChange={(e) => setNewStreetName(e.target.value)}
              placeholder="Например: ул. Бухоро"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Район Душанбе</label>
            <select
              value={newStreetDistrict}
              onChange={(e) => setNewStreetDistrict(e.target.value as DistrictId)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {db.districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nameRu}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Махалля</label>
            <input
              type="text"
              value={newStreetMahalla}
              onChange={(e) => setNewStreetMahalla(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewStreetOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white"
            >
              Создать и выбрать
            </button>
          </div>
        </form>
      </Modal>

      {/* Extend Outage Modal */}
      <Modal
        open={extendOpen}
        title="Продлить срок отключения"
        onClose={() => setExtendOpen(false)}
      >
        <form onSubmit={handleExtendSubmit} className="space-y-4">
          <p className="text-xs text-slate-600">
            Будет создана новая версия уведомления с повторным оповещением. Прежняя версия
            сохранится в истории.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Новая дата окончания
              </label>
              <input
                type="text"
                required
                value={extendDate}
                onChange={(e) => setExtendDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Новое время окончания
              </label>
              <input
                type="text"
                required
                value={extendTime}
                onChange={(e) => setExtendTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Причина продления *
            </label>
            <input
              type="text"
              required
              value={extendReason}
              onChange={(e) => setExtendReason(e.target.value)}
              placeholder="Например: дополнительные сварочные работы"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setExtendOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Продлить и уведомить
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Restoration Modal */}
      <Modal
        open={restoreOpen}
        title="Подтвердить восстановление подачи воды"
        onClose={() => setRestoreOpen(false)}
      >
        <form onSubmit={handleRestoreSubmit} className="space-y-4">
          <p className="text-xs text-slate-600">
            Восстановление не устанавливается автоматически при истечении планового срока — его
            подтверждает уполномоченный сотрудник.
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Уполномоченный сотрудник *
            </label>
            <input
              type="text"
              required
              value={restoreBy}
              onChange={(e) => setRestoreBy(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Фактическое время восстановления *
            </label>
            <input
              type="text"
              required
              value={restoreActualAt}
              onChange={(e) => setRestoreActualAt(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Примечание (сообщения с места)
            </label>
            <input
              type="text"
              value={restoreNote}
              onChange={(e) => setRestoreNote(e.target.value)}
              placeholder="Давление в норме, подтверждено бригадой"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRestoreOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Подтвердить восстановление
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
