import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Participants from './pages/Participants';
import Staff from './pages/Staff';
import RiskAssessments from './pages/RiskAssessments';
import Incidents from './pages/Incidents';
import SupportPlans from './pages/SupportPlans';
import ServiceAgreements from './pages/ServiceAgreements';
import SettingsPage from './pages/SettingsPage';
import Invoices from './pages/Invoices';
import Rostering from './pages/Rostering';
import DocumentVault from './pages/DocumentVault';
import Complaints from './pages/Complaints';
import AuditChecklists from './pages/AuditChecklists';
import KPIDashboard from './pages/KPIDashboard';
import OnboardingRequests from './pages/OnboardingRequests';
import TobyProfile from './pages/TobyProfile';
import OnboardingPublicForm from './pages/OnboardingPublicForm';
import Quotes from './pages/Quotes';
import RestrictivePractices from './pages/RestrictivePractices';
import AIReports from './pages/AIReports';
import TravelGuide from './pages/TravelGuide';
import ImplementationProgram from './pages/ImplementationProgram';
import MedicationDashboard from './pages/MedicationDashboard';
import EpilepsyPlans from './pages/EpilepsyPlans';
import HealthCarePlan from './pages/HealthCarePlan';
import BehaviourContinuum from './pages/BehaviourContinuum';
import BehaviourSupportPlan from './pages/BehaviourSupportPlan';
import PositiveBehaviourSupportPlan from './pages/PositiveBehaviourSupportPlan';
import Templates from './pages/Templates';
import Finance from './pages/Finance';
import Payslips from './pages/Payslips';
import MedicationHub from './pages/MedicationHub';
import PublicWebsite from './pages/PublicWebsite';
import JeffreyProfile from './pages/JeffreyProfile';
import InnovationPage from './pages/InnovationPage';
import Links from './pages/Links';
import NavAdmin from './pages/NavAdmin';
import ReportsCentre from './pages/ReportsCentre';
import UserGuide from './pages/UserGuide';
import StaffPortal from './pages/StaffPortal';
import AuditLogPage from './pages/AuditLogPage';
import ProviderRegister from './pages/ProviderRegister';
import PolicyRegister from './pages/PolicyRegister';
import AuditEvidence from './pages/AuditEvidence';
import WorkerScreening from './pages/WorkerScreening';
import RestrictivePracticeRegister from './pages/RestrictivePracticeRegister';
import FeedbackForm from './pages/FeedbackForm';
import FeedbackRegister from './pages/FeedbackRegister';
import PlanManagement from './pages/PlanManagement';
import InvoiceIntegrity from './pages/InvoiceIntegrity';
import MonthEnd from './pages/MonthEnd';
import PrivacyRequests from './pages/PrivacyRequests';
import StaffCompetency from './pages/StaffCompetency';
import ImprovementRegister from './pages/ImprovementRegister';
import PublicClaims from './pages/PublicClaims';
import DataExport from './pages/DataExport';
import GoalSettingBuilder from './pages/GoalSettingBuilder';
import RosterBilling from './pages/RosterBilling';
import WeeklyTasks from './pages/WeeklyTasks';
import FinancialReports from './pages/FinancialReports';
import ShiftNotes from './pages/ShiftNotes';
import ShiftNoteReports from './pages/ShiftNoteReports';
import GoogleDrive from './pages/GoogleDrive';
import Gmail from './pages/Gmail';
import StaffTraining from './pages/StaffTraining';
import LMSAdmin from './pages/LMSAdmin';
import StudentPortal from './pages/StudentPortal';
import ParticipantPortalGate from './components/ParticipantPortalGate';
import TrainingDashboard from './pages/TrainingDashboard';
import ComplianceDashboard from './pages/ComplianceDashboard';


