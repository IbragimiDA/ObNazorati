import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  MessageSquarePlus,
  Phone,
  Printer,
  Send,
  AlertTriangle,
  Users,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { buildFollowUpQueue, getRemovedNeedCancelNotice } from '../../domain/queue';
import { buildCsvString } from '../../domain/csv';
import { ChannelType } from '../../domain/types';
import { StatusBadge } from '../../ui/StatusBadge';
import { Modal } from '../../ui/Modal';
import { downloadTextFile } from '../../ui/utils';
import { useI18n } from '../../i18n';

export const FollowUpsPage: React.FC = () => {
  const {
    db,
    lang,
    selectedOutage,
    currentVersion,
    recordAttempt,
    recordAcknowledgement,
    addQuestion,
  } = useApp();
  const { t } = useI18n();

  const [reasonFilter, setReasonFilter] = useState<string>('all');
  const [streetFilter, setStreetFilter] = useState<string>('all');
  const [questionModalHouseholdId, setQuestionModalHouseholdId] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState('');

  const queue = useMemo(() => {
    if (!currentVersion) return [];
    return buildFollowUpQueue({
      version: currentVersion,
      recipients: db.recipients,
      households: db.households,
      attempts: db.deliveryAttempts,
      acknowledgements: db.acknowledgements,
      questions: db.questions,
      allVersions: db.versions,
      nowIso: db.lastUpdatedAt,
      urgentThresholdHours: db.urgentThresholdHours,
    });
  }, [currentVersion, db]);

  const removedCancelList = useMemo(() => {
    if (!currentVersion) return [];
    return getRemovedNeedCancelNotice({
      version: currentVersion,
      recipients: db.recipients,
      households: db.households,
      attempts: db.deliveryAttempts,
      acknowledgements: db.acknowledgements,
    });
  }, [currentVersion, db]);

  const filteredQueue = useMemo(() => {
    return queue.filter((item) => {
      if (streetFilter !== 'all' && item.household.streetId !== streetFilter) return false;
      if (reasonFilter === 'no_channel' && item.priority !== 1) return false;
      if (reasonFilter === 'error' && item.priority !== 2) return false;
      if (reasonFilter === 'stale' && item.priority !== 3) return false;
      if (reasonFilter === 'new' && item.priority !== 4) return false;
      if (reasonFilter === 'no_answer' && item.priority !== 5) return false;
      if (reasonFilter === 'question' && item.openQuestions.length === 0) return false;
      return true;
    });
  }, [queue, reasonFilter, streetFilter]);

  const counts = useMemo(
    () => ({
      all: queue.length,
      no_channel: queue.filter((i) => i.priority === 1).length,
      error: queue.filter((i) => i.priority === 2).length,
      stale: queue.filter((i) => i.priority === 3).length,
      new: queue.filter((i) => i.priority === 4).length,
      no_answer: queue.filter((i) => i.priority === 5).length,
    }),
    [queue],
  );

  const handleExportCsv = () => {
    if (!currentVersion) return;
    const headers = ['priority', 'code', 'street', 'channel', 'reasons', 'recommended_action'];
    const rows = filteredQueue.map((item) => {
      const st = db.streets.find((s) => s.id === item.household.streetId);
      return [
        item.priority,
        item.household.code,
        st?.nameRu ?? item.household.streetId,
        item.household.channel,
        item.allReasons.join(' | '),
        item.recommendedAction,
      ];
    });
    downloadTextFile(
      `obnazorat-queue-V${currentVersion.versionNo}.csv`,
      buildCsvString(headers, rows),
      'text/csv;charset=utf-8',
    );
  };

  const handleSubmitQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentVersion || !questionModalHouseholdId || !questionText.trim()) return;
    addQuestion({
      outageId: selectedOutage.id,
      versionId: currentVersion.id,
      householdId: questionModalHouseholdId,
      text: questionText.trim(),
    });
    setQuestionText('');
    setQuestionModalHouseholdId(null);
  };

  const channelLabel = (c: ChannelType) => t.channels[c] ?? c;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Очередь «Связаться повторно»{' '}
            {currentVersion ? `(V${currentVersion.versionNo})` : '(нет публикации)'}
          </h1>
          <p className="text-sm text-slate-600">
            Строго 1 строка на семью. Попытка связи и подтверждение фиксируются раздельно.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!currentVersion}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            <span>Экспорт очереди (CSV)</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            <span>{t.common.print}</span>
          </button>
        </div>
      </div>

      {!currentVersion ? (
        <div className="rounded-2xl border border-sky-200 bg-sky-50 p-6 text-sm text-sky-900">
          Сначала опубликуйте версию V1 в разделе «Отключения» или запустите шаг 1 в «Демонстрации».
        </div>
      ) : (
        <>
          {/* Filter Pills (Fig. 6) */}
          <div className="no-print flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: `Все (${counts.all})` },
              { id: 'no_channel', label: `Нет/не проверен канал (${counts.no_channel})` },
              { id: 'error', label: `Ошибка (${counts.error})` },
              { id: 'stale', label: `Устарело (${counts.stale})` },
              { id: 'new', label: `Новые (${counts.new})` },
              { id: 'no_answer', label: `Нет ответа (${counts.no_answer})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setReasonFilter(pill.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  reasonFilter === pill.id
                    ? 'bg-sky-700 text-white'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {pill.label}
              </button>
            ))}

            <select
              value={streetFilter}
              onChange={(e) => setStreetFilter(e.target.value)}
              className="ml-auto rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
            >
              <option value="all">Все улицы</option>
              {db.streets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameRu}
                </option>
              ))}
            </select>
          </div>

          {/* Removed households needing cancel notice (FR-12) */}
          {removedCancelList.length > 0 && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-2">
              <div className="flex items-center gap-2 font-bold text-amber-950 text-sm">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>
                  Исключённые семьи, которым нужно «Сообщить об отмене» ({removedCancelList.length})
                </span>
              </div>
              <p className="text-xs text-amber-900">
                Эти семьи уже получали уведомление в предыдущей версии, но улица была убрана из
                графика. Они не входят в знаменатель охвата V{currentVersion.versionNo}.
              </p>
              <div className="flex flex-wrap gap-2">
                {removedCancelList.map((h) => (
                  <span
                    key={h.id}
                    className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-950"
                  >
                    {h.code} ({channelLabel(h.channel)}) — Сообщить об отмене
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Main Queue Table */}
          {filteredQueue.length === 0 ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center text-sm font-semibold text-emerald-900">
              В очереди по выбранному фильтру нет нерешённых семей!
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Приор.</th>
                    <th className="px-4 py-3">Семья / улица</th>
                    <th className="px-4 py-3">Причины (почему в очереди)</th>
                    <th className="px-4 py-3">Попытка связи</th>
                    <th className="px-4 py-3">Отметить результат</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredQueue.map((item) => {
                    const st = db.streets.find((s) => s.id === item.household.streetId);
                    return (
                      <tr
                        key={item.household.id}
                        className={item.isUrgent ? 'bg-rose-50/40' : 'hover:bg-slate-50/60'}
                      >
                        <td className="px-4 py-3 font-extrabold text-slate-700">
                          P{item.priority}
                          {item.isUrgent && (
                            <div className="text-[10px] font-bold text-rose-700 uppercase">
                              Срочно
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{item.household.code}</div>
                          <div className="text-xs text-slate-600">
                            ул. {st ? (lang === 'tj' ? st.nameTj : st.nameRu) : item.household.streetId}
                            , д. {item.household.house}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Канал: {channelLabel(item.household.channel)}{' '}
                            {item.household.maskedContact && `(${item.household.maskedContact})`}
                          </div>
                        </td>
                        <td className="px-4 py-3 space-y-1">
                          <div className="flex flex-wrap gap-1">
                            {item.allReasons.map((reason, idx) => (
                              <StatusBadge
                                key={idx}
                                variant={
                                  item.priority <= 2
                                    ? 'danger'
                                    : item.priority === 3
                                      ? 'warning'
                                      : 'info'
                                }
                              >
                                {reason}
                              </StatusBadge>
                            ))}
                          </div>
                          <div className="text-xs font-semibold text-sky-800">
                            Рекомендация: {item.recommendedAction} (
                            {channelLabel(item.recommendedChannel)})
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {item.latestAttempt ? (
                            <span className="font-medium">
                              {t.status[item.latestAttempt.result]} ({channelLabel(item.latestAttempt.channel)})
                            </span>
                          ) : (
                            <span className="text-slate-400">Попыток нет</span>
                          )}
                        </td>
                        <td className="no-print px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                recordAttempt({
                                  outageId: selectedOutage.id,
                                  versionId: currentVersion.id,
                                  recipientId: item.recipient.id,
                                  householdId: item.household.id,
                                  channel:
                                    item.household.channel === 'none'
                                      ? 'mahalla'
                                      : item.household.channel,
                                  result:
                                    item.household.channel === 'call'
                                      ? 'call_done'
                                      : item.household.channel === 'mahalla' ||
                                          item.household.channel === 'none'
                                        ? 'mahalla_handed'
                                        : 'demo_sent',
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-900 hover:bg-sky-100"
                              title="Зафиксировать попытку (не считается подтверждением)"
                            >
                              {item.household.channel === 'call' ? (
                                <Phone className="h-3 w-3" />
                              ) : item.household.channel === 'mahalla' ? (
                                <Users className="h-3 w-3" />
                              ) : (
                                <Send className="h-3 w-3" />
                              )}
                              <span>Попытка</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                recordAttempt({
                                  outageId: selectedOutage.id,
                                  versionId: currentVersion.id,
                                  recipientId: item.recipient.id,
                                  householdId: item.household.id,
                                  channel: item.household.channel,
                                  result: 'error',
                                })
                              }
                              className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                            >
                              Ошибка
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                recordAcknowledgement({
                                  outageId: selectedOutage.id,
                                  versionId: currentVersion.id,
                                  scheduleRev: currentVersion.scheduleRev,
                                  householdId: item.household.id,
                                  answer: 'received',
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Подтвердил V{currentVersion.versionNo}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                recordAcknowledgement({
                                  outageId: selectedOutage.id,
                                  versionId: currentVersion.id,
                                  scheduleRev: currentVersion.scheduleRev,
                                  householdId: item.household.id,
                                  answer: 'no_answer',
                                })
                              }
                              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Нет ответа
                            </button>

                            <button
                              type="button"
                              onClick={() => setQuestionModalHouseholdId(item.household.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                            >
                              <MessageSquarePlus className="h-3 w-3" />
                              <span>Вопрос</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Add Question Modal */}
      <Modal
        open={Boolean(questionModalHouseholdId)}
        title={`Зафиксировать вопрос семьи ${questionModalHouseholdId ?? ''}`}
        onClose={() => setQuestionModalHouseholdId(null)}
      >
        <form onSubmit={handleSubmitQuestion} className="space-y-3">
          <textarea
            rows={3}
            required
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Например: Будет ли организован подвоз воды к дому?"
            className="w-full rounded-xl border border-slate-300 p-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setQuestionModalHouseholdId(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white"
            >
              Сохранить вопрос
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
