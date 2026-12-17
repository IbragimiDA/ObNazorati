import React from 'react';
import { FileText, CheckCircle2, Info } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { evaluateWaterParam, evaluateWaterSample } from '../../domain/emergency';
import { StatusBadge } from '../../ui/StatusBadge';
import { useI18n } from '../../i18n';
import { buildBoilWaterNotice } from '../../domain/templates';
import { copyToClipboard } from '../../ui/utils';

export const WaterQualityPage: React.FC = () => {
  const { lang } = useI18n();
  const { db, toggleWaterParamNorm, verifyWaterSample, publishWaterSampleNotice } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          ObNazorat Сифат — качество воды (WQ-01..WQ-06)
        </h1>
        <p className="text-sm text-slate-600">
          Учебные лабораторные значения. Приложение сравнивает пробы только с утверждённым
          нормативом (без норматива — «не оценено») и не выдаёт медицинских рекомендаций.
        </p>
      </div>

      {db.waterSamples.map((sample) => {
        const evalRes = evaluateWaterSample(sample);
        return (
          <div
            key={sample.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <FileText className="h-5 w-5 text-sky-700" />
                  <h2 className="text-lg font-extrabold text-slate-900">{sample.zoneName}</h2>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  Точка: {sample.pointName} • Проба: {sample.sampledAt} • Анализ:{' '}
                  {sample.analyzedAt} • Протокол: <strong>{sample.protocolNo}</strong>
                </p>
                <p className="text-xs text-slate-500">
                  Лаборатория: {sample.labName} • Ответственный: {sample.responsible}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  variant={
                    evalRes.status === 'ok'
                      ? 'success'
                      : evalRes.status === 'attention'
                        ? 'danger'
                        : 'neutral'
                  }
                >
                  {evalRes.status === 'ok'
                    ? 'В пределах оценённых норм'
                    : evalRes.status === 'attention'
                      ? 'Есть превышения'
                      : 'Не оценено'}
                </StatusBadge>
                {sample.publishedNoticeVersion && (
                  <StatusBadge variant="teal">
                    Опубликовано сообщение V{sample.publishedNoticeVersion}
                  </StatusBadge>
                )}
              </div>
            </div>

            {/* Parameters Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Показатель</th>
                    <th className="py-2 pr-4">Значение</th>
                    <th className="py-2 pr-4">Утверждённый норматив</th>
                    <th className="py-2 pr-4">Оценка</th>
                    <th className="py-2">Тест Q1</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sample.params.map((p) => {
                    const status = evaluateWaterParam(p);
                    return (
                      <tr key={p.key}>
                        <td className="py-2.5 pr-4 font-semibold text-slate-900">{p.nameRu}</td>
                        <td className="py-2.5 pr-4 font-mono text-xs">
                          {p.value} {p.unit}
                        </td>
                        <td className="py-2.5 pr-4 text-xs text-slate-600">
                          {p.normMax === null
                            ? '— (не задан)'
                            : p.normMin !== null && p.normMin !== undefined
                              ? `${p.normMin}–${p.normMax} ${p.unit}`
                              : `≤ ${p.normMax} ${p.unit}`}
                        </td>
                        <td className="py-2.5 pr-4">
                          {status === 'not_evaluated' ? (
                            <StatusBadge variant="neutral">не оценено</StatusBadge>
                          ) : status === 'norm' ? (
                            <StatusBadge variant="success">норма</StatusBadge>
                          ) : (
                            <StatusBadge variant="danger">превышение</StatusBadge>
                          )}
                        </td>
                        <td className="py-2.5">
                          <button
                            type="button"
                            onClick={() => toggleWaterParamNorm(sample.id, p.key)}
                            className="text-xs font-semibold text-sky-700 hover:underline"
                          >
                            {p.normMax === null ? 'Вернуть норматив' : 'Убрать норматив'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {evalRes.status === 'attention' && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-slate-800 space-y-2">
                <div className="font-bold">
                  {lang === 'tj' ? 'Матни огоҳинома: об ҷӯшонед' : 'Текст уведомления: кипятить воду'}
                </div>
                <p>
                  {buildBoilWaterNotice(lang, {
                    zone: sample.zoneName,
                    until: '',
                    contact: 'диспетчерская водоканала',
                  })}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    void copyToClipboard(
                      buildBoilWaterNotice(lang, {
                        zone: sample.zoneName,
                        until: '',
                        contact: 'диспетчерская водоканала',
                      }),
                    )
                  }
                  className="rounded-lg bg-white border border-slate-300 px-3 py-1 font-semibold hover:bg-slate-50"
                >
                  Скопировать
                </button>
              </div>
            )}

            {/* Specialist Check + Publish */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sample.specialistVerified}
                  onChange={(e) => verifyWaterSample(sample.id, e.target.checked)}
                />
                <span>Проверено специалистом (обязательно перед публикацией — WQ-04)</span>
              </label>

              <button
                type="button"
                disabled={!sample.specialistVerified}
                onClick={() => publishWaterSampleNotice(sample.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-4 py-2 text-xs font-bold text-white hover:bg-sky-800 disabled:opacity-40"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Опубликовать официальное сообщение</span>
              </button>
            </div>
          </div>
        );
      })}

      <div className="rounded-2xl border border-slate-200 bg-slate-100 p-4 flex items-start gap-3 text-xs text-slate-700">
        <Info className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
        <span>
          <strong>Правила WQ-05 / WQ-06:</strong> Частичный набор показателей не даёт вывода о
          безопасности всей воды. Приложение не выдаёт медицинских рекомендаций и не отменяет
          предупреждения автоматически.
        </span>
      </div>
    </div>
  );
};