const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  // Handle authentication errors
  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      // Show spinner while redirecting, not a blank screen
      return (
        <div className="fixed inset-0 flex items-center justify-center">
          <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
        </div>
      );
    }
    // For any other unknown error, still try to render the app
  }

  // Render the main app
  return (
    <Routes>
      <Route element={<Layout />}>
      <Route path="/" element={<Dashboard />} />
      <Route path="/participants" element={<Participants />} />
      <Route path="/staff" element={<Staff />} />
      <Route path="/risk-assessments" element={<RiskAssessments />} />
      <Route path="/incidents" element={<Incidents />} />
      <Route path="/support-plans" element={<SupportPlans />} />
      <Route path="/service-agreements" element={<ServiceAgreements />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/invoices" element={<Invoices />} />
      <Route path="/rostering" element={<Rostering />} />
      <Route path="/document-vault" element={<DocumentVault />} />
      <Route path="/complaints" element={<Complaints />} />
      <Route path="/audit-checklists" element={<AuditChecklists />} />
      <Route path="/kpi" element={<KPIDashboard />} />
      <Route path="/onboarding" element={<OnboardingRequests />} />
      <Route path="/toby" element={<TobyProfile />} />
      <Route path="/links" element={<Links />} />
      <Route path="/nav-admin" element={<NavAdmin />} />
      <Route path="/reports" element={<ReportsCentre />} />
      <Route path="/user-guide" element={<UserGuide />} />
      <Route path="/staff-portal" element={<StaffPortal />} />
      <Route path="/audit-log" element={<AuditLogPage />} />
      <Route path="/provider-register" element={<ProviderRegister />} />
      <Route path="/policy-register" element={<PolicyRegister />} />
      <Route path="/audit-evidence" element={<AuditEvidence />} />
      <Route path="/worker-screening" element={<WorkerScreening />} />
      <Route path="/rp-register" element={<RestrictivePracticeRegister />} />
      <Route path="/feedback-register" element={<FeedbackRegister />} />
      <Route path="/plan-management" element={<PlanManagement />} />
      <Route path="/invoice-integrity" element={<InvoiceIntegrity />} />
      <Route path="/month-end" element={<MonthEnd />} />
      <Route path="/privacy-requests" element={<PrivacyRequests />} />
      <Route path="/staff-competency" element={<StaffCompetency />} />
      <Route path="/improvement-register" element={<ImprovementRegister />} />
      <Route path="/public-claims" element={<PublicClaims />} />
      <Route path="/data-export" element={<DataExport />} />
      <Route path="/goal-setting-builder" element={<GoalSettingBuilder />} />
      <Route path="/roster-billing" element={<RosterBilling />} />
      <Route path="/weekly-tasks" element={<WeeklyTasks />} />
      <Route path="/financial-reports" element={<FinancialReports />} />
      <Route path="/shift-notes" element={<ShiftNotes />} />
      <Route path="/shift-note-reports" element={<ShiftNoteReports />} />
      <Route path="/google-drive" element={<GoogleDrive />} />
      <Route path="/gmail" element={<Gmail />} />
      <Route path="/staff-training" element={<StaffTraining />} />
      <Route path="/lms" element={<LMSAdmin />} />
      <Route path="/training-dashboard" element={<TrainingDashboard />} />
      <Route path="/compliance-dashboard" element={<ComplianceDashboard />} />
      <Route path="/jeffrey" element={<JeffreyProfile />} />
      <Route path="/onboarding-form" element={<OnboardingPublicForm />} />
      <Route path="/quotes" element={<Quotes />} />
      <Route path="/restrictive-practices" element={<RestrictivePractices />} />
      <Route path="/ai-reports" element={<AIReports />} />
      <Route path="/travel-guide" element={<TravelGuide />} />
      <Route path="/implementation-programs" element={<ImplementationProgram />} />
      <Route path="/medications" element={<MedicationDashboard />} />
      <Route path="/epilepsy-plans" element={<EpilepsyPlans />} />
      <Route path="/health-care-plans" element={<HealthCarePlan />} />
      <Route path="/behaviour-continuum" element={<BehaviourContinuum />} />
      <Route path="/behaviour-support-plans" element={<BehaviourSupportPlan />} />
      <Route path="/positive-behaviour-support-plans" element={<PositiveBehaviourSupportPlan />} />
      <Route path="/templates" element={<Templates />} />
      <Route path="/finance" element={<Finance />} />
      <Route path="/payslips" element={<Payslips />} />
      <Route path="/medication-hub" element={<MedicationHub />} />
      <Route path="*" element={<PageNotFound />} />
      </Route>
    </Routes>
  );
};


function App() {

  return (
    <QueryClientProvider client={queryClientInstance}>
      <Router>
        <Routes>
          <Route path="/" element={<PublicWebsite />} />
          <Route path="/innovation" element={<InnovationPage />} />
          <Route path="/student-portal" element={<StudentPortal />} />
          <Route path="/feedback" element={<FeedbackForm />} />
          <Route path="/my-portal" element={<AuthProvider><ParticipantPortalGate /></AuthProvider>} />

          <Route path="/dashboard/*" element={
            <AuthProvider>
              <AuthenticatedApp />
            </AuthProvider>
          } />
          <Route path="*" element={<PublicWebsite />} />
        </Routes>
      </Router>
      <Toaster />
    </QueryClientProvider>
  )
}

export default App