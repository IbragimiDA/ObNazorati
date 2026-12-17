import React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './state/AppContext';
import { I18nProvider } from './i18n';
import { Layout } from './ui/Layout';
import { HomePage } from './features/home/HomePage';
import { ProblemsPage } from './features/problems/ProblemsPage';
import { ResidentPage } from './features/resident/ResidentPage';
import { PilotPage } from './features/pilot/PilotPage';
import { CalculatorPage } from './features/calculator/CalculatorPage';
import { BusinessPage } from './features/business/BusinessPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { OutagesPage } from './features/outages/OutagesPage';
import { HouseholdsPage } from './features/households/HouseholdsPage';
import { NotificationsPage } from './features/notifications/NotificationsPage';
import { FollowUpsPage } from './features/followups/FollowUpsPage';
import { QuestionsPage } from './features/questions/QuestionsPage';
import { HistoryPage } from './features/history/HistoryPage';
import { DemoPage } from './features/demo/DemoPage';
import { EconomicsPage } from './features/economics/EconomicsPage';
import { GovernancePage } from './features/governance/GovernancePage';
import { MapAndSchedulePage } from './features/emergency/MapAndSchedulePage';
import { EmergencyPage } from './features/emergency/EmergencyPage';
import { SocialObjectsPage } from './features/emergency/SocialObjectsPage';
import { WaterQualityPage } from './features/emergency/WaterQualityPage';

const AppRoutes: React.FC = () => {
  const { lang, setLang } = useApp();

  return (
    <I18nProvider lang={lang} setLang={setLang}>
      <HashRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/problems" element={<ProblemsPage />} />
            <Route path="/resident" element={<ResidentPage />} />
            <Route path="/pilot" element={<PilotPage />} />
            <Route path="/calculator" element={<CalculatorPage />} />
            <Route path="/business" element={<BusinessPage />} />

            <Route path="/dispatcher/dashboard" element={<DashboardPage />} />
            <Route path="/dispatcher/outages" element={<OutagesPage />} />
            <Route path="/dispatcher/households" element={<HouseholdsPage />} />
            <Route path="/dispatcher/notifications" element={<NotificationsPage />} />
            <Route path="/dispatcher/followups" element={<FollowUpsPage />} />
            <Route path="/dispatcher/questions" element={<QuestionsPage />} />
            <Route path="/dispatcher/economics" element={<EconomicsPage />} />
            <Route path="/dispatcher/history" element={<HistoryPage />} />
            <Route path="/dispatcher/demo" element={<DemoPage />} />

            <Route path="/governance" element={<GovernancePage />} />

            <Route path="/extensions/map" element={<MapAndSchedulePage />} />
            <Route path="/extensions/emergency" element={<EmergencyPage />} />
            <Route path="/extensions/social" element={<SocialObjectsPage />} />
            <Route path="/extensions/quality" element={<WaterQualityPage />} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </HashRouter>
    </I18nProvider>
  );
};

export const App: React.FC = () => (
  <AppProvider>
    <AppRoutes />
  </AppProvider>
);

export default App;
