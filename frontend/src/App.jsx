import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import Layout from './layouts/Layout';

// Pages
import DashboardPage from './pages/DashboardPage';
import ProjectsPage from './pages/ProjectsPage';
import DatasetUploadPage from './pages/DatasetUploadPage';
import PreprocessingPage from './pages/PreprocessingPage';
import EDAPage from './pages/EDAPage';
import AutoMLPage from './pages/AutoMLPage';
import ModelComparisonPage from './pages/ModelComparisonPage';
import XAIPage from './pages/XAIPage';
import DecisionSupportPage from './pages/DecisionSupportPage';
import PredictionsPage from './pages/PredictionsPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import PowerBIPage from './pages/PowerBIPage';
import ChatbotPage from './pages/ChatbotPage';
import AuthPage from './pages/AuthPage';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<DashboardPage />} />
            <Route path="login" element={<AuthPage initialMode="login" />} />
            <Route path="register" element={<AuthPage initialMode="register" />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="datasets" element={<DatasetUploadPage />} />
            <Route path="preprocessing" element={<PreprocessingPage />} />
            <Route path="eda" element={<EDAPage />} />
            <Route path="automl" element={<AutoMLPage />} />
            <Route path="compare" element={<ModelComparisonPage />} />
            <Route path="xai" element={<XAIPage />} />
            <Route path="decision-support" element={<DecisionSupportPage />} />
            <Route path="predictions" element={<PredictionsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="powerbi" element={<PowerBIPage />} />
            <Route path="copilot" element={<ChatbotPage />} />
            <Route path="chatbot" element={<ChatbotPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
