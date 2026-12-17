import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Layers,
  MessageSquare,
  Plus,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import {
  AppealCategory,
  AppealStatus,
  DistrictId,
  QuestionStatus,
  ResidentAppeal,
} from '../../domain/types';
import { StatusBadge } from '../../ui/StatusBadge';
import { formatDushanbeDateTime } from '../../domain/validation';
import {
  APPEAL_STATUS_ORDER,
  computeAppealAnalytics,
  groupAppealsByIncidentOrStreet,
  isAppealOverdue,
} from '../../domain/appeals';

export const QuestionsPage: React.FC = () => {
  const {
    db,
    lang,
    selectedOutage,
    currentVersion,
    addQuestion,
    updateQuestion,
    replyToAppeal,
    updateAppealStatus,
    markAppealMessagesRead,
    setAppealOverdueHours,
  } = useApp();

  const isTj = lang === 'tj';

  // Appeals filters
  const [districtFilter, setDistrictFilter] = useState<'all' | DistrictId>('all');
  const [appealStatusFilter, setAppealStatusFilter] = useState<'all' | 'follow_up' | AppealStatus>('all');
  const [groupByIncident, setGroupByIncident] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [closureDrafts, setClosureDrafts] = useState<Record<string, string>>({});
  const [replyErrorMap, setReplyErrorMap] = useState<Record<string, string>>({});

  // Legacy FR-09 questions state
  const [statusFilter, setStatusFilter] = useState<'all' | QuestionStatus>('all');
  const [newHouseholdId, setNewHouseholdId] = useState('H-06');
  const [newText, setNewText] = useState('');

  const filteredAppeals = useMemo(() => {
    const priorityRank = { high: 0, medium: 1, normal: 2 };
    return db.residentAppeals
      .filter((a) => {
        if (districtFilter !== 'all' && a.districtId !== districtFilter) return false;
        if (appealStatusFilter === 'follow_up') {
          return (
            a.status === 'awaiting_clarification' ||
            (a.status === 'solution_sent' && !a.residentConfirmed)
          );
        }
        if (appealStatusFilter !== 'all' && a.status !== appealStatusFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const pDiff = priorityRank[a.priority] - priorityRank[b.priority];
        if (pDiff !== 0) return pDiff;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [db.residentAppeals, districtFilter, appealStatusFilter]);

  const analytics = useMemo(
    () => computeAppealAnalytics(db.residentAppeals),
    [db.residentAppeals],
  );

  const groupedAppeals = useMemo(
    () => groupAppealsByIncidentOrStreet(filteredAppeals, db.streets, db.outages),
    [filteredAppeals, db.streets, db.outages],
  );

  const outageQuestions = db.questions.filter((q) => {
    if (q.outageId !== selectedOutage.id) return false;
    if (statusFilter !== 'all' && q.status !== statusFilter) return false;
    return true;
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) return;
    addQuestion({
      outageId: selectedOutage.id,
      versionId: currentVersion?.id ?? 'draft',
      householdId: newHouseholdId,
      text: newText.trim(),
    });
    setNewText('');
  };

  const handleSendOperatorReply = (appeal: ResidentAppeal) => {
    const text = (replyDrafts[appeal.id] ?? '').trim();
    if (!text) return;
    const district = db.districts.find((d) => d.id === appeal.districtId);
    const res = replyToAppeal({
      appealId: appeal.id,
      senderRole: 'operator',
      senderLabel: appeal.assignee?.trim() || `Оператор (${district?.nameRu ?? appeal.districtId})`,
      text,
    });
    if (!res.ok) {
      setReplyErrorMap((prev) => ({ ...prev, [appeal.id]: res.error ?? 'Ошибка отправки' }));
      return;
    }
    setReplyErrorMap((prev) => ({ ...prev, [appeal.id]: '' }));
    setReplyDrafts((prev) => ({ ...prev, [appeal.id]: '' }));
    markAppealMessagesRead(appeal.id, 'operator');
  };

  const categoryLabels: Record<AppealCategory, { ru: string; tj: string }> = {
    no_water: { ru: 'Отсутствие воды', tj: 'Набудани об' },
    low_pressure: { ru: 'Низкое давление', tj: 'Фишори паст' },
    leak: { ru: 'Утечка', tj: 'Шоридани об' },
    water_quality: { ru: 'Качество воды', tj: 'Сифати об' },
    notification_error: { ru: 'Ошибка уведомления', tj: 'Хатои огоҳинома' },
    other: { ru: 'Другое', tj: 'Дигар' },
  };

  const statusLabels: Record<
    AppealStatus,
    { ru: string; tj: string; variant: 'info' | 'warning' | 'teal' | 'success' | 'danger' }
  > = {
    registered: { ru: 'Зарегистрировано', tj: 'Ба қайд гирифта шуд', variant: 'info' },
    in_progress: { ru: 'Принято в работу', tj: 'Ба кор қабул шуд', variant: 'warning' },
    awaiting_clarification: { ru: 'Ожидает уточнения', tj: 'Интизори дақиқкунӣ', variant: 'warning' },
    solution_sent: { ru: 'Решение направлено', tj: 'Ҳал пешниҳод шуд', variant: 'teal' },
    closed: { ru: 'Закрыто', tj: 'Пӯшида шуд', variant: 'success' },
    reopened: { ru: 'Повторно открыто', tj: 'Аз нав кушода шуд', variant: 'danger' },
  };

  const renderAppealCard = (appeal: ResidentAppeal) => {
    const street = db.streets.find((s) => s.id === appeal.streetId);
    const district = db.districts.find((d) => d.id === appeal.districtId);
    const unreadFromResident = appeal.messages.filter(
      (m) => m.senderRole === 'resident' && !m.readByOperator,
    ).length;
    const overdue = isAppealOverdue(appeal, db.appealOverdueHours);
    const stInfo = statusLabels[appeal.status];

    return (
      <div
        key={appeal.id}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
        onClick={() => {
          if (unreadFromResident > 0) markAppealMessagesRead(appeal.id, 'operator');
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-extrabold text-slate-900">{appeal.ticketNumber}</span>
            <StatusBadge
              variant={
                appeal.priority === 'high'
                  ? 'danger'
                  : appeal.priority === 'medium'
                    ? 'warning'
                    : 'neutral'
              }
            >
              {appeal.priority === 'high'
                ? isTj
                  ? 'Афзалияти баланд'
                  : 'Высокий приоритет'
                : appeal.priority === 'medium'
                  ? isTj
                    ? 'Афзалияти миёна'
                    : 'Средний приоритет'
                  : isTj
                    ? 'Муқаррарӣ'
                    : 'Обычный'}
            </StatusBadge>
            <StatusBadge variant="info">
              {isTj ? categoryLabels[appeal.category].tj : categoryLabels[appeal.category].ru}
            </StatusBadge>
            {unreadFromResident > 0 && (
              <StatusBadge variant="danger">
                {isTj ? `Паёми нав аз сокин: ${unreadFromResident}` : `Новых от жителя: ${unreadFromResident}`}
              </StatusBadge>
            )}
            {overdue && (
              <StatusBadge variant="warning">
                <Clock className="h-3 w-3" />
                <span>
                  {isTj ? `Коркард нашуд >${db.appealOverdueHours} соат` : `Не обработано >${db.appealOverdueHours}ч`}
                </span>
              </StatusBadge>
            )}
          </div>

          <StatusBadge variant={stInfo.variant}>
            {isTj ? stInfo.tj : stInfo.ru}
          </StatusBadge>
        </div>

        <div className="text-xs text-slate-600">
          {isTj ? 'Ноҳия:' : 'Район:'}{' '}
          <strong>{isTj ? district?.nameTj : district?.nameRu}</strong> •{' '}
          {isTj ? 'кӯч.' : 'ул.'} {isTj ? street?.nameTj : street?.nameRu}, {appeal.address} •{' '}
          {isTj ? 'Оила:' : 'Семья:'} <strong>{appeal.householdId}</strong> •{' '}
          {formatDushanbeDateTime(appeal.createdAt)}
        </div>

        {appeal.category === 'water_quality' && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-950 flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              {isTj
                ? 'Дар асоси як шикоят хулоса оид ба бехатарии об надиҳед. Маълумотро ба озмоишгоҳ / хадамоти сифати об фиристед.'
                : 'Не выдавать заключение о безопасности воды на основе одной жалобы. Передайте в лабораторию / службу качества воды.'}
            </span>
          </div>
        )}

        {/* Messages thread */}
        <div className="space-y-1.5 bg-slate-50 rounded-xl p-3 border border-slate-100 max-h-52 overflow-y-auto">
          {appeal.messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-lg p-2 text-xs ${
                m.senderRole === 'operator'
                  ? 'bg-sky-100 text-sky-950 ml-4'
                  : 'bg-white border border-slate-200 text-slate-900 mr-4'
              }`}
            >
              <div className="flex justify-between font-bold text-[11px] mb-0.5">
                <span>{m.senderLabel}</span>
                <span className="font-normal text-slate-500">
                  {formatDushanbeDateTime(m.createdAt)}
                </span>
              </div>
              <div>{m.text}</div>
            </div>
          ))}
        </div>

        {/* Assignment & Incident Link */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              {isTj ? 'Оператори масъул' : 'Ответственный оператор'}
            </label>
            <input
              type="text"
              value={appeal.assignee ?? ''}
              onChange={(e) =>
                updateAppealStatus({
                  appealId: appeal.id,
                  status: appeal.status,
                  actor: 'Диспетчер (демо)',
                  assignee: e.target.value,
                })
              }
              placeholder={isTj ? 'Оператор / даста' : 'Оператор / бригада'}
              className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              {isTj ? 'Пайваст ба қатъи об' : 'Связать с отключением'}
            </label>
            <select
              value={appeal.linkedOutageId ?? ''}
              onChange={(e) =>
                updateAppealStatus({
                  appealId: appeal.id,
                  status: appeal.status,
                  actor: 'Диспетчер (демо)',
                  linkedOutageId: e.target.value,
                })
              }
              className="w-full rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="">{isTj ? '— Пайваст нест —' : '— Не связано —'}</option>
              {db.outages.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              {isTj
                ? 'Асоси пӯшидан (бе тасдиқи сокин)'
                : 'Основание закрытия (если без подтв. жителя)'}
            </label>
            <input
              type="text"
              value={closureDrafts[appeal.id] ?? appeal.closureReason ?? ''}
              onChange={(e) =>
                setClosureDrafts((prev) => ({ ...prev, [appeal.id]: e.target.value }))
              }
              placeholder={
                isTj ? 'Корҳо иҷро шуданд / ҳодиса пӯшида шуд' : 'Работы выполнены / инцидент закрыт'
              }
              className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs"
            />
          </div>
        </div>

        {/* Reply to Resident */}
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={replyDrafts[appeal.id] ?? ''}
            onChange={(e) =>
              setReplyDrafts((prev) => ({ ...prev, [appeal.id]: e.target.value }))
            }
            placeholder={
              isTj
                ? 'Навиштани ҷавоб ба сокин (дар таърихи шахсии ӯ нигоҳ дошта мешавад)...'
                : 'Написать ответ жителю (поступит в его личную историю)...'
            }
            className="flex-1 min-w-[220px] rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={() => handleSendOperatorReply(appeal)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isTj ? 'Фиристодани ҷавоб' : 'Отправить ответ'}</span>
          </button>
        </div>
        {replyErrorMap[appeal.id] && (
          <p className="text-xs text-rose-600">{replyErrorMap[appeal.id]}</p>
        )}

        {/* Status transitions */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {APPEAL_STATUS_ORDER.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() =>
                updateAppealStatus({
                  appealId: appeal.id,
                  status: st,
                  actor: appeal.assignee?.trim() || 'Оператор (демо)',
                  closureReason:
                    st === 'closed'
                      ? closureDrafts[appeal.id] || appeal.closureReason || 'Закрыто оператором'
                      : undefined,
                })
              }
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold border ${
                appeal.status === st
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isTj ? statusLabels[st].tj : statusLabels[st].ru}
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          {isTj ? 'Муроҷиатҳо ва саволҳои сокинон' : 'Обращения и вопросы жителей (Связь с жителями)'}
        </h1>
        <p className="text-sm text-slate-600">
          {isTj
            ? 'Коркарди дуҷонибаи муроҷиатҳо аз рӯи ноҳияҳо, гурӯҳбандӣ ва назорати иҷро.'
            : 'Двусторонний обмен сообщениями между жителями и операторами районов Душанбе с историей статусов и контролем сроков.'}
        </p>
      </div>

      {/* Appeals Analytics Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="text-[11px] text-slate-500">
            {isTj ? 'Ҳамаи муроҷиатҳо' : 'Всего обращений'}
          </div>
          <div className="text-xl font-extrabold text-slate-900">{analytics.total}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="text-[11px] text-slate-500">{isTj ? 'Кушода' : 'Открытых'}</div>
          <div className="text-xl font-extrabold text-amber-700">{analytics.openCount}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="text-[11px] text-slate-500">
            {isTj ? 'Тамоси такрорӣ' : 'Повторная связь'}
          </div>
          <div className="text-xl font-extrabold text-rose-700">
            {analytics.needingFollowUpCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="text-[11px] text-slate-500">
            {isTj ? 'Миёнаи ҷавоби аввал' : 'Сред. первый ответ'}
          </div>
          <div className="text-xl font-extrabold text-sky-700">
            {analytics.avgFirstResponseMinutes !== null
              ? `${analytics.avgFirstResponseMinutes} ${isTj ? 'дақ' : 'мин'}`
              : '—'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <div className="text-[11px] text-slate-500">
            {isTj ? 'Пӯшида / Аз нав' : 'Закрыто / Повторно'}
          </div>
          <div className="text-sm font-extrabold text-slate-900 mt-1">
            {analytics.closedPercent !== null ? `${analytics.closedPercent}%` : '—'} /{' '}
            {analytics.reopenedPercent !== null ? `${analytics.reopenedPercent}%` : '—'}
          </div>
        </div>
      </div>

      {/* Filters & Controls */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value as 'all' | DistrictId)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
            >
              <option value="all">{isTj ? 'Ҳамаи 4 ноҳияи Душанбе' : 'Все 4 района Душанбе'}</option>
              {db.districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {isTj ? d.nameTj : d.nameRu}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setGroupByIncident((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold border ${
                groupByIncident
                  ? 'border-sky-600 bg-sky-50 text-sky-900'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>
                {isTj ? 'Гурӯҳбандӣ аз рӯи ҳодиса / кӯча' : 'Группировать по инциденту / улице'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span>
              {isTj
                ? 'Ёдраскунӣ барои коркарднашуда (соат, кафолат нест):'
                : 'Напоминание о необработанном (ч, не гарантия):'}
            </span>
            <input
              type="number"
              min={0.5}
              step={0.5}
              value={db.appealOverdueHours}
              onChange={(e) => setAppealOverdueHours(Number(e.target.value) || 2)}
              className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setAppealStatusFilter('all')}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              appealStatusFilter === 'all'
                ? 'bg-sky-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            {isTj ? `Ҳама (${db.residentAppeals.length})` : `Все (${db.residentAppeals.length})`}
          </button>
          <button
            type="button"
            onClick={() => setAppealStatusFilter('follow_up')}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              appealStatusFilter === 'follow_up'
                ? 'bg-rose-700 text-white'
                : 'border border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {isTj
              ? `Тамоси такрорӣ лозим (${analytics.needingFollowUpCount})`
              : `Требуют повторной связи (${analytics.needingFollowUpCount})`}
          </button>
          {APPEAL_STATUS_ORDER.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setAppealStatusFilter(st)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                appealStatusFilter === st
                  ? 'bg-sky-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700'
              }`}
            >
              {isTj ? statusLabels[st].tj : statusLabels[st].ru}
            </button>
          ))}
        </div>
      </div>

      {/* Appeals List */}
      {filteredAppeals.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          <AlertTriangle className="h-8 w-8 mx-auto text-slate-300 mb-2" />
          Обращений по выбранному фильтру пока нет. Житель может создать обращение на вкладке
          «Отключения для жителя».
        </div>
      ) : groupByIncident ? (
        <div className="space-y-4">
          {groupedAppeals.map((group) => (
            <div key={group.key} className="rounded-2xl border border-sky-200 bg-sky-50/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-sky-950">{group.label}</span>
                <StatusBadge variant="info">{group.appeals.length} обращ.</StatusBadge>
              </div>
              <div className="space-y-3">{group.appeals.map(renderAppealCard)}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">{filteredAppeals.map(renderAppealCard)}</div>
      )}

      {/* Legacy FR-09 Quick Outage Questions */}
      <div className="border-t border-slate-200 pt-6 space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            Быстрые вопросы по отключению «{selectedOutage.title}»
          </h2>
          <p className="text-xs text-slate-600">
            Закрытие вопроса снимает причину «открытый вопрос» в очереди повторных контактов.
          </p>
        </div>

        <form
          onSubmit={handleAdd}
          className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-end gap-3 shadow-xs"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Семья</label>
            <select
              value={newHouseholdId}
              onChange={(e) => setNewHouseholdId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {db.households.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.code}
                </option>
              ))}
            </select>
          </div>
          <div className="flex-1 min-w-[220px]">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Текст вопроса</label>
            <input
              type="text"
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Введите вопрос от жителя..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800"
          >
            <Plus className="h-4 w-4" />
            <span>Добавить вопрос</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {(['all', 'new', 'in_progress', 'answered', 'closed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                statusFilter === st
                  ? 'bg-sky-700 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {st === 'all'
                ? 'Все'
                : st === 'new'
                  ? 'Новый'
                  : st === 'in_progress'
                    ? 'В работе'
                    : st === 'answered'
                      ? 'Отвечен'
                      : 'Закрыт'}
            </button>
          ))}
        </div>

        {outageQuestions.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            <MessageSquare className="h-7 w-7 mx-auto text-slate-300 mb-2" />
            Быстрых вопросов по выбранному фильтру пока нет.
          </div>
        ) : (
          <div className="space-y-3">
            {outageQuestions.map((q) => {
              const hh = db.households.find((h) => h.id === q.householdId);
              const st = db.streets.find((s) => s.id === hh?.streetId);
              return (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-slate-900">{q.householdId}</span>
                      <span className="text-xs text-slate-500">
                        ул. {st?.nameRu ?? '—'} • {formatDushanbeDateTime(q.createdAt)}
                      </span>
                    </div>
                    <StatusBadge
                      variant={
                        q.status === 'closed'
                          ? 'success'
                          : q.status === 'answered'
                            ? 'teal'
                            : q.status === 'in_progress'
                              ? 'warning'
                              : 'danger'
                      }
                    >
                      {q.status === 'new'
                        ? 'Новый'
                        : q.status === 'in_progress'
                          ? 'В работе'
                          : q.status === 'answered'
                            ? 'Отвечен'
                            : 'Закрыт'}
                    </StatusBadge>
                  </div>

                  <p className="text-sm font-medium text-slate-900 bg-slate-50 rounded-xl p-3 border border-slate-100">
                    {q.text}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Ответственный
                      </label>
                      <input
                        type="text"
                        value={q.assignee ?? ''}
                        onChange={(e) => updateQuestion(q.id, { assignee: e.target.value })}
                        placeholder="Диспетчер Мадина"
                        className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Ответ жителю
                      </label>
                      <input
                        type="text"
                        value={q.answer ?? ''}
                        onChange={(e) => updateQuestion(q.id, { answer: e.target.value })}
                        placeholder="Запишите ответ и смените статус..."
                        className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(['new', 'in_progress', 'answered', 'closed'] as QuestionStatus[]).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => updateQuestion(q.id, { status: s })}
                        className={`rounded-lg px-3 py-1 text-xs font-semibold border ${
                          q.status === s
                            ? 'border-sky-600 bg-sky-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {s === 'new'
                          ? 'Новый'
                          : s === 'in_progress'
                            ? 'В работе'
                            : s === 'answered'
                              ? 'Отвечен'
                              : 'Закрыть'}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
