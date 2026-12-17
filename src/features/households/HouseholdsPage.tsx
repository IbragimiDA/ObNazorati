import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Plus,
  Printer,
  Search,
  Upload,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { getChannelStatus, getStreetReadinessIndex } from '../../domain/recipients';
import { buildCsvString, parseAndValidateCsv } from '../../domain/csv';
import { ChannelType } from '../../domain/types';
import { StatusBadge } from '../../ui/StatusBadge';
import { Modal } from '../../ui/Modal';
import { downloadTextFile } from '../../ui/utils';
import { useI18n } from '../../i18n';

export const HouseholdsPage: React.FC = () => {
  const { db, lang, updateHousehold, addHousehold, importHouseholdsBatch, activateReserveAini } =
    useApp();
  const { t } = useI18n();

  const [search, setSearch] = useState('');
  const [streetFilter, setStreetFilter] = useState('all');
  const [channelFilter, setChannelFilter] = useState('all');
  const [showReserve, setShowReserve] = useState(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [csvModalOpen, setCsvModalOpen] = useState(false);

  // Add household form state
  const [newCode, setNewCode] = useState('');
  const [newStreetId, setNewStreetId] = useState('rudaki');
  const [newHouse, setNewHouse] = useState('1');
  const [newChannel, setNewChannel] = useState<ChannelType>('telegram');
  const [newContact, setNewContact] = useState('');
  const [newVerified, setNewVerified] = useState(true);
  const [addError, setAddError] = useState('');

  // CSV import state
  const [csvText, setCsvText] = useState(
    'code,district,mahalla,street,house,channel,masked_contact,verified\nH-19,ismoili_somoni,demo-1,Рудаки,12,telegram,@demo_19,true',
  );
  const [csvResult, setCsvResult] = useState<ReturnType<typeof parseAndValidateCsv> | null>(null);
  const [csvAppliedMsg, setCsvAppliedMsg] = useState('');

  const visibleHouseholds = useMemo(() => {
    return db.households.filter((h) => {
      if (!showReserve && h.isReserve) return false;
      if (streetFilter !== 'all' && h.streetId !== streetFilter) return false;
      if (channelFilter !== 'all' && h.channel !== channelFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const st = db.streets.find((s) => s.id === h.streetId);
        const hay = `${h.code} ${h.maskedContact} ${st?.nameRu ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.households, db.streets, showReserve, streetFilter, channelFilter, search]);

  const reserveCount = db.households.filter((h) => h.isReserve).length;

  const handleAddHousehold = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCode.trim().toUpperCase();
    if (!code) {
      setAddError('Укажите код семьи');
      return;
    }
    if (db.households.some((h) => h.code.toUpperCase() === code)) {
      setAddError(`Код ${code} уже существует`);
      return;
    }
    addHousehold({
      code,
      streetId: newStreetId,
      house: newHouse.trim() || '1',
      channel: newChannel,
      maskedContact: newChannel === 'none' ? '' : newContact.trim(),
      verified: newChannel === 'none' ? false : newVerified,
      active: true,
    });
    setNewCode('');
    setNewContact('');
    setAddError('');
    setAddModalOpen(false);
  };

  const handleValidateCsv = () => {
    const res = parseAndValidateCsv(csvText, db.households, db.streets);
    setCsvResult(res);
    setCsvAppliedMsg('');
  };

  const handleCommitCsv = () => {
    if (!csvResult || csvResult.errors.length > 0 || csvResult.validHouseholds.length === 0) return;
    importHouseholdsBatch(csvResult.validHouseholds);
    setCsvAppliedMsg(`Импортировано семей: ${csvResult.validHouseholds.length}`);
    setCsvResult(null);
  };

  const handleExportCsv = () => {
    const headers = [
      'code',
      'district',
      'mahalla',
      'street',
      'house',
      'channel',
      'masked_contact',
      'verified',
    ];
    const rows = visibleHouseholds.map((h) => {
      const st = db.streets.find((s) => s.id === h.streetId);
      return [
        h.code,
        st?.districtId ?? '',
        st?.mahalla ?? '',
        st?.nameRu ?? h.streetId,
        h.house,
        h.channel,
        h.maskedContact,
        h.verified,
      ];
    });
    downloadTextFile('obnazorat-households.csv', buildCsvString(headers, rows), 'text/csv;charset=utf-8');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Справочник домохозяйств
          </h1>
          <p className="text-sm text-slate-600">
            Только маскированные контакты и коды семей. Индекс готовности связи рассчитывается по
            каждой улице.
          </p>
        </div>

        <div className="no-print flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-sky-800"
          >
            <Plus className="h-4 w-4" />
            <span>Добавить семью</span>
          </button>
          <button
            type="button"
            onClick={() => setCsvModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-white px-3.5 py-2 text-sm font-semibold text-sky-900 hover:bg-sky-50"
          >
            <Upload className="h-4 w-4" />
            <span>Импорт CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" />
            <span>{t.common.exportCsv}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            <span>{t.common.print}</span>
          </button>
        </div>
      </div>

      {/* Readiness Index Cards per Street (Section 4.2) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
        {db.streets
          .filter((s) => showReserve || !s.isReserve)
          .map((s) => {
            const idx = getStreetReadinessIndex(db.households, s.id);
            return (
              <div key={s.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
                <div className="text-xs font-bold text-slate-900">
                  ул. {lang === 'tj' ? s.nameTj : s.nameRu}
                </div>
                <div className="mt-1 text-lg font-extrabold text-sky-800">{idx.percent}%</div>
                <div className="text-[11px] text-slate-500">
                  готово {idx.ready} из {idx.total} семей
                </div>
              </div>
            );
          })}
      </div>

      {/* Filters */}
      <div className="no-print flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по коду, улице, контакту..."
            className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-1.5 text-sm"
          />
        </div>

        <select
          value={streetFilter}
          onChange={(e) => setStreetFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="all">Все улицы</option>
          {db.streets.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nameRu}
            </option>
          ))}
        </select>

        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="all">Все каналы</option>
          <option value="telegram">Telegram</option>
          <option value="whatsapp">WhatsApp</option>
          <option value="sms">SMS</option>
          <option value="call">Звонок</option>
          <option value="mahalla">Махалля</option>
          <option value="none">Не указан</option>
        </select>

        <button
          type="button"
          onClick={() => {
            setSearch('');
            setStreetFilter('all');
            setChannelFilter('all');
          }}
          className="text-xs font-semibold text-sky-700 hover:underline"
        >
          {t.common.resetFilters}
        </button>

        {reserveCount > 0 && (
          <button
            type="button"
            onClick={() => {
              activateReserveAini();
              setShowReserve(true);
            }}
            className="ml-auto rounded-xl border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 hover:bg-teal-100"
          >
            Подключить резерв (ул. Айни: +{reserveCount})
          </button>
        )}
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Код</th>
              <th className="px-4 py-3">Улица / дом</th>
              <th className="px-4 py-3">Канал связи</th>
              <th className="px-4 py-3">Маскированный контакт</th>
              <th className="px-4 py-3">Статус проверки</th>
              <th className="px-4 py-3">Особые отметки (Дисп.)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleHouseholds.map((h) => {
              const st = db.streets.find((s) => s.id === h.streetId);
              const chStatus = getChannelStatus(h);
              return (
                <tr key={h.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-slate-900">{h.code}</td>
                  <td className="px-4 py-3 text-slate-700">
                    {st ? (lang === 'tj' ? st.nameTj : st.nameRu) : h.streetId}, д. {h.house}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={h.channel}
                      onChange={(e) => {
                        const nextCh = e.target.value as ChannelType;
                        updateHousehold(h.id, {
                          channel: nextCh,
                          verified: nextCh === 'none' ? false : h.verified,
                        });
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium"
                    >
                      <option value="telegram">Telegram</option>
                      <option value="whatsapp">WhatsApp</option>
                      <option value="sms">SMS</option>
                      <option value="call">Звонок</option>
                      <option value="mahalla">Махалля</option>
                      <option value="none">Не указан</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">
                    {h.maskedContact || '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {chStatus === 'verified' ? (
                        <StatusBadge variant="success">Проверен</StatusBadge>
                      ) : chStatus === 'missing' ? (
                        <StatusBadge variant="danger">Уточнить канал</StatusBadge>
                      ) : (
                        <StatusBadge variant="warning">Не проверен</StatusBadge>
                      )}
                      {h.channel !== 'none' && (
                        <button
                          type="button"
                          onClick={() => updateHousehold(h.id, { verified: !h.verified })}
                          className="text-xs text-sky-700 hover:underline"
                        >
                          {h.verified ? 'Снять' : 'Подтвердить'}
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(h.needsHelp)}
                        onChange={(e) =>
                          updateHousehold(h.id, { needsHelp: e.target.checked })
                        }
                      />
                      <span>Нужна помощь</span>
                    </label>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add Household Modal */}
      <Modal open={addModalOpen} title="Добавить домохозяйство (демо)" onClose={() => setAddModalOpen(false)}>
        <form onSubmit={handleAddHousehold} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Код *</label>
              <input
                type="text"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                placeholder="H-19"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Дом</label>
              <input
                type="text"
                value={newHouse}
                onChange={(e) => setNewHouse(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Улица</label>
            <select
              value={newStreetId}
              onChange={(e) => setNewStreetId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              {db.streets.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nameRu}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Канал</label>
              <select
                value={newChannel}
                onChange={(e) => setNewChannel(e.target.value as ChannelType)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="telegram">Telegram</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="sms">SMS</option>
                <option value="call">Звонок</option>
                <option value="mahalla">Махалля</option>
                <option value="none">Не указан</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Маскированный контакт</label>
              <input
                type="text"
                value={newContact}
                onChange={(e) => setNewContact(e.target.value)}
                placeholder="@demo_19"
                disabled={newChannel === 'none'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={newVerified}
              disabled={newChannel === 'none'}
              onChange={(e) => setNewVerified(e.target.checked)}
            />
            <span>Канал проверен</span>
          </label>

          {addError && <p className="text-xs font-semibold text-rose-600">{addError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm"
            >
              Отмена
            </button>
            <button
              type="submit"
              className="rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white"
            >
              Сохранить
            </button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal (FR-16, T15) */}
      <Modal
        open={csvModalOpen}
        title="Импорт CSV с проверкой строк"
        onClose={() => {
          setCsvModalOpen(false);
          setCsvResult(null);
          setCsvAppliedMsg('');
        }}
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-600">
            Формат: <code>code,district,mahalla,street,house,channel,masked_contact,verified</code>.
            При наличии ошибок в строках база остаётся нетронутой.
          </p>
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleValidateCsv}
              className="rounded-xl bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800"
            >
              Проверить CSV
            </button>
            {csvResult && csvResult.errors.length === 0 && csvResult.validHouseholds.length > 0 && (
              <button
                type="button"
                onClick={handleCommitCsv}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Импортировать ({csvResult.validHouseholds.length})
              </button>
            )}
          </div>

          {csvAppliedMsg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              <span>{csvAppliedMsg}</span>
            </div>
          )}

          {csvResult && (
            <div className="space-y-2 text-xs">
              {csvResult.errors.length > 0 && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                    Найдены ошибки ({csvResult.errors.length}) — база не изменена:
                  </div>
                  {csvResult.errors.map((err) => (
                    <div key={err.rowNumber}>
                      Строка {err.rowNumber}: {err.reason}
                    </div>
                  ))}
                </div>
              )}

              {csvResult.warnings.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900 space-y-1">
                  {csvResult.warnings.map((w, i) => (
                    <div key={i}>{w}</div>
                  ))}
                </div>
              )}

              {csvResult.errors.length === 0 && (
                <div className="rounded-xl border border-teal-200 bg-teal-50 p-3 text-teal-900">
                  Проверка пройдена: готово к импорту строк — {csvResult.validHouseholds.length}.
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
