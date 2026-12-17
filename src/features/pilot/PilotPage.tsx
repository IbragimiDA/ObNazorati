import React from 'react';
import { Shield, CheckSquare, AlertTriangle, Lock } from 'lucide-react';

export const PilotPage: React.FC = () => {
  const stages = [
    {
      stage: '0. Согласование',
      term: '2–4 недели (предложение)',
      work: 'Интервью с диспетчерами, регламент, правовая проверка по Закону РТ №1537',
      gate: 'Письменное согласие оператора',
    },
    {
      stage: '1. Тень',
      term: '1 месяц',
      work: 'Одна махалля; система ведётся параллельно обычному порядку работы',
      gate: 'Сверка списков и базовых метрик',
    },
    {
      stage: '2. Пилот района',
      term: '3 месяца',
      work: 'Один район Душанбе, подключение согласованных SMS/звонков и ботов',
      gate: 'Охват ≥90% и снижение повторных звонков',
    },
    {
      stage: '3. Город',
      term: 'После оценки пилота',
      work: 'Все 4 района Душанбе, интеграция с диспетчерской и SCADA (при согласии)',
      gate: 'Бюджет и регламент эксплуатации',
    },
  ];

  const risks = [
    { risk: 'Неполные контакты семей', measure: 'Индекс готовности, лист махалли, сбор согласия по QR' },
    { risk: 'Ложное чувство охвата', measure: '«Отправлено» не считается подтверждением; привязка к версии' },
    { risk: 'Нет связи или электричества', measure: 'Печатный лист махалли, телефонный звонок, локальная копия' },
    { risk: 'Утечка персональных данных', measure: 'Минимум полей, маскирование, серверные роли, аудит (в пилоте)' },
    { risk: 'Фальшивые сообщения от имени водоканала', measure: 'Единый контакт диспетчерской, без просьб о деньгах и кодах' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          План пилота, требования к запуску и защита данных
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Дорожная карта внедрения в Душанбе (предложение команды; одобрение водоканала и властей
          пока не получено).
        </p>
      </div>

      {/* Stages */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <CheckSquare className="h-5 w-5 text-sky-700" />
          <span>Этапы пилотного внедрения</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Этап</th>
                <th className="py-2 pr-4">Срок</th>
                <th className="py-2 pr-4">Содержание</th>
                <th className="py-2">Условие перехода</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stages.map((s) => (
                <tr key={s.stage}>
                  <td className="py-3 pr-4 font-bold text-sky-900">{s.stage}</td>
                  <td className="py-3 pr-4 text-slate-700">{s.term}</td>
                  <td className="py-3 pr-4 text-slate-700">{s.work}</td>
                  <td className="py-3 text-teal-800 font-medium">{s.gate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* What Vodokanal needs + Personal Data */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Shield className="h-5 w-5 text-teal-700" />
            <span>Что нужно от водоканала для пилота</span>
          </div>
          <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
            <li>Официальный список улиц и привязка участков водопроводной сети.</li>
            <li>Ответственный за справочник контактов и проверенный номер диспетчерской.</li>
            <li>Регламент: кто имеет право публиковать изменения и в какие сроки отвечает на вопросы.</li>
            <li>Договор с SMS-провайдером и правила использования мессенджеров.</li>
            <li>Порядок передачи печатных листов представителям махаллей.</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5 space-y-3">
          <div className="flex items-center gap-2 font-bold text-sky-950">
            <Lock className="h-5 w-5 text-sky-700" />
            <span>Защита персональных данных (Закон РТ №1537)</span>
          </div>
          <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
            <li>В хакатоне используются только вымышленные семьи и маскированные контакты.</li>
            <li>Минимум данных: паспорт, ФИО всех членов семьи и диагнозы не собираются.</li>
            <li>Публичные экраны и обзор руководства не содержат телефонов и адресов семей.</li>
            <li>Житель может изменить канал связи или отозвать согласие; отказ от мессенджера не лишает его звонка или оповещения через махаллю.</li>
          </ul>
          <p className="text-[11px] text-slate-500">
            До начала пилота юрист и уполномоченный орган должны подтвердить правовые основания
            обработки данных; данное ТЗ не является юридическим заключением.
          </p>
        </div>
      </div>

      {/* Risks */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <AlertTriangle className="h-5 w-5 text-amber-600" />
          <span>Ключевые риски и меры снижения</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {risks.map((r) => (
            <div key={r.risk} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-xs font-bold text-slate-900">{r.risk}</div>
              <p className="text-xs text-slate-600 mt-1">{r.measure}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
