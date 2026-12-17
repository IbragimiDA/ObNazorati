import React, { useState } from 'react';
import { Building2, HeartHandshake, Lock } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { AidRequestStatus } from '../../domain/types';
import { StatusBadge } from '../../ui/StatusBadge';

export const SocialObjectsPage: React.FC = () => {
  const { db, lang, role, createAidRequest, updateAidRequestStatus, updateResidentReportStatus } =
    useApp();
  const isTj = lang === 'tj';
  const [aidHousehold, setAidHousehold] = useState('H-04');
  const [aidDesc, setAidDesc] = useState('Требуется подвоз питьевой воды (20 л)');

  const vulnerableHouseholds = db.households.filter((h) => h.needsHelp);

  const handleCreateAid = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aidDesc.trim()) return;
    createAidRequest(aidHousehold, aidDesc.trim());
    setAidDesc('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          {isTj
            ? 'Иншооти иҷтимоӣ ва кӯмаки суроғавӣ (Бахши 11.3)'
            : 'Социальные объекты и адресная помощь (Раздел 11.3)'}
        </h1>
        <p className="text-sm text-slate-600">
          {isTj
            ? 'Иншооти иҷтимоӣ дар алоҳидагӣ ба ҳисоб гирифта мешаванд ва шумораи оилаҳоро дар фарогирӣ зиёд намекунанд.'
            : 'Соцобъекты учитываются отдельно и не увеличивают число семей в охвате (тест S1).'}
        </p>
      </div>

      {/* Social Objects Registry */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <Building2 className="h-5 w-5 text-sky-700" />
          <span>
            {isTj
              ? 'Феҳристи иншооти иҷтимоӣ (иншооти намоишӣ)'
              : 'Реестр социальных объектов (демо-объекты вымышленные)'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {db.socialObjects.map((obj) => {
            const st = db.streets.find((s) => s.id === obj.streetId);
            return (
              <div key={obj.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                <StatusBadge variant="teal">{obj.kind}</StatusBadge>
                <div className="font-bold text-slate-900 text-sm">{obj.nameRu}</div>
                <div className="text-xs text-slate-600">ул. {st?.nameRu ?? obj.streetId}</div>
                <div className="text-xs text-slate-700">
                  Резерв воды: <strong>{obj.reserveLiters} л</strong>
                </div>
                <div className="text-[11px] text-slate-500">
                  Контакт: {obj.contactName} ({obj.maskedPhone})
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Vulnerable households & Aid requests — restricted to Dispatcher role */}
      {role !== 'dispatcher' ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 flex items-center gap-3 text-sm text-amber-950">
          <Lock className="h-5 w-5 text-amber-700 shrink-0" />
          <span>
            Отметки семей «нужна дополнительная помощь» и заявки на адресную помощь скрыты на
            публичном экране и экране руководства (Раздел 17). Переключите демо-роль на{' '}
            <strong>Диспетчер</strong> для просмотра.
          </span>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <HeartHandshake className="h-5 w-5 text-teal-700" />
            <span>Добровольные отметки помощи и заявки (только уполномоченные роли)</span>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="text-slate-600 font-semibold">Семьи с отметкой:</span>
            {vulnerableHouseholds.map((h) => (
              <StatusBadge key={h.id} variant="warning">
                {h.code} (ул. {db.streets.find((s) => s.id === h.streetId)?.nameRu})
              </StatusBadge>
            ))}
          </div>

          <form onSubmit={handleCreateAid} className="flex flex-wrap gap-2">
            <select
              value={aidHousehold}
              onChange={(e) => setAidHousehold(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {db.households.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.code}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={aidDesc}
              onChange={(e) => setAidDesc(e.target.value)}
              placeholder="Описание заявки помощи..."
              className="flex-1 min-w-[200px] rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Создать заявку помощи
            </button>
          </form>

          {db.aidRequests.length > 0 && (
            <div className="space-y-2 text-xs">
              {db.aidRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <strong>{req.householdId}</strong> — {req.description}
                  </div>
                  <select
                    value={req.status}
                    onChange={(e) =>
                      updateAidRequestStatus(req.id, e.target.value as AidRequestStatus)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-semibold"
                  >
                    <option value="new">Новая</option>
                    <option value="verified">Проверена</option>
                    <option value="assigned">Назначена</option>
                    <option value="en_route">В пути</option>
                    <option value="delivered">Доставлено</option>
                    <option value="failed">Не выполнено</option>
                  </select>
                </div>
              ))}
            </div>
          )}

          {/* Resident issue reports */}
          {db.residentReports.length > 0 && (
            <div className="border-t border-slate-100 pt-4 space-y-2">
              <div className="text-xs font-bold uppercase text-slate-500">
                Обращения жителей о состоянии воды ({db.residentReports.length})
              </div>
              {db.residentReports.map((rep) => (
                <div
                  key={rep.id}
                  className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <strong>{rep.category}</strong> • ул.{' '}
                    {db.streets.find((s) => s.id === rep.streetId)?.nameRu}, д. {rep.house} —{' '}
                    {rep.description}
                  </div>
                  <select
                    value={rep.status}
                    onChange={(e) =>
                      updateResidentReportStatus(rep.id, e.target.value as typeof rep.status)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 font-semibold"
                  >
                    <option value="new">Новая</option>
                    <option value="in_progress">В работе</option>
                    <option value="resolved">Решена</option>
                  </select>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
