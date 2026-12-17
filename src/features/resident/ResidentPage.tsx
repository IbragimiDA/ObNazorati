import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  HelpCircle,
  Send,
  AlertTriangle,
  MessageSquare,
  RefreshCw,
  Droplets,
  Paperclip,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { getConfirmationStatus } from '../../domain/coverage';
import {
  AppealCategory,
  AppealStatus,
  DistrictId,
} from '../../domain/types';
import { StatusBadge } from '../../ui/StatusBadge';
import { formatDushanbeDateTime } from '../../domain/validation';
import { getUnreadCountForResident } from '../../domain/appeals';

const DRAFT_STORAGE_PREFIX = 'obnazorat_appeal_draft_';

interface LocalAppealDraft {
  clientRequestId: string;
  category: AppealCategory;
  districtId: DistrictId;
  streetId: string;
  address: string;
  description: string;
}

export const ResidentPage: React.FC = () => {
  const {
    db,
    lang,
    recordAcknowledgement,
    addQuestion,
    submitResidentAppeal,
    replyToAppeal,
    confirmAppealResolution,
    reopenAppeal,
    markAppealMessagesRead,
  } = useApp();

  const isTj = lang === 'tj';

  const [streetId, setStreetId] = useState(db.streets[0]?.id ?? 'rudaki');
  const householdsOnStreet = useMemo(
    () => db.households.filter((h) => h.active && h.streetId === streetId),
    [db.households, streetId],
  );
  const [householdId, setHouseholdId] = useState<string>('H-01');
  const [questionText, setQuestionText] = useState('');
  const [ackFeedback, setAckFeedback] = useState('');
  const [qFeedback, setQFeedback] = useState('');

  // Ensure selected householdId matches street
  const activeHousehold =
    householdsOnStreet.find((h) => h.id === householdId) ?? householdsOnStreet[0] ?? null;

  const selectedStreetObj = db.streets.find((s) => s.id === streetId);

  // Appeal form state
  const [appealDistrictId, setAppealDistrictId] = useState<DistrictId>(
    selectedStreetObj?.districtId ?? 'ismoili_somoni',
  );
  const [appealAddress, setAppealAddress] = useState<string>(
    activeHousehold ? `дом ${activeHousehold.house}` : 'дом 1',
  );
  const [appealCategory, setAppealCategory] = useState<AppealCategory>('no_water');
  const [appealDesc, setAppealDesc] = useState('');
  const [photoName, setPhotoName] = useState<string | undefined>(undefined);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [pendingClientReqId, setPendingClientReqId] = useState<string | null>(null);
  const [appealError, setAppealError] = useState<string>('');
  const [appealSuccess, setAppealSuccess] = useState<string>('');

  // Thread / reply state
  const [selectedAppealId, setSelectedAppealId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyError, setReplyError] = useState('');
  const [reopenReason, setReopenReason] = useState('');

  // Sync district & house when street or household changes
  useEffect(() => {
    if (selectedStreetObj) {
      setAppealDistrictId(selectedStreetObj.districtId);
    }
  }, [selectedStreetObj]);

  useEffect(() => {
    if (activeHousehold) {
      setAppealAddress(`дом ${activeHousehold.house}`);
      // Restore saved offline draft if present
      try {
        const raw = window.localStorage.getItem(`${DRAFT_STORAGE_PREFIX}${activeHousehold.id}`);
        if (raw) {
          const parsed = JSON.parse(raw) as LocalAppealDraft;
          if (parsed.description) {
            setAppealCategory(parsed.category);
            setAppealDistrictId(parsed.districtId);
            setAppealAddress(parsed.address);
            setAppealDesc(parsed.description);
            setPendingClientReqId(parsed.clientRequestId);
          }
        }
      } catch {
        // ignore storage errors
      }
    }
  }, [activeHousehold?.id]);

  // Find latest published version affecting this street
  const activeStreetVersions = useMemo(() => {
    return db.versions
      .filter((v) => v.streetIds.includes(streetId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [db.versions, streetId]);

  const latestVersionForStreet = activeStreetVersions[0] ?? null;
  const activeOutageForStreet = latestVersionForStreet
    ? db.outages.find((o) => o.id === latestVersionForStreet.outageId) ?? null
    : null;

  const myConfirmation = useMemo(() => {
    if (!latestVersionForStreet || !activeHousehold) return null;
    return getConfirmationStatus(
      activeHousehold.id,
      latestVersionForStreet,
      db.acknowledgements,
      db.versions,
    );
  }, [latestVersionForStreet, activeHousehold, db.acknowledgements, db.versions]);

  // Appeals strictly scoped to activeHousehold.id (privacy & role isolation!)
  const myAppeals = useMemo(() => {
    if (!activeHousehold) return [];
    return db.residentAppeals
      .filter((a) => a.householdId === activeHousehold.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [db.residentAppeals, activeHousehold]);

  const unreadRepliesCount = useMemo(
    () => (activeHousehold ? getUnreadCountForResident(db.residentAppeals, activeHousehold.id) : 0),
    [db.residentAppeals, activeHousehold],
  );

  const myLegacyQuestions = useMemo(() => {
    if (!activeHousehold) return [];
    return db.questions
      .filter((q) => q.householdId === activeHousehold.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [db.questions, activeHousehold]);

  const selectedAppeal = myAppeals.find((a) => a.id === selectedAppealId) ?? null;

  const handleConfirm = () => {
    if (!latestVersionForStreet || !activeHousehold) return;
    recordAcknowledgement({
      outageId: latestVersionForStreet.outageId,
      versionId: latestVersionForStreet.id,
      scheduleRev: latestVersionForStreet.scheduleRev,
      householdId: activeHousehold.id,
      answer: 'received',
      actor: `Житель ${activeHousehold.code} (демо)`,
    });
    setAckFeedback(
      isTj
        ? `Тасдиқ барои ${activeHousehold.code} (нусхаи V${latestVersionForStreet.versionNo}) сабт шуд!`
        : `Подтверждение для ${activeHousehold.code} по версии V${latestVersionForStreet.versionNo} сохранено!`,
    );
  };

  const handleSendQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!latestVersionForStreet || !activeHousehold || !questionText.trim()) return;
    addQuestion({
      outageId: latestVersionForStreet.outageId,
      versionId: latestVersionForStreet.id,
      householdId: activeHousehold.id,
      text: questionText.trim(),
    });
    setQuestionText('');
    setQFeedback(isTj ? 'Савол ба диспетчер фиристода шуд!' : 'Вопрос передан диспетчеру!');
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setPhotoName(undefined);
      setPhotoDataUrl(undefined);
      return;
    }
    setPhotoName(file.name);
    if (file.size <= 150 * 1024 && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotoDataUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setPhotoDataUrl(undefined);
    }
  };

  const submitAppealAttempt = (clientReqId: string) => {
    if (!activeHousehold) return;
    setAppealError('');
    setAppealSuccess('');

    const res = submitResidentAppeal({
      clientRequestId: clientReqId,
      householdId: activeHousehold.id,
      districtId: appealDistrictId,
      streetId,
      address: appealAddress,
      category: appealCategory,
      description: appealDesc,
      photoName,
      photoDataUrl,
    });

    if (!res.ok || !res.appeal) {
      // Save draft without excess PII for safe retry
      const draft: LocalAppealDraft = {
        clientRequestId: clientReqId,
        category: appealCategory,
        districtId: appealDistrictId,
        streetId,
        address: appealAddress,
        description: appealDesc,
      };
      try {
        window.localStorage.setItem(
          `${DRAFT_STORAGE_PREFIX}${activeHousehold.id}`,
          JSON.stringify(draft),
        );
      } catch {
        // ignore
      }
      setPendingClientReqId(clientReqId);
      setAppealError(
        res.error ??
          (isTj
            ? 'Хатои шабака. Лоиҳа нигоҳ дошта шуд, дубора кӯшиш кунед.'
            : 'Ошибка сети. Черновик сохранён, повторите отправку.'),
      );
      return;
    }

    // Clear draft on confirmed save
    try {
      window.localStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${activeHousehold.id}`);
    } catch {
      // ignore
    }
    setPendingClientReqId(null);
    setAppealDesc('');
    setPhotoName(undefined);
    setPhotoDataUrl(undefined);
    setSelectedAppealId(res.appeal.id);
    setAppealSuccess(
      isTj
        ? `Муроҷиат бо рақами ${res.appeal.ticketNumber} ба қайд гирифта шуд.`
        : `Обращение зарегистрировано под номером ${res.appeal.ticketNumber} и передано оператору района.`,
    );
  };

  const handleSubmitAppeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!appealDesc.trim() || !appealAddress.trim()) {
      setAppealError(
        isTj
          ? 'Лутфан суроға ва тавсифи мушкилотро ворид кунед.'
          : 'Укажите адрес и описание проблемы.',
      );
      return;
    }
    const reqId = pendingClientReqId || `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    submitAppealAttempt(reqId);
  };

  const handleRetryAppeal = () => {
    if (!pendingClientReqId) return;
    submitAppealAttempt(pendingClientReqId);
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAppeal || !activeHousehold || !replyText.trim()) return;
    setReplyError('');
    const res = replyToAppeal({
      appealId: selectedAppeal.id,
      senderRole: 'resident',
      senderLabel: `Житель ${activeHousehold.code}`,
      text: replyText,
    });
    if (!res.ok) {
      setReplyError(res.error ?? 'Ошибка отправки сообщения');
      return;
    }
    setReplyText('');
  };

  const categoryLabels: Record<AppealCategory, { ru: string; tj: string }> = {
    no_water: { ru: 'Отсутствие воды', tj: 'Набудани об' },
    low_pressure: { ru: 'Низкое давление', tj: 'Фишори паст' },
    leak: { ru: 'Утечка', tj: 'Шоридани об' },
    water_quality: { ru: 'Подозрение на ухудшение качества воды', tj: 'Гумони пастшавии сифати об' },
    notification_error: { ru: 'Ошибка уведомления', tj: 'Хатои огоҳинома' },
    other: { ru: 'Другое', tj: 'Дигар' },
  };

  const statusLabels: Record<AppealStatus, { ru: string; tj: string; variant: 'info' | 'warning' | 'teal' | 'success' | 'danger' }> = {
    registered: { ru: 'Зарегистрировано', tj: 'Ба қайд гирифта шуд', variant: 'info' },
    in_progress: { ru: 'Принято в работу', tj: 'Ба кор қабул шуд', variant: 'warning' },
    awaiting_clarification: { ru: 'Ожидает уточнения', tj: 'Интизори дақиқкунӣ', variant: 'warning' },
    solution_sent: { ru: 'Решение направлено', tj: 'Ҳал пешниҳод шуд', variant: 'teal' },
    closed: { ru: 'Закрыто', tj: 'Пӯшида шуд', variant: 'success' },
    reopened: { ru: 'Повторно открыто', tj: 'Аз нав кушода шуд', variant: 'danger' },
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          {isTj ? 'Қатъи об ва муроҷиатҳо (кабинети сокин)' : 'Отключения воды и обращения'}
        </h1>
        <p className="text-sm text-slate-600">
          {isTj
            ? 'Кӯча ва рамзи таълимии оиларо интихоб кунед. Шумо танҳо муроҷиатҳои худро мебинед.'
            : 'Выберите улицу и учебный код семьи. На публичном экране не отображаются телефоны и переписка других жителей.'}
        </p>
      </div>

      {/* Street & Household Selector */}
      <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-xs grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {isTj ? 'Кӯчаи шумо' : 'Ваша улица'}
          </label>
          <select
            value={streetId}
            onChange={(e) => {
              setStreetId(e.target.value);
              setAckFeedback('');
              setQFeedback('');
              setSelectedAppealId(null);
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            {db.streets.map((s) => (
              <option key={s.id} value={s.id}>
                {isTj ? `кӯч. ${s.nameTj}` : `ул. ${s.nameRu}`}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            {isTj ? 'Рамзи таълимии хонавода' : 'Учебный код домохозяйства'}
          </label>
          <select
            value={activeHousehold?.id ?? ''}
            onChange={(e) => {
              setHouseholdId(e.target.value);
              setAckFeedback('');
              setSelectedAppealId(null);
              setAppealError('');
              setAppealSuccess('');
            }}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            {householdsOnStreet.map((h) => (
              <option key={h.id} value={h.id}>
                {h.code} ({isTj ? 'хонаи' : 'дом'} {h.house})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Active Schedule Card */}
      {!latestVersionForStreet ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
          {isTj
            ? 'Дар кӯчаи интихобшуда ҳоло қатъи об эълон нашудааст.'
            : 'На выбранной улице сейчас нет опубликованных отключений воды.'}
        </div>
      ) : (
        <div className="rounded-2xl border border-teal-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <StatusBadge variant="teal">
                {isTj ? `Нусхаи актуалӣ V${latestVersionForStreet.versionNo}` : `Актуальная версия V${latestVersionForStreet.versionNo}`}
              </StatusBadge>
              <h2 className="text-xl font-extrabold text-slate-900 mt-2">
                {latestVersionForStreet.date}, {latestVersionForStreet.startTime}–
                {latestVersionForStreet.restoreDate &&
                latestVersionForStreet.restoreDate !== latestVersionForStreet.date
                  ? `${latestVersionForStreet.restoreDate} `
                  : ''}
                {latestVersionForStreet.restoreTime}
              </h2>
              <p className="text-xs text-slate-500">
                {isTj ? 'Сабаб' : 'Причина'}: {latestVersionForStreet.reason} •{' '}
                {isTj ? 'Тамос' : 'Контакт'}: {latestVersionForStreet.dispatchContact}
              </p>
            </div>

            {myConfirmation && (
              <StatusBadge
                variant={
                  myConfirmation.status === 'confirmed'
                    ? 'success'
                    : myConfirmation.status === 'stale'
                      ? 'warning'
                      : 'info'
                }
              >
                {myConfirmation.status === 'confirmed'
                  ? isTj
                    ? `Шумо V${latestVersionForStreet.versionNo}-ро тасдиқ кардед`
                    : `Вы подтвердили V${latestVersionForStreet.versionNo}`
                  : myConfirmation.status === 'stale'
                    ? isTj
                      ? `Ҷадвал тағйир ёфт! Ҷавоби пешина ба V${myConfirmation.staleVersionNo} буд`
                      : `График изменился! Прошлый ответ был к V${myConfirmation.staleVersionNo}`
                    : isTj
                      ? 'Тасдиқи шумо интизор аст'
                      : 'Ожидается ваше подтверждение'}
              </StatusBadge>
            )}
          </div>

          <div className="rounded-xl bg-sky-50/70 border border-sky-100 p-4 text-sm text-slate-800 leading-relaxed">
            {isTj ? latestVersionForStreet.texts.tj : latestVersionForStreet.texts.ru}
          </div>

          {/* Confirmed Alternative Water Supply ONLY if confirmed by services */}
          {activeOutageForStreet?.draft.altWaterConfirmed &&
            activeOutageForStreet.draft.altWaterLocation && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950 flex items-start gap-2">
                <Droplets className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">
                    {isTj
                      ? 'Обтаъминкунии алтернативӣ (тасдиқшуда):'
                      : 'Подтверждённое альтернативное водоснабжение:'}
                  </div>
                  <div>
                    {activeOutageForStreet.draft.altWaterLocation}
                    {activeOutageForStreet.draft.altWaterSchedule
                      ? ` • ${activeOutageForStreet.draft.altWaterSchedule}`
                      : ''}
                    {activeOutageForStreet.draft.altWaterConfirmedBy
                      ? ` (${activeOutageForStreet.draft.altWaterConfirmedBy})`
                      : ''}
                  </div>
                </div>
              </div>
            )}

          {ackFeedback && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-900">
              {ackFeedback}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={!activeHousehold || myConfirmation?.status === 'confirmed'}
              onClick={handleConfirm}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {myConfirmation?.status === 'confirmed'
                  ? isTj
                    ? `Тасдиқ шуд (V${latestVersionForStreet.versionNo})`
                    : `Подтверждено (V${latestVersionForStreet.versionNo})`
                  : isTj
                    ? 'Тасдиқ кардани гирифтани ҷадвал'
                    : 'Подтвердить получение актуального графика'}
              </span>
            </button>
          </div>

          {/* Ask a Quick Question */}
          <form onSubmit={handleSendQuestion} className="border-t border-slate-100 pt-4 space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <HelpCircle className="h-4 w-4 text-sky-700" />
              <span>{isTj ? 'Ба диспетчер савол додан' : 'Быстрый вопрос по отключению'}</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                placeholder={isTj ? 'Масалан: Обкашонӣ мешавад?' : 'Например: Будет ли подвоз воды?'}
                className="flex-1 min-w-[200px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800"
              >
                <Send className="h-4 w-4" />
                <span>{isTj ? 'Фиристодан' : 'Отправить вопрос'}</span>
              </button>
            </div>
            {qFeedback && <p className="text-xs font-semibold text-teal-700">{qFeedback}</p>}
          </form>
        </div>
      )}

      {/* Submit Appeal (Addendum Section 4: Two-Way Resident-Operator Flow) */}
      <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <AlertTriangle className="h-5 w-5 text-amber-600" />
          <span>
            {isTj
              ? 'Фиристодани муроҷиат дар бораи мушкилоти об'
              : 'Создать обращение о проблеме с водоснабжением'}
          </span>
        </div>

        <form onSubmit={handleSubmitAppeal} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isTj ? 'Категория' : 'Категория проблемы *'}
            </label>
            <select
              value={appealCategory}
              onChange={(e) => setAppealCategory(e.target.value as AppealCategory)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {(Object.keys(categoryLabels) as AppealCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {isTj ? categoryLabels[cat].tj : categoryLabels[cat].ru}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isTj ? 'Ноҳия' : 'Район *'}
            </label>
            <select
              value={appealDistrictId}
              onChange={(e) => setAppealDistrictId(e.target.value as DistrictId)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {db.districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {isTj ? d.nameTj : d.nameRu}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isTj ? 'Суроға / хона' : 'Адрес / номер дома *'}
            </label>
            <input
              type="text"
              value={appealAddress}
              onChange={(e) => setAppealAddress(e.target.value)}
              placeholder="дом 5, кв. 12"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isTj ? 'Тавсифи мушкилот' : 'Описание проблемы *'}
            </label>
            <input
              type="text"
              value={appealDesc}
              onChange={(e) => setAppealDesc(e.target.value)}
              placeholder={
                isTj ? 'Мушкилотро муфассал нависед...' : 'Опишите проблему подробно...'
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isTj ? 'Акс (ихтиёрӣ)' : 'Фото (необязательно)'}
            </label>
            <label className="flex items-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600 cursor-pointer hover:bg-slate-50">
              <Paperclip className="h-4 w-4 shrink-0" />
              <span className="truncate">{photoName || (isTj ? 'Интихоби файл' : 'Прикрепить фото')}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>
          </div>

          {appealCategory === 'water_quality' && (
            <div className="sm:col-span-2 lg:col-span-3 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              {isTj
                ? 'Эзоҳ: Шикояти сокин дар бораи сифати об таҳлили лабораторӣ ҳисоб намешавад. Маълумот ба хадамоти масъул фиристода мешавад.'
                : 'Важно: жалоба о качестве воды не является лабораторным заключением о безопасности. Информация будет передана в ответственные службы для проверки.'}
            </div>
          )}

          <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              {isTj
                ? `Соҳиби муроҷиат: ${activeHousehold?.code ?? '—'}`
                : `Владелец обращения: ${activeHousehold?.code ?? '—'} (другие жители не увидят вашу переписку)`}
            </span>
            <div className="flex items-center gap-2">
              {pendingClientReqId && (
                <button
                  type="button"
                  onClick={handleRetryAppeal}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-800 hover:bg-rose-100"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>{isTj ? 'Аз нав фиристодан' : 'Повторить отправку'}</span>
                </button>
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
              >
                <Send className="h-4 w-4" />
                <span>{isTj ? 'Фиристодани муроҷиат' : 'Отправить обращение'}</span>
              </button>
            </div>
          </div>
        </form>

        {appealError && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-900">
            {appealError}
          </div>
        )}
        {appealSuccess && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
            {appealSuccess}
          </div>
        )}
      </div>

      {/* Personal History of Appeals & Two-Way Chat */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-sky-700" />
            <h3 className="text-base font-bold text-slate-900">
              {isTj
                ? `Муроҷиатҳо ва мукотибаи ман (${activeHousehold?.code ?? '—'})`
                : `Мои обращения и переписка (${activeHousehold?.code ?? '—'})`}
            </h3>
          </div>
          {unreadRepliesCount > 0 && (
            <StatusBadge variant="danger">
              {isTj ? `Нахонда: ${unreadRepliesCount}` : `Новых ответов: ${unreadRepliesCount}`}
            </StatusBadge>
          )}
        </div>

        {myAppeals.length === 0 ? (
          <p className="text-sm text-slate-500">
            {isTj
              ? 'Шумо ҳоло ягон муроҷиат нафиристодаед.'
              : 'У выбранного домохозяйства пока нет обращений.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              {myAppeals.map((a) => {
                const unread = a.messages.filter(
                  (m) => m.senderRole === 'operator' && !m.readByResident,
                ).length;
                const stInfo = statusLabels[a.status];
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setSelectedAppealId(a.id);
                      markAppealMessagesRead(a.id, 'resident');
                    }}
                    className={`w-full text-left rounded-xl border p-3 transition ${
                      selectedAppealId === a.id
                        ? 'border-sky-500 bg-sky-50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900">
                        {a.ticketNumber}
                      </span>
                      <StatusBadge variant={stInfo.variant}>
                        {isTj ? stInfo.tj : stInfo.ru}
                      </StatusBadge>
                    </div>
                    <div className="text-xs font-semibold text-slate-700 mt-1">
                      {isTj ? categoryLabels[a.category].tj : categoryLabels[a.category].ru}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {a.description}
                    </div>
                    {unread > 0 && (
                      <div className="mt-1 text-[11px] font-bold text-rose-600">
                        {isTj ? `Ҷавоби нав (${unread})` : `Новый ответ оператора (${unread})`}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-2">
              {!selectedAppeal ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  {isTj
                    ? 'Барои дидани мукотиба муроҷиатро интихоб кунед.'
                    : 'Выберите обращение слева, чтобы увидеть ответы оператора и историю статусов.'}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-extrabold text-slate-900">
                        {selectedAppeal.ticketNumber}
                      </span>{' '}
                      <span className="text-xs text-slate-500">
                        • {selectedAppeal.address} • {formatDushanbeDateTime(selectedAppeal.createdAt)}
                      </span>
                    </div>
                    <StatusBadge variant={statusLabels[selectedAppeal.status].variant}>
                      {isTj
                        ? statusLabels[selectedAppeal.status].tj
                        : statusLabels[selectedAppeal.status].ru}
                    </StatusBadge>
                  </div>

                  {selectedAppeal.photoName && (
                    <div className="text-xs text-slate-600">
                      📎 {selectedAppeal.photoName}
                      {selectedAppeal.photoDataUrl && (
                        <img
                          src={selectedAppeal.photoDataUrl}
                          alt={selectedAppeal.photoName}
                          className="mt-2 max-h-36 rounded-lg border border-slate-200"
                        />
                      )}
                    </div>
                  )}

                  {/* Message Thread */}
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {selectedAppeal.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl p-3 text-xs ${
                          m.senderRole === 'operator'
                            ? 'bg-sky-100/80 border border-sky-200 text-sky-950 ml-4'
                            : 'bg-white border border-slate-200 text-slate-800 mr-4'
                        }`}
                      >
                        <div className="flex justify-between gap-2 font-bold mb-1">
                          <span>{m.senderLabel}</span>
                          <span className="font-normal text-[11px] text-slate-500">
                            {formatDushanbeDateTime(m.createdAt)}
                          </span>
                        </div>
                        <div>{m.text}</div>
                      </div>
                    ))}
                  </div>

                  {/* Resident Actions: Reply, Confirm Resolution, Reopen */}
                  {selectedAppeal.status !== 'closed' && (
                    <form onSubmit={handleSendReply} className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={
                          isTj
                            ? 'Маълумотро дақиқ кунед...'
                            : 'Уточнить информацию для оператора...'
                        }
                        className="flex-1 min-w-[200px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 rounded-xl bg-sky-700 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-800"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>{isTj ? 'Фиристодан' : 'Отправить'}</span>
                      </button>
                    </form>
                  )}
                  {replyError && <p className="text-xs text-rose-600">{replyError}</p>}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
                    {selectedAppeal.status !== 'closed' && activeHousehold && (
                      <button
                        type="button"
                        onClick={() => confirmAppealResolution(selectedAppeal.id, activeHousehold.id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>
                          {isTj ? 'Ҳал шуд — тасдиқ кардан' : 'Подтвердить решение проблемы'}
                        </span>
                      </button>
                    )}

                    {(selectedAppeal.status === 'closed' ||
                      selectedAppeal.status === 'solution_sent') &&
                      activeHousehold && (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={reopenReason}
                            onChange={(e) => setReopenReason(e.target.value)}
                            placeholder={
                              isTj ? 'Сабаби аз нав кушодан...' : 'Причина повторного открытия...'
                            }
                            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              reopenAppeal(
                                selectedAppeal.id,
                                activeHousehold.id,
                                reopenReason || 'Проблема сохраняется',
                              );
                              setReopenReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>{isTj ? 'Аз нав кушодан' : 'Повторно открыть'}</span>
                          </button>
                        </div>
                      )}
                  </div>

                  {/* Status History */}
                  <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-200">
                    <div className="font-bold text-slate-700 mb-1">
                      {isTj ? 'Таърихи тағйири вазъият:' : 'История статусов:'}
                    </div>
                    <ul className="space-y-0.5">
                      {selectedAppeal.statusHistory.map((h) => (
                        <li key={h.id}>
                          {formatDushanbeDateTime(h.at)} —{' '}
                          <strong>{isTj ? statusLabels[h.toStatus].tj : statusLabels[h.toStatus].ru}</strong>{' '}
                          ({h.actor}){h.note ? `: ${h.note}` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Legacy Outage Questions for this Household (so answers from QuestionsPage are also visible!) */}
      {myLegacyQuestions.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-2">
          <h3 className="text-sm font-bold text-slate-900">
            {isTj ? 'Саволҳои ман оид ба қатъи об' : 'Мои быстрые вопросы по отключениям'}
          </h3>
          <div className="space-y-2">
            {myLegacyQuestions.map((q) => (
              <div key={q.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-800">{q.text}</span>
                  <span className="text-slate-500">{formatDushanbeDateTime(q.createdAt)}</span>
                </div>
                {q.answer && (
                  <div className="rounded-lg bg-sky-50 border border-sky-100 p-2 text-sky-950">
                    <strong>{isTj ? 'Ҷавоби диспетчер:' : 'Ответ диспетчера:'}</strong> {q.answer}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* History for this street */}
      {activeStreetVersions.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-2">
          <h3 className="text-sm font-bold text-slate-900">
            {isTj ? 'Таърихи паёмҳо дар ин кӯча' : 'История сообщений по улице'}
          </h3>
          <ul className="divide-y divide-slate-100 text-xs">
            {activeStreetVersions.map((v) => (
              <li key={v.id} className="py-2 flex flex-wrap justify-between gap-2">
                <span>
                  <strong>V{v.versionNo}</strong> ({v.date}, {v.startTime}–
                  {v.restoreDate && v.restoreDate !== v.date ? `${v.restoreDate} ` : ''}
                  {v.restoreTime}) — {v.reason}
                </span>
                <span className="text-slate-500">{formatDushanbeDateTime(v.createdAt)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
