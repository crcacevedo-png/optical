import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { OfflineProvider } from './context/OfflineContext';
import { Toaster } from './components/ui/sonner';
import ProtectedRoute from './components/ProtectedRoute';
import RequireSuperAdmin from './components/RequireSuperAdmin';
import MainLayout from './components/MainLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import PatientsPage from './pages/PatientsPage';
import AgendaPage from './pages/AgendaPage';
import ConsultationsPage from './pages/ConsultationsPage';
import ExamWorkspacePage from './pages/ExamWorkspacePage';
import PrescriptionsPage from './pages/PrescriptionsPage';
import InventoryPage from './pages/InventoryPage';
import SalesPage from './pages/SalesPage';
import QuotationsPage from './pages/QuotationsPage';
import AdminOpticasPage from './pages/AdminOpticasPage';
import FinancePage from './pages/FinancePage';
import BranchesPage from './pages/BranchesPage';
import UsersPage from './pages/UsersPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import SuppliersPage from './pages/SuppliersPage';
import PlansPage from './pages/PlansPage';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import AnnouncementsPage from './pages/AnnouncementsPage';
import AuditLogPage from './pages/AuditLogPage';
import OnboardingPage from './pages/OnboardingPage';
import HealthMetricsPage from './pages/HealthMetricsPage';
import ReceivablesPage from './pages/ReceivablesPage';
import PayablesPage from './pages/PayablesPage';
import CashRegisterPage from './pages/CashRegisterPage';
import SupportTicketsPage from './pages/SupportTicketsPage';
import MyPlanPage from './pages/MyPlanPage';
import JornadasPage from './pages/JornadasPage';
import JornadaFormPage from './pages/JornadaFormPage';
import JornadaPanelPage from './pages/JornadaPanelPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import RetentionDashboard from './pages/RetentionDashboard';
import EmailQueuePage from './pages/EmailQueuePage';
import PublicLeadFormPage from './pages/PublicLeadFormPage';
import SelfRegisterPage from './pages/SelfRegisterPage';
import VerifyRegistrationPage from './pages/VerifyRegistrationPage';
import LeadsAdminPage from './pages/LeadsAdminPage';
import CollectionsPage from './pages/CollectionsPage';
import LegalPage from './pages/LegalPage';
import DataPurgePage from './pages/DataPurgePage';
import './App.css';

function App() {
  return (
    <AuthProvider>
      <OfflineProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/registro" element={<SelfRegisterPage />} />
          <Route path="/verificar-cuenta" element={<VerifyRegistrationPage />} />
          <Route path="/contacto" element={<PublicLeadFormPage />} />
          <Route path="/solicitar-plan" element={<PublicLeadFormPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/privacidad" element={<LegalPage doc="privacidad" />} />
          <Route path="/terminos" element={<LegalPage doc="terminos" />} />
          <Route path="/reembolsos" element={<LegalPage doc="reembolsos" />} />
          <Route path="/cookies" element={<LegalPage doc="cookies" />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="onboarding" element={<OnboardingPage />} />
            <Route path="patients" element={<PatientsPage />} />
            <Route path="agenda" element={<AgendaPage />} />
            <Route path="consultations" element={<ConsultationsPage />} />
            <Route path="exams/:id" element={<ExamWorkspacePage />} />
            <Route path="prescriptions" element={<PrescriptionsPage />} />
            <Route path="inventory" element={<InventoryPage />} />
            <Route path="sales" element={<SalesPage />} />
            <Route path="receivables" element={<ReceivablesPage />} />
            <Route path="payables" element={<PayablesPage />} />
            <Route path="cash-register" element={<CashRegisterPage />} />
            <Route path="quotations" element={<QuotationsPage />} />
            <Route path="jornadas" element={<JornadasPage />} />
            <Route path="jornadas/new" element={<JornadaFormPage />} />
            <Route path="jornadas/:id" element={<JornadaPanelPage />} />
            <Route path="jornadas/:id/edit" element={<JornadaFormPage />} />
            <Route path="admin/opticas" element={<AdminOpticasPage />} />
            <Route path="admin/retencion" element={<RetentionDashboard />} />
            <Route path="admin/planes" element={<PlansPage />} />
            <Route path="admin/cobros" element={<RequireSuperAdmin><CollectionsPage /></RequireSuperAdmin>} />
            <Route path="admin/dashboard" element={<SuperAdminDashboard />} />
            <Route path="admin/comunicacion" element={<AnnouncementsPage />} />
            <Route path="admin/audit" element={<AuditLogPage />} />
            <Route path="admin/health" element={<HealthMetricsPage />} />
            <Route path="admin/correos" element={<RequireSuperAdmin><EmailQueuePage /></RequireSuperAdmin>} />
            <Route path="admin/borrado-datos" element={<RequireSuperAdmin><DataPurgePage /></RequireSuperAdmin>} />
            <Route path="admin/leads" element={<RequireSuperAdmin><LeadsAdminPage /></RequireSuperAdmin>} />
            <Route path="finance" element={<FinancePage />} />
            <Route path="branches" element={<BranchesPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="suppliers" element={<SuppliersPage />} />
            <Route path="support" element={<SupportTicketsPage />} />
            <Route path="my-plan" element={<MyPlanPage />} />
            <Route path="admin/soporte" element={<SupportTicketsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
      </OfflineProvider>
    </AuthProvider>
  );
}

export default App;
