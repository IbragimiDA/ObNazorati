import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  Calculator,
  ClipboardList,
  Compass,
  Droplets,
  FileText,
  History,
  Home,
  Info,
  Map as MapIcon,
  Menu,
  MessageSquare,
  PhoneForwarded,
  Play,
  RotateCcw,
  ShieldAlert,
  Users,
  TrendingUp,
  Wifi,
  WifiOff,
  X,
  Download,
  Upload,
} from 'lucide-react';
import { Logo } from './Logo';
import { useApp } from '../state/AppContext';
import { useI18n } from '../i18n';
import { DemoRole } from '../domain/types';
import { Modal } from './Modal';
import { downloadTextFile } from './utils';
import { localRepo } from '../data/localStorageRepo';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { db, lang, setLang, role, setRole, resetAllDemo, toggleOfflineMode, importJsonBackup } =
    useApp();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importMsg, setImportMsg] = useState('');

  const handleRoleSwitch = (nextRole: DemoRole) => {
    setRole(nextRole);
    if (nextRole === 'dispatcher') navigate('/dispatcher/dashboard');
    if (nextRole === 'resident') navigate('/resident');
    if (nextRole === 'governance') navigate('/governance');
    setMobileMenuOpen(false);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-gradient-to-r from-sky-600 to-teal-600 text-white shadow-xs'
        : 'text-slate-700 hover:bg-sky-50 hover:text-sky-900'
    }`;

  const navContent = (
    <div className="flex flex-col gap-5">
      {/* Public */}
      <div>
        <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {t.sections.public}
        </div>
        <nav className="flex flex-col gap-1">
          <NavLink to="/" end className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <Home className="h-4 w-4 shrink-0" />
            <span>{t.nav.home}</span>
          </NavLink>
          <NavLink to="/problems" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <Info className="h-4 w-4 shrink-0" />
            <span>{t.nav.problems}</span>
          </NavLink>
          <NavLink to="/resident" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <Droplets className="h-4 w-4 shrink-0" />
            <span>{t.nav.resident}</span>
          </NavLink>
          <NavLink to="/pilot" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <Compass className="h-4 w-4 shrink-0" />
            <span>{t.nav.pilot}</span>
          </NavLink>
          <NavLink to="/calculator" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <Calculator className="h-4 w-4 shrink-0" />
            <span>{lang === 'tj' ? 'Ҳисобкунак' : 'Калькулятор'}</span>
          </NavLink>
          <NavLink to="/business" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <TrendingUp className="h-4 w-4 shrink-0" />
            <span>{lang === 'tj' ? 'Иқтисод ва татбиқ' : 'Экономика и внедрение'}</span>
          </NavLink>
        </nav>
      </div>

      {/* Dispatcher */}
      <div>
        <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {t.sections.dispatcher}
        </div>
        <nav className="flex flex-col gap-1">
          <NavLink to="/dispatcher/dashboard" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <Activity className="h-4 w-4 shrink-0" />
            <span>{t.nav.dashboard}</span>
          </NavLink>
          <NavLink to="/dispatcher/outages" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <ClipboardList className="h-4 w-4 shrink-0" />
            <span>{t.nav.outages}</span>
          </NavLink>
          <NavLink to="/dispatcher/households" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <Users className="h-4 w-4 shrink-0" />
            <span>{t.nav.households}</span>
          </NavLink>
          <NavLink to="/dispatcher/notifications" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <Bell className="h-4 w-4 shrink-0" />
            <span>{t.nav.notifications}</span>
          </NavLink>
          <NavLink to="/dispatcher/followups" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <PhoneForwarded className="h-4 w-4 shrink-0" />
            <span>{t.nav.followups}</span>
          </NavLink>
          <NavLink to="/dispatcher/questions" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <MessageSquare className="h-4 w-4 shrink-0" />
            <span>{t.nav.questions}</span>
            {db.residentAppeals.filter((a) => a.status !== 'closed').length > 0 && (
              <span className="ml-auto rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {db.residentAppeals.filter((a) => a.status !== 'closed').length}
              </span>
            )}
          </NavLink>
          <NavLink to="/dispatcher/economics" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <Calculator className="h-4 w-4 shrink-0" />
            <span>{(t.nav as Record<string, string>).economics ?? 'Эконом. аналитика'}</span>
          </NavLink>
          <NavLink to="/dispatcher/history" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <History className="h-4 w-4 shrink-0" />
            <span>{t.nav.history}</span>
          </NavLink>
          <NavLink to="/dispatcher/demo" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <Play className="h-4 w-4 shrink-0" />
            <span>{t.nav.demo}</span>
          </NavLink>
        </nav>
      </div>

      {/* Governance */}
      <div>
        <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {t.sections.governance}
        </div>
        <nav className="flex flex-col gap-1">
          <NavLink to="/governance" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <BarChart3 className="h-4 w-4 shrink-0" />
            <span>{t.nav.governance}</span>
          </NavLink>
        </nav>
      </div>

      {/* Scale Extensions */}
      <div>
        <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-teal-700">
          {t.sections.extensions}
        </div>
        <nav className="flex flex-col gap-1">
          <NavLink to="/extensions/map" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <MapIcon className="h-4 w-4 shrink-0" />
            <span>{t.nav.map}</span>
          </NavLink>
          <NavLink to="/extensions/emergency" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{t.nav.emergency}</span>
          </NavLink>
          <NavLink to="/extensions/social" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <Building2 className="h-4 w-4 shrink-0" />
            <span>{t.nav.social}</span>
          </NavLink>
          <NavLink to="/extensions/quality" className={navLinkClass} onClick={() => setMobileMenuOpen(false)}>
            <FileText className="h-4 w-4 shrink-0" />
            <span>{t.nav.quality}</span>
          </NavLink>
        </nav>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Demo Banner */}
      <div className="no-print bg-amber-50 border-b border-amber-200 px-3 py-1.5 text-xs text-amber-950">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>{t.app.demoBadge}</span>
            <span className="hidden md:inline font-normal text-amber-800">
              • {t.app.notApprovedNotice}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={toggleOfflineMode}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium transition ${
                db.offlineSimulated
                  ? 'border-rose-300 bg-rose-100 text-rose-900'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-900'
              }`}
              title={
                lang === 'tj'
                  ? 'Тақлиди кор бе интернет (NFR-03 / E4)'
                  : 'Имитация работы без интернета (NFR-03 / E4)'
              }
            >
              {db.offlineSimulated ? <WifiOff className="h-3 w-3" /> : <Wifi className="h-3 w-3" />}
              <span>
                {db.offlineSimulated
                  ? lang === 'tj'
                    ? 'Тақлиди офлайн'
                    : 'Офлайн-имитация'
                  : lang === 'tj'
                    ? 'Онлайн (намоиш)'
                    : 'Онлайн (демо)'}
              </span>
            </button>
            <span className="text-slate-600 hidden sm:inline">{t.app.timezone}</span>
          </div>
        </div>
      </div>

      {/* Main Header */}
      <header className="no-print sticky top-0 z-30 border-b border-sky-100 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto max-w-7xl px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Открыть меню"
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <NavLink to="/" className="flex items-center gap-2.5">
              <Logo size={36} />
              <div>
                <div className="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">
                  {t.app.name}
                </div>
                <div className="text-[11px] font-medium text-teal-700 leading-tight">
                  {t.app.motto}
                </div>
              </div>
            </NavLink>
          </div>

          {/* Controls: Role Switcher + Language + Reset/Backup */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-col items-end">
              <div
                className="inline-flex rounded-xl border border-sky-200 bg-sky-50/70 p-0.5"
                role="group"
                aria-label={t.app.roleSwitcherLabel}
              >
                {(['dispatcher', 'resident', 'governance'] as DemoRole[]).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => handleRoleSwitch(r)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      role === r
                        ? 'bg-sky-700 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    {t.app.roles[r]}
                  </button>
                ))}
              </div>
              <span className="text-[10px] text-slate-500 mt-0.5">
                {t.app.roleSwitcherLabel}
              </span>
            </div>

            {/* TJ | RU */}
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              {(['tj', 'ru'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold uppercase transition ${
                    lang === code
                      ? 'bg-teal-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setBackupModalOpen(true)}
              className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title={t.app.backupJson}
            >
              <Download className="h-3.5 w-3.5" />
              <span>JSON</span>
            </button>

            <button
              type="button"
              onClick={resetAllDemo}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              title={t.app.resetDemo}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.app.resetDemo}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Body with Sidebar */}
      <div className="mx-auto w-full max-w-7xl flex-1 flex gap-6 px-3 sm:px-5 py-5">
        <aside className="no-print hidden lg:block w-64 shrink-0">
          <div className="sticky top-20 rounded-2xl border border-sky-100 bg-white p-3 shadow-xs">
            {navContent}
          </div>
        </aside>

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      {/* Footer */}
      <footer className="no-print border-t border-slate-200 bg-white py-4 px-4 text-xs text-slate-500">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-2">
          <span>
            ObNazorat • Хакатон WSIP-1 (16–17.12.2026, Душанбе, Кейс 5) • {t.app.meaning}
          </span>
          <span>{t.app.notApprovedNotice}</span>
        </div>
      </footer>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white h-full overflow-y-auto p-4 shadow-xl">
            <div className="flex items-center justify-between pb-4 mb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Logo size={28} />
                <span className="font-bold text-slate-900">ObNazorat</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Закрыть меню"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {navContent}
          </div>
        </div>
      )}

      {/* Backup / Restore Modal */}
      <Modal
        open={backupModalOpen}
        title={lang === 'tj' ? 'Нусхаи эҳтиётии маҳаллӣ (JSON)' : 'Локальная резервная копия (JSON)'}
        onClose={() => {
          setBackupModalOpen(false);
          setImportMsg('');
        }}
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            {lang === 'tj'
              ? 'Маълумот дар браузер (localStorage) маҳаллӣ нигоҳ дошта мешавад. Шумо метавонед нусхаи эҳтиётиро пеш аз ҳимоя боргирӣ кунед ё аз JSON барқарор намоед.'
              : 'Данные хранятся локально в браузере (localStorage). Вы можете скачать резервную копию перед защитой или восстановить состояние из JSON.'}
          </p>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                `obnazorat-backup-${new Date().toISOString().slice(0, 10)}.json`,
                localRepo.exportJson(),
                'application/json',
              )
            }
            className="inline-flex items-center gap-2 rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800"
          >
            <Download className="h-4 w-4" />
            Скачать JSON-копию
          </button>

          <div className="border-t border-slate-200 pt-3 space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Восстановить из JSON:
            </label>
            <textarea
              rows={4}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='Вставьте JSON-содержимое резервной копии...'
              className="w-full rounded-xl border border-slate-300 p-2.5 text-xs font-mono"
            />
            {importMsg && <div className="text-xs font-semibold text-teal-700">{importMsg}</div>}
            <button
              type="button"
              onClick={() => {
                try {
                  importJsonBackup(importText);
                  setImportMsg('Резервная копия успешно восстановлена.');
                } catch (err) {
                  setImportMsg(err instanceof Error ? err.message : 'Ошибка JSON');
                }
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-100"
            >
              <Upload className="h-3.5 w-3.5" />
              Восстановить
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
