import React, { useMemo, useState } from 'react';
import { Copy, Check, Printer, MessageSquareText, Phone, FileSpreadsheet } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import {
  buildCallScript,
  buildNotificationTexts,
  buildShortSms,
  buildWhatsChangedText,
} from '../../domain/templates';
import { computeAffectedHouseholds } from '../../domain/recipients';
import { copyToClipboard } from '../../ui/utils';
import { StatusBadge } from '../../ui/StatusBadge';
import { useI18n } from '../../i18n';

export const NotificationsPage: React.FC = () => {
  const { db, lang, selectedOutage, currentVersion } = useApp();
  const { t } = useI18n();

  const [tab, setTab] = useState<'messenger' | 'call' | 'mahalla'>('messenger');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showDiffOnly, setShowDiffOnly] = useState(false);

  const prevVersion = useMemo(() => {
    if (!currentVersion) return null;
    const all = db.versions
      .filter((v) => v.outageId === selectedOutage.id && v.versionNo < currentVersion.versionNo)
      .sort((a, b) => b.versionNo - a.versionNo);
    return all[0] ?? null;
  }, [db.versions, selectedOutage.id, currentVersion]);

  const effectiveVersion = useMemo(() => {
    if (currentVersion) return currentVersion;
    const texts = buildNotificationTexts({
      draft: selectedOutage.draft,
      streets: db.streets,
      versionNo: 1,
      statusKind: 'initial',
    });
    return {
      id: 'draft-preview',
      outageId: selectedOutage.id,
      versionNo: 1,
      scheduleRev: 1,
      date: selectedOutage.draft.date,
      startTime: selectedOutage.draft.startTime,
      restoreDate: selectedOutage.draft.restoreDate,
      restoreTime: selectedOutage.draft.restoreTime,
      reason: selectedOutage.draft.reason,
      description: selectedOutage.draft.description,
      dispatchContact: selectedOutage.draft.dispatchContact,
      streetIds: selectedOutage.draft.streetIds,
      texts,
      statusKind: 'initial' as const,
      author: 'Черновик',
      createdAt: selectedOutage.updatedAt,
    };
  }, [currentVersion, selectedOutage, db.streets]);

  const smsInfo = useMemo(
    () => buildShortSms(effectiveVersion, db.streets, lang),
    [effectiveVersion, db.streets, lang],
  );

  const callSteps = useMemo(
    () => buildCallScript(effectiveVersion, prevVersion, db.streets, lang),
    [effectiveVersion, prevVersion, db.streets, lang],
  );

  const diffText = useMemo(
    () => buildWhatsChangedText(prevVersion, effectiveVersion, db.streets, lang),
    [prevVersion, effectiveVersion, db.streets, lang],
  );

  const affectedFamilies = useMemo(
    () => computeAffectedHouseholds(db.households, effectiveVersion.streetIds),
    [db.households, effectiveVersion.streetIds],
  );

  const handleCopy = async (key: string, text: string) => {
    await copyToClipboard(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Уведомления TJ / RU и сценарии каналов
          </h1>
          <p className="text-sm text-slate-600">
            {currentVersion
              ? `Сформировано для опубликованной версии V${currentVersion.versionNo}`
              : 'Предпросмотр по черновику (до публикации V1)'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowDiffOnly((v) => !v)}
            className={`rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
              showDiffOnly
                ? 'border-teal-600 bg-teal-600 text-white'
                : 'border-sky-300 bg-white text-sky-900 hover:bg-sky-50'
            }`}
          >
            Что изменилось
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            <span>{t.common.print}</span>
          </button>
        </div>
      </div>

      {/* FR-18 Diff Block */}
      {showDiffOnly && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase text-teal-800">
              Короткий текст «Что изменилось» ({lang.toUpperCase()})
            </div>
            <p className="text-sm font-medium text-slate-900 mt-1">{diffText}</p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy('diff', diffText)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white"
          >
            {copiedKey === 'diff' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedKey === 'diff' ? t.common.copied : t.common.copy}</span>
          </button>
        </div>
      )}

      {/* Channel Tabs */}
      <div className="no-print flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('messenger')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'messenger'
              ? 'bg-sky-700 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <MessageSquareText className="h-4 w-4" />
          <span>Мессенджер и SMS</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('call')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'call'
              ? 'bg-sky-700 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Phone className="h-4 w-4" />
          <span>Сценарий звонка</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('mahalla')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            tab === 'mahalla'
              ? 'bg-sky-700 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <FileSpreadsheet className="h-4 w-4" />
          <span>Лист махалли (для печати)</span>
        </button>
      </div>

      {/* Tab 1: Messenger & SMS */}
      {tab === 'messenger' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <StatusBadge variant="info">Таджикский (TJ)</StatusBadge>
              <button
                type="button"
                onClick={() => handleCopy('tj', effectiveVersion.texts.tj)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copiedKey === 'tj' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'tj' ? t.common.copied : t.common.copy}</span>
              </button>
            </div>
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-800 leading-relaxed border border-slate-200">
              {effectiveVersion.texts.tj}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <StatusBadge variant="teal">Русский (RU)</StatusBadge>
              <button
                type="button"
                onClick={() => handleCopy('ru', effectiveVersion.texts.ru)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {copiedKey === 'ru' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'ru' ? t.common.copied : t.common.copy}</span>
              </button>
            </div>
            <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-800 leading-relaxed border border-slate-200">
              {effectiveVersion.texts.ru}
            </p>
          </div>

          {/* Short SMS UCS-2 Calculator (Section 10.6) */}
          <div className="lg:col-span-2 rounded-2xl border border-sky-200 bg-sky-50/70 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-sky-950">
                  Краткое SMS (кодировка UCS-2 / кириллица, лимит 70 / 67 знаков)
                </h3>
                <p className="text-xs text-slate-600">
                  Коды быстрого ответа жителя: <strong>1 — получил</strong>,{' '}
                  <strong>2 — есть вопрос</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge variant={smsInfo.segments === 1 ? 'success' : 'warning'}>
                  {smsInfo.chars} знаков • {smsInfo.segments} SMS-части
                </StatusBadge>
                <button
                  type="button"
                  onClick={() => handleCopy('sms', smsInfo.text)}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {copiedKey === 'sms' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === 'sms' ? t.common.copied : t.common.copy}</span>
                </button>
              </div>
            </div>
            <div className="rounded-xl bg-white p-3.5 font-mono text-xs text-slate-900 border border-sky-200">
              {smsInfo.text}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Call Script */}
      {tab === 'call' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Сценарий телефонного звонка (5 шагов)
            </h2>
            <button
              type="button"
              onClick={() => handleCopy('call', callSteps.join('\n'))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
            >
              {copiedKey === 'call' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedKey === 'call' ? t.common.copied : t.common.copy}</span>
            </button>
          </div>
          <ol className="space-y-3">
            {callSteps.map((step, i) => (
              <li key={i} className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-sm text-slate-800">
                {step}
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Tab 3: Mahalla Printable Sheet (Section 10.5 — NO phone numbers!) */}
      {tab === 'mahalla' && (
        <div className="rounded-2xl border border-slate-300 bg-white p-6 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="text-xs font-bold uppercase text-teal-700">
                Маршрутный лист махалли (без номеров телефонов)
              </div>
              <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
                Версия V{effectiveVersion.versionNo} • {effectiveVersion.date},{' '}
                {effectiveVersion.startTime}–{effectiveVersion.restoreTime}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Причина: {effectiveVersion.reason} • Контакт диспетчерской:{' '}
                {effectiveVersion.dispatchContact}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white"
            >
              <Printer className="h-4 w-4" />
              <span>Распечатать лист</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b-2 border-slate-300 bg-slate-50 text-xs uppercase">
                  <th className="py-2.5 px-3">Код</th>
                  <th className="py-2.5 px-3">Улица / дом</th>
                  <th className="py-2.5 px-3">Махалля</th>
                  <th className="py-2.5 px-3">Передано (подпись)</th>
                  <th className="py-2.5 px-3">Понял (да/нет)</th>
                  <th className="py-2.5 px-3">Вопрос</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {affectedFamilies.map((h) => {
                  const st = db.streets.find((s) => s.id === h.streetId);
                  return (
                    <tr key={h.id}>
                      <td className="py-3 px-3 font-bold">{h.code}</td>
                      <td className="py-3 px-3">
                        ул. {st?.nameRu ?? h.streetId}, д. {h.house}
                      </td>
                      <td className="py-3 px-3 text-slate-600">{st?.mahalla ?? '—'}</td>
                      <td className="py-3 px-3 border-l border-slate-200 w-32"></td>
                      <td className="py-3 px-3 border-l border-slate-200 w-28"></td>
                      <td className="py-3 px-3 border-l border-slate-200 w-40"></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold text-amber-950">
            ВНИМАНИЕ: Если у вас лист старой версии (ниже V{effectiveVersion.versionNo}), не
            используйте его!
          </div>
        </div>
      )}
    </div>
  );
};
