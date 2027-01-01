// src/App.jsx
import { lazy, useEffect, Suspense, useState } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { useTheme } from "./admin/hooks/useTheme";
import Loader from "./admin/components/common/Loader";
import { initializeAuth } from "./store/slices/authSlice";
import "react-datepicker/dist/react-datepicker.css";

// Import shared components
import ProtectedRoute from "./shared/components/ProtectedRoute";

import Login from "./pages/Login";
import { ThemeProvider } from "./context/ThemeContext";
import NotFound from "./pages/NotFound";
import OnboardingDashboard from "./admin/pages/Onboarding";
// import FeatureAnnouncement from "./components/common/FeatureAnnouncement";

// Lazy load layouts with prefetch
const AdminLayout = lazy(() => import("./shared/layouts/AdminLayout"));
const EmployeeLayout = lazy(() => import("./shared/layouts/EmployeeLayout"));

// Lazy load pages - Admin
const AdminDashboard = lazy(() => import("./admin/pages/Dashboard"));
const Employees = lazy(() => import("./admin/pages/Employees"));
const AddEmployee = lazy(() => import("./admin/pages/AddEmployee"));
const EditEmployee = lazy(() => import("./admin/pages/EditEmployee"));
const EmployeeDetails = lazy(() => import("./admin/pages/EmployeeDetails"));
const Organizations = lazy(() => import("./admin/pages/Organizations"));
const AddOrganization = lazy(() => import("./admin/pages/AddOrganization"));
const EditOrganization = lazy(() => import("./admin/pages/EditOrganization"));
const Companies = lazy(() => import("./admin/pages/Companies"));
const AddCompany = lazy(() => import("./admin/pages/AddCompany"));
const EditCompany = lazy(() => import("./admin/pages/EditCompany"));
const Agreements = lazy(() => import("./admin/pages/Agreements"));
const AddAgreement = lazy(() => import("./admin/pages/AddAgreement"));
const EditAgreement = lazy(() => import("./admin/pages/EditAgreement"));
const Attendances = lazy(() => import("./admin/pages/Attendances"));
const ShiftManagement = lazy(() => import("./admin/pages/ShiftManagement"));
const MultiplePunchReview = lazy(
  () => import("./admin/pages/MultiplePunchReview"),
);
const HrAnalyticsReports = lazy(
  () => import("./admin/pages/HrAnalyticsReports"),
);
const Leaves = lazy(() => import("./admin/pages/Leaves"));
const LeaveTypeManagement = lazy(
  () => import("./admin/pages/LeaveTypeManagement"),
);
const LeaveAllocations = lazy(() => import("./admin/pages/LeaveAllocations"));
const EditLeaveAllocation = lazy(
  () => import("./admin/pages/EditLeaveAllocation"),
);
const LeavePolicy = lazy(() => import("./admin/pages/LeavePolicy"));
const Designations = lazy(() => import("./admin/pages/Designations"));
const Departments = lazy(() => import("./admin/pages/Departments"));
const TaskReports = lazy(() => import("./admin/pages/TaskReports"));
const Reports = lazy(() => import("./admin/pages/Reports"));
const EmployeeDetailsReport = lazy(
  () => import("./admin/components/reports/EmployeeDetailsReport"),
);
const AttendanceReport = lazy(
  () => import("./admin/components/reports/AttendanceReport"),
);
const TaskReport = lazy(() => import("./admin/components/reports/TaskReport"));
const LeaveRequestReport = lazy(
  () => import("./admin/components/reports/LeaveRequestsReports"),
);
const PendingLeaveReport = lazy(
  () => import("./admin/components/reports/PendingLeavesReport"),
);
const EmployeeNearestExpiryReport = lazy(
  () => import("./admin/components/reports/EmployeeNearestExpiryReport"),
);
const EmployeeUpcomingRenewalReport = lazy(
  () => import("./admin/components/reports/EmployeeUpcomingRenewalsReport"),
);
const OrgNearestExpiryReport = lazy(
  () => import("./admin/components/reports/CompanyNearestExpiryReport"),
);
const OrgUpcomingRenewalReport = lazy(
  () => import("./admin/components/reports/CompanyUpcomingRenewalsReport"),
);
const AdminWFH = lazy(() => import("./admin/pages/WFH"));
const Settings = lazy(() => import("./admin/pages/Settings"));
const RoleManagement = lazy(() => import("./admin/pages/RoleManagement"));
const ModuleManagement = lazy(() => import("./admin/pages/ModuleManagement"));
const PayrollDashboard = lazy(() => import("./admin/pages/PayrollDashboard"));
const PayrollList = lazy(() => import("./admin/pages/PayrollList"));
const AddPayroll = lazy(() => import("./admin/pages/AddPayroll"));
const PayrollDetails = lazy(() => import("./admin/pages/PayrollDetails"));
const EditPayroll = lazy(() => import("./admin/pages/EditPayroll"));
const OnboardingInitalize = lazy(
  () => import("./admin/components/onboarding/Onboarding"),
);
const Onboarding = lazy(() => import("./admin/pages/Onboarding"));
const Offboarding = lazy(() => import("./admin/pages/Offboarding"));
const OffboardingInitiation = lazy(
  () => import("./admin/components/offboarding/OffboardingInitiation"),
);
const OffboardingChecklistManager = lazy(
  () => import("./admin/components/offboarding/OffboardingChecklistManager"),
);
const AssetManagement = lazy(() => import("./admin/pages/AssetManagement"));
const AssetTypeManagement = lazy(
  () => import("./admin/pages/AssetTypeManagement"),
);
const VisaCancellationAndExit = lazy(
  () => import("./admin/components/offboarding/VisaCancellationAndExit"),
);
const OffboardingChecklist = lazy(
  () => import("./admin/components/offboarding/OffboardingChecklist"),
);
const AssetReturn = lazy(
  () => import("./admin/components/offboarding/AssetReturn"),
);
const ExitInterview = lazy(
  () => import("./admin/components/offboarding/ExitInterview"),
);
const FinalSettlement = lazy(
  () => import("./admin/components/offboarding/FinalSettlement"),
);
const LettersAndClearance = lazy(
  () => import("./admin/components/offboarding/LettersAndClearance"),
);
const Handover = lazy(() => import("./admin/components/offboarding/Handover"));
const LeaveCheck = lazy(
  () => import("./admin/components/offboarding/LeaveCheck"),
);
const AccessRemoval = lazy(
  () => import("./admin/components/offboarding/AccessRemoval"),
);
const ChecklistCategories = lazy(
  () => import("./admin/pages/ChecklistCategoriesManagement"),
);
const Tasks = lazy(() => import("./admin/pages/Tasks"));
const Projects = lazy(() => import("./admin/pages/Projects"));
const ProjectTasks = lazy(
  () => import("./admin/components/projects/ProjectTasks"),
);
const ProjectsTasks = lazy(() => import("./admin/pages/ProjectTasks"));
const Notifications = lazy(() => import("./admin/pages/Notifications"));

const CrmDashboard = lazy(() => import("./admin/pages/CRM/CrmDashboard"));
const CrmLeads = lazy(() => import("./admin/pages/CRM/Leads"));
const AddLead = lazy(() => import("./admin/pages/CRM/AddLead"));
const LeadDetail = lazy(() => import("./admin/pages/CRM/LeadDetail"));
const CrmCustomers = lazy(() => import("./admin/pages/CRM/Customers"));
const AddCustomer = lazy(() => import("./admin/pages/CRM/AddCustomer"));
const CustomerDetail = lazy(() => import("./admin/pages/CRM/CustomerDetail"));
const CrmOpportunities = lazy(() => import("./admin/pages/CRM/Opportunities"));
const AddOpportunity = lazy(() => import("./admin/pages/CRM/AddOpportunity"));
const OpportunityDetail = lazy(
  () => import("./admin/pages/CRM/OpportunityDetail"),
);
const CrmActivities = lazy(() => import("./admin/pages/CRM/Activities"));
const CrmQuotations = lazy(() => import("./admin/pages/CRM/Quotations"));
const AddQuotation = lazy(() => import("./admin/pages/CRM/AddQuotation"));
const ViewQuotation = lazy(() => import("./admin/pages/CRM/QuatationDetails"));
const CrmProducts = lazy(() => import("./admin/pages/CRM/Products"));
const CrmReports = lazy(() => import("./admin/pages/CRM/CrmReports"));
const CrmSettings = lazy(() => import("./admin/pages/CRM/CrmSettings"));
const CrmProposals = lazy(() => import("./admin/pages/CRM/Proposals"));
const Meetings = lazy(() => import("./admin/pages/Meetings"));


const SubscriptionsAdminPage = lazy(
  () => import("./admin/pages/SubscriptionsAdminPage"),
);
const SubscribersPage  = lazy(
  () => import("./admin/pages/SubscribersPage"),
);


// 👇 NEW: Accounts module
const AccountsDashboard = lazy(
  () => import("./admin/pages/accounts/AccountsDashboard"),
);
const Items = lazy(() => import("./admin/pages/accounts/ItemsPage"));
const AddItems = lazy(
  () => import("./admin/components/accounts/items/ItemForm"),
);
const ItemViewPage = lazy(
  () => import("./admin/components/accounts/items/ItemViewPage"),
);

const CustomersPage = lazy(
  () => import("./admin/pages/accounts/CustomersPage"),
);
const CustomerForm = lazy(
  () => import("./admin/components/accounts/customers/CustomerForm"),
);

const QuotesPage = lazy(() => import("./admin/pages/accounts/QuotesPage"));
const QuoteForm = lazy(
  () => import("./admin/components/accounts/quotes/QuoteForm"),
);

const SalesOrdersPage = lazy(
  () => import("./admin/pages/accounts/SalesOrdersPage"),
);
const SalesOrderForm = lazy(
  () => import("./admin/components/accounts/salesOrder/SalesOrderForm"),
);

const InvoicesPage = lazy(() => import("./admin/pages/accounts/InvoicesPage"));
const InvoiceForm = lazy(
  () => import("./admin/components/accounts/invoice/InvoiceForm"),
);

const RecurringInvoicesPage = lazy(
  () => import("./admin/pages/accounts/RecurringInvoicesPage"),
);
const RecurringInvoiceForm = lazy(
  () =>
    import("./admin/components/accounts/recurringInvoice/RecurringInvoiceForm"),
);

const DeliveryChallansPage = lazy(
  () => import("./admin/pages/accounts/DeliveryChallansPage"),
);
const DeliveryChallanForm = lazy(
  () =>
    import("./admin/components/accounts/deliveryChallan/DeliveryChallanForm"),
);

const PaymentsReceivedPage = lazy(
  () => import("./admin/pages/accounts/PaymentsReceivedPage"),
);
const PaymentReceivedForm = lazy(
  () =>
    import("./admin/components/accounts/paymentReceived/PaymentReceivedForm"),
);

const CreditNotesPage = lazy(
  () => import("./admin/pages/accounts/CreditNotesPage"),
);
const CreditNoteForm = lazy(
  () => import("./admin/components/accounts/creditNotes/CreditNoteForm"),
);

const VendorsPage = lazy(() => import("./admin/pages/accounts/VendorsPage"));
const VendorForm = lazy(
  () => import("./admin/components/accounts/vendors/VendorForm"),
);

const ExpensesPage = lazy(() => import("./admin/pages/accounts/ExpensesPage"));
const ExpenseForm = lazy(
  () => import("./admin/components/accounts/expenses/ExpenseForm"),
);

const RecurringExpensesPage = lazy(
  () => import("./admin/pages/accounts/RecurringExpensesPage"),
);
const RecurringExpenseForm = lazy(
  () =>
    import("./admin/components/accounts/recurringExpense/RecurringExpenseForm"),
);

const BillsPage = lazy(() => import("./admin/pages/accounts/BillsPage"));
const BillsForm = lazy(
  () => import("./admin/components/accounts/bills/BillForm"),
);

const RecurringBillsPage = lazy(
  () => import("./admin/pages/accounts/RecurringBillPage"),
);
const RecurringBillsForm = lazy(
  () => import("./admin/components/accounts/recurringBills/RecurringBillForm"),
);

const PaymentsMadePage = lazy(
  () => import("./admin/pages/accounts/PaymentsMadePage"),
);
const PaymentsMadeForm = lazy(
  () => import("./admin/components/accounts/paymentsMade/PaymentForm"),
);

const VendorCreditsPage = lazy(
  () => import("./admin/pages/accounts/VendorCreditsPage"),
);
const VendorCreditsForm = lazy(
  () => import("./admin/components/accounts/vendorCredits/VendorCreditForm"),
);

const ProjectsPage = lazy(() => import("./admin/pages/accounts/ProjectsPage"));
const ProjectsForm = lazy(
  () => import("./admin/components/accounts/time-tracking/ProjectForm"),
);

const TimeSheetPage = lazy(
  () => import("./admin/pages/accounts/TimesheetPage"),
);

const BankingPage = lazy(() => import("./admin/pages/accounts/BankingPage"));
const BankingForm = lazy(
  () => import("./admin/components/accounts/banking/AddBankForm"),
);

const ManualJournalPage = lazy(
  () => import("./admin/pages/accounts/ManualJournalsPage"),
);
const ManualJournalForm = lazy(
  () => import("./admin/components/accounts/accountant/JournalForm"),
);

const BulkUpdatePage = lazy(
  () => import("./admin/pages/accounts/BulkUpdatePage"),
);

const CurrencyAdjustmentsPage = lazy(
  () => import("./admin/pages/accounts/CurrencyAdjustmentsPage"),
);
const ChartOfAccountsPage = lazy(
  () => import("./admin/pages/accounts/ChartOfAccounts"),
);

const BudgetsPage = lazy(() => import("./admin/pages/accounts/BudgetsPage"));
const BudgetForm = lazy(
  () => import("./admin/components/accounts/budget/BudgetForm"),
);
const BudgetView = lazy(
  () => import("./admin/components/accounts/budget/BudgetView"),
);

const TransactionLockingPage = lazy(
  () => import("./admin/pages/accounts/TransactionLockingPage"),
);

const PurchaseOrdersPage = lazy(
  () => import("./admin/pages/accounts/PurchaseOrdersPage"),
);
const PurchaseOrdersForm = lazy(
  () => import("./admin/components/accounts/purchaseOrders/PurchaseOrderForm"),
);

const JournalEntries = lazy(
  () => import("./admin/pages/accounts/JournalEntries"),
);
const AccountDocumentsPage = lazy(
  () => import("./admin/pages/accounts/DocumentsPage"),
);
const Incomes = lazy(() => import("./admin/pages/accounts/Incomes"));
const Expenses = lazy(() => import("./admin/pages/accounts/Expenses"));
const GeneralLedger = lazy(
  () => import("./admin/pages/accounts/GeneralLedger"),
);
const TrialBalance = lazy(() => import("./admin/pages/accounts/TrialBalance"));
const AccountsReports = lazy(
  () => import("./admin/pages/accounts/ReportsCenterPage"),
);
const AccountsSettings  = lazy(() => import("./admin/pages/accounts/AccountSettings"));
const EmployeeSchedules  = lazy(() => import("./admin/pages/EmployeeSchedules"));

// Lazy load pages - Employee
const EmployeeDashboard = lazy(() => import("./employee/pages/Dashboard"));
const EmployeeLeaves = lazy(() => import("./employee/pages/Leaves"));
const RequestLeave = lazy(() => import("./employee/pages/RequestLeave"));
const EmployeeProfile = lazy(() => import("./employee/pages/Profile"));
const EmployeeWFH = lazy(() => import("./employee/pages/WFH"));
const EmployeeTaskReports = lazy(() => import("./employee/pages/TaskReports"));
const EmployeeTasks = lazy(() => import("./employee/pages/Tasks"));
const EmployeeNotifications = lazy(
  () => import("./employee/pages/Notifications"),
);
const AttendanceRequests = lazy(
  () => import("./employee/pages/AttendanceRequests"),
);
const MyPayroll = lazy(() => import("./employee/pages/MyPayroll"));
const Warnings = lazy(() => import("./admin/pages/Warnings"));
const EmployeeWarnings = lazy(() => import("./employee/pages/Warnings"));
const AdminOvertimeClaims = lazy(() => import("./admin/pages/OvertimeClaims"));
const EmployeeOvertimeClaims = lazy(() => import("./employee/pages/OvertimeClaims"));
const AdminLeaveEncashment = lazy(() => import("./admin/pages/LeaveEncashment"));
const EmployeeLeaveEncashment = lazy(() => import("./employee/pages/LeaveEncashment"));
const AdminCompanyDocuments = lazy(() => import("./admin/pages/CompanyDocuments"));
const AdminCompanySurveys = lazy(() => import("./admin/pages/CompanySurveys"));
const EmployeeCompanySurveys = lazy(() => import("./employee/pages/CompanySurveys"));
const AdminProfileUpdateRequests = lazy(() => import("./admin/pages/ProfileUpdateRequests"));
const EmployeeProfileUpdateRequest = lazy(() => import("./employee/pages/ProfileUpdateRequest"));
const MyMeetings = lazy(() => import("./employee/pages/MyMeetings"));
const MySubscriptionPage   = lazy(
  () => import("./employee/pages/MySubscriptionPage"),
);

// Custom wrapper for lazy-loaded components
const LazyWrapper = ({ children }) => {
  return <Suspense fallback={<Loader fullScreen />}>{children}</Suspense>;
};

function App() {
  const { theme } = useTheme();
  const dispatch = useDispatch();
  const { loading: authLoading, user } = useSelector((state) => state.auth);
  const [initialLoad, setInitialLoad] = useState(true);

  useEffect(() => {
    dispatch(initializeAuth());
  }, [dispatch]);

  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  // Handle initial app load
  useEffect(() => {
    const timer = setTimeout(() => {
      setInitialLoad(false);
    }, 500);
    return () => clearTimeout(timer);
  }, []);

  // Show only one loader during initial auth check
  if (authLoading && initialLoad) {
    return <Loader fullScreen />;
  }

  return (
    <ThemeProvider>
      {/* <FeatureAnnouncement /> */}
      <Routes>
        {/* Public Routes - No lazy loading for login */}
        <Route path="/" element={<Login />} />
        <Route path="/login" element={<Login />} />

        {/* Admin Routes - Layout wrapper */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute requiredType="admin">
              <LazyWrapper>
                <AdminLayout />
              </LazyWrapper>
            </ProtectedRoute>
          }
        >
          {/* Admin nested routes */}
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="employees" element={<Employees />} />
          <Route path="employees/add-employee" element={<AddEmployee />} />
          <Route
            path="employees/onboarding-initiation"
            element={<OnboardingInitalize />}
          />
          <Route path="employees/onboarding">
            <Route index element={<OnboardingDashboard />} />
            <Route path=":section" element={<OnboardingInitalize />} />
          </Route>
          <Route path="employees/offboarding" element={<Offboarding />} />
          <Route
            path="employees/offboarding-initiation"
            element={<OffboardingInitiation />}
          />
          <Route
            path="employees/offboarding-checklist-manager"
            element={<OffboardingChecklistManager />}
          />
          <Route
            path="employees/checklist-categories"
            element={<ChecklistCategories />}
          />
          <Route
            path="employees/asset-management"
            element={<AssetManagement />}
          />
          <Route
            path="employees/assets/types"
            element={<AssetTypeManagement />}
          />
          <Route
            path="employees/visa-cancellation"
            element={<VisaCancellationAndExit />}
          />
          <Route
            path="employees/offboarding-checklist"
            element={<OffboardingChecklist />}
          />
          <Route path="employees/asset-return" element={<AssetReturn />} />
          <Route path="employees/exit-interview" element={<ExitInterview />} />
          <Route
            path="employees/final-settlement"
            element={<FinalSettlement />}
          />
          <Route
            path="employees/letters-and-clearance"
            element={<LettersAndClearance />}
          />
          <Route path="employees/offboarding/handover" element={<Handover />} />
          <Route
            path="employees/offboarding/leave-check"
            element={<LeaveCheck />}
          />
          <Route
            path="employees/offboarding/access-removal"
            element={<AccessRemoval />}
          />
          <Route path="employees/edit/:id" element={<EditEmployee />} />
          <Route path="employees/:id" element={<EmployeeDetails />} />
          <Route path="organizations" element={<Organizations />} />
          <Route
            path="organizations/add-organization"
            element={<AddOrganization />}
          />
          <Route
            path="organizations/edit-organization/:id"
            element={<EditOrganization />}
          />
          <Route
            path="organizations/:organizationId/companies"
            element={<Companies />}
          />
          <Route
            path="organizations/:organizationId/add-company"
            element={<AddCompany />}
          />
          <Route
            path="organizations/:organizationId/edit-company/:id"
            element={<EditCompany />}
          />
          <Route path="documents" element={<Agreements />} />
          <Route path="company-documents" element={<AdminCompanyDocuments />} />
          <Route path="company-surveys" element={<AdminCompanySurveys />} />
          <Route path="profile-update-requests" element={<AdminProfileUpdateRequests />} />
          <Route path="documents/add-agreement" element={<AddAgreement />} />
          <Route
            path="documents/edit-agreement/:id"
            element={<EditAgreement />}
          />
          <Route path="attendances" element={<Attendances />} />
          <Route path="designations" element={<Designations />} />
          <Route path="departments" element={<Departments />} />
          <Route path="task-reports" element={<TaskReports />} />
          <Route path="reports" element={<Reports />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="projects" element={<Projects />} />
          <Route path="project-tasks" element={<ProjectsTasks />} />
          <Route path="projects/:id/tasks" element={<ProjectTasks />} />
          <Route
            path="reports/employee-details"
            element={<EmployeeDetailsReport />}
          />
          <Route
            path="reports/attendance-reports"
            element={<AttendanceReport />}
          />
          <Route path="reports/task-reports" element={<TaskReport />} />
          <Route
            path="reports/leave-requests-reports"
            element={<LeaveRequestReport />}
          />
          <Route
            path="reports/pending-leaves-reports"
            element={<PendingLeaveReport />}
          />
          <Route
            path="reports/employee-near-expiry"
            element={<EmployeeNearestExpiryReport />}
          />
          <Route
            path="reports/employee-upcoming-renewals"
            element={<EmployeeUpcomingRenewalReport />}
          />
          <Route
            path="reports/organization-near-expiry"
            element={<OrgNearestExpiryReport />}
          />
          <Route
            path="reports/organization-upcoming-renewals"
            element={<OrgUpcomingRenewalReport />}
          />
          <Route path="leaves" element={<Leaves />} />
          <Route path="leaves/leave-types" element={<LeaveTypeManagement />} />
          <Route path="leaves/allocations" element={<LeaveAllocations />} />
          <Route path="leaves/leave-policies" element={<LeavePolicy />} />
          <Route
            path="leaves/allocations/:id"
            element={<EditLeaveAllocation />}
          />
          <Route path="payroll" element={<PayrollDashboard />} />
          <Route path="payroll/add" element={<AddPayroll />} />
          <Route path="payroll/details/:id" element={<PayrollDetails />} />
          <Route path="payroll/edit/:id" element={<EditPayroll />} />
          <Route path="payroll/:year/:month" element={<PayrollList />} />
          <Route path="wfh" element={<AdminWFH />} />
          <Route
            path="attendance-requests"
            element={<AttendanceRequests isAdmin={true} />}
          />
          <Route path="wfh-requests" element={<AdminWFH />} />
          <Route path="settings" element={<Settings />} />
          <Route path="role-management" element={<RoleManagement />} />
          <Route path="modules" element={<ModuleManagement />} />
          <Route path="warnings" element={<Warnings />} />
          <Route path="shifts" element={<ShiftManagement />} />
          <Route path="overtime-claims" element={<AdminOvertimeClaims />} />
          <Route path="leave-encashment" element={<AdminLeaveEncashment />} />
          <Route path="multi-punch" element={<MultiplePunchReview />} />
          <Route path="hr-analytics" element={<HrAnalyticsReports />} />

          <Route path="crm/dashboard" element={<CrmDashboard />} />
          <Route path="crm">
            <Route path="dashboard" element={<CrmDashboard />} />
            <Route path="leads" element={<CrmLeads />} />
            <Route path="leads/new" element={<AddLead />} />
            <Route path="leads/:leadId" element={<LeadDetail />} />
            <Route path="leads/:leadId/edit" element={<AddLead />} />
            <Route path="customers" element={<CrmCustomers />} />
            <Route path="customers/new" element={<AddCustomer />} />
            <Route path="customers/:customerId" element={<CustomerDetail />} />
            <Route
              path="customers/:customerId/edit"
              element={<AddCustomer />}
            />
            <Route path="opportunities" element={<CrmOpportunities />} />
            <Route path="opportunities/new" element={<AddOpportunity />} />
            <Route
              path="opportunities/:opportunityId"
              element={<OpportunityDetail />}
            />
            <Route
              path="opportunities/:opportunityId/edit"
              element={<AddOpportunity />}
            />
            <Route path="activities" element={<CrmActivities />} />
            <Route path="quotations" element={<CrmQuotations />} />
            <Route path="quotations/new" element={<AddQuotation />} />
            <Route path="quotations/:id" element={<ViewQuotation />} />
            <Route path="quotations/:id/edit" element={<AddQuotation />} />
            <Route path="products" element={<CrmProducts />} />
            <Route path="reports" element={<CrmReports />} />
            <Route path="settings" element={<CrmSettings />} />
            <Route path="proposals" element={<CrmProposals />} />
          </Route>
          <Route path="meetings" element={<Meetings />} />
          <Route path="subscriptions" element={<SubscriptionsAdminPage />} />
          <Route
            path="subscriptions/plans"
            element={<SubscriptionsAdminPage />}
          />
          <Route path="subscriptions/subscribers" element={<SubscribersPage />} />

          {/* ───────────── ACCOUNTS ───────────── */}
          <Route
            path="accounts"
            element={<Navigate to="/admin/accounts/dashboard" replace />}
          />
          <Route path="accounts/dashboard" element={<AccountsDashboard />} />
          <Route path="accounts/items" element={<Items />} />
          <Route path="accounts/items/new" element={<AddItems />} />
          <Route path="accounts/items/edit/:id" element={<AddItems />} />
          <Route path="accounts/items/view/:id" element={<ItemViewPage />} />

          <Route path="accounts/sales/customers" element={<CustomersPage />} />
          <Route
            path="accounts/sales/customers/new"
            element={<CustomerForm />}
          />
          <Route
            path="accounts/sales/customers/edit/:id"
            element={<CustomerForm />}
          />

          <Route path="accounts/sales/quotes" element={<QuotesPage />} />
          <Route path="accounts/sales/quotes/new" element={<QuoteForm />} />
          <Route
            path="accounts/sales/quotes/edit/:id"
            element={<QuoteForm />}
          />

          <Route path="accounts/sales/orders" element={<SalesOrdersPage />} />
          <Route
            path="accounts/sales/orders/new"
            element={<SalesOrderForm />}
          />
          <Route
            path="accounts/sales/orders/edit/:id"
            element={<SalesOrderForm />}
          />

          <Route path="accounts/sales/invoices" element={<InvoicesPage />} />
          <Route path="accounts/sales/invoices/new" element={<InvoiceForm />} />
          <Route
            path="accounts/sales/invoices/edit/:id"
            element={<InvoiceForm />}
          />

          <Route
            path="accounts/sales/recurring"
            element={<RecurringInvoicesPage />}
          />
          <Route
            path="accounts/sales/recurring/new"
            element={<RecurringInvoiceForm />}
          />
          <Route
            path="accounts/sales/recurring/edit/:id"
            element={<RecurringInvoiceForm />}
          />

          <Route
            path="accounts/sales/challans"
            element={<DeliveryChallansPage />}
          />
          <Route
            path="accounts/sales/challans/new"
            element={<DeliveryChallanForm />}
          />
          <Route
            path="accounts/sales/challans/edit/:id"
            element={<DeliveryChallanForm />}
          />

          <Route
            path="accounts/sales/payments"
            element={<PaymentsReceivedPage />}
          />
          <Route
            path="accounts/sales/payments/new"
            element={<PaymentReceivedForm />}
          />
          <Route
            path="accounts/sales/payments/edit/:id"
            element={<PaymentReceivedForm />}
          />

          <Route
            path="accounts/sales/credit-notes"
            element={<CreditNotesPage />}
          />
          <Route
            path="accounts/sales/credit-notes/new"
            element={<CreditNoteForm />}
          />
          <Route
            path="accounts/sales/credit-notes/edit/:id"
            element={<CreditNoteForm />}
          />

          <Route path="accounts/purchases/vendors" element={<VendorsPage />} />
          <Route
            path="accounts/purchases/vendors/new"
            element={<VendorForm />}
          />
          <Route
            path="accounts/purchases/vendors/edit/:id"
            element={<VendorForm />}
          />

          <Route
            path="accounts/purchases/expenses"
            element={<ExpensesPage />}
          />
          <Route
            path="accounts/purchases/expenses/new"
            element={<ExpenseForm />}
          />
          <Route
            path="accounts/purchases/expenses/edit/:id"
            element={<ExpenseForm />}
          />

          <Route
            path="accounts/purchases/recurring-expenses"
            element={<RecurringExpensesPage />}
          />
          <Route
            path="accounts/purchases/recurring-expenses/new"
            element={<RecurringExpenseForm />}
          />
          <Route
            path="accounts/purchases/recurring-expenses/edit/:id"
            element={<RecurringExpenseForm />}
          />

          <Route path="accounts/purchases/bills" element={<BillsPage />} />
          <Route path="accounts/purchases/bills/new" element={<BillsForm />} />
          <Route
            path="accounts/purchases/bills/edit/:id"
            element={<BillsForm />}
          />

          <Route
            path="accounts/purchases/recurring-bills"
            element={<RecurringBillsPage />}
          />
          <Route
            path="accounts/purchases/recurring-bills/new"
            element={<RecurringBillsForm />}
          />
          <Route
            path="accounts/purchases/recurring-bills/edit/:id"
            element={<RecurringBillsForm />}
          />

          <Route
            path="accounts/purchases/payments-made"
            element={<PaymentsMadePage />}
          />
          <Route
            path="accounts/purchases/payments-made/new"
            element={<PaymentsMadeForm />}
          />
          <Route
            path="accounts/purchases/payments-made/edit/:id"
            element={<PaymentsMadeForm />}
          />

          <Route
            path="accounts/purchases/vendor-credits"
            element={<VendorCreditsPage />}
          />
          <Route
            path="accounts/purchases/vendor-credits/new"
            element={<VendorCreditsForm />}
          />
          <Route
            path="accounts/purchases/vendor-credits/edit/:id"
            element={<VendorCreditsForm />}
          />

          <Route
            path="accounts/time-tracking/projects"
            element={<ProjectsPage />}
          />
          <Route
            path="accounts/time-tracking/projects/new"
            element={<ProjectsForm />}
          />
          <Route
            path="accounts/time-tracking/projects/edit/:id"
            element={<ProjectsForm />}
          />

          <Route
            path="accounts/time-tracking/timesheet"
            element={<TimeSheetPage />}
          />

          <Route path="accounts/banking" element={<BankingPage />} />
          <Route path="accounts/banking/new" element={<BankingForm />} />
          <Route path="accounts/banking/:id" element={<BankingForm />} />

          <Route
            path="accounts/accountant/manual-journals"
            element={<ManualJournalPage />}
          />
          <Route
            path="accounts/accountant/manual-journals/new"
            element={<ManualJournalForm />}
          />
          <Route
            path="accounts/accountant/manual-journals/edit/:id"
            element={<ManualJournalForm />}
          />

          <Route
            path="accounts/accountant/bulk-update"
            element={<BulkUpdatePage />}
          />

          <Route
            path="accounts/accountant/currency-adjustments"
            element={<CurrencyAdjustmentsPage />}
          />

          <Route
            path="accounts/accountant/chart-of-accounts"
            element={<ChartOfAccountsPage />}
          />

          <Route path="accounts/accountant/budgets" element={<BudgetsPage />} />
          <Route
            path="accounts/accountant/budgets/new"
            element={<BudgetForm />}
          />
          <Route
            path="accounts/accountant/budgets/edit/:id"
            element={<BudgetForm />}
          />
          <Route
            path="accounts/accountant/budgets/:id"
            element={<BudgetView />}
          />

          <Route
            path="accounts/accountant/transaction-locking"
            element={<TransactionLockingPage />}
          />

          <Route
            path="accounts/purchases/purchase-orders"
            element={<PurchaseOrdersPage />}
          />
          <Route
            path="accounts/purchases/purchase-orders/new"
            element={<PurchaseOrdersForm />}
          />
          <Route
            path="accounts/purchases/purchase-orders/edit/:id"
            element={<PurchaseOrdersForm />}
          />

          <Route
            path="accounts/chart-of-accounts"
            element={<ChartOfAccountsPage />}
          />

          <Route path="accounts/documents" element={<AccountDocumentsPage />} />
          <Route path="accounts/journal-entries" element={<JournalEntries />} />
          <Route path="accounts/incomes" element={<Incomes />} />
          <Route path="accounts/expenses" element={<Expenses />} />
          <Route path="accounts/general-ledger" element={<GeneralLedger />} />
          <Route path="accounts/trial-balance" element={<TrialBalance />} />
          <Route path="accounts/reports" element={<AccountsReports />} />
          <Route path="accounts/settings" element={<AccountsSettings />} />
          <Route path="employee-schedules" element={<EmployeeSchedules />} />

        </Route>

        {/* Employee Routes - Layout wrapper */}
        <Route
          path="/employee"
          element={
            <ProtectedRoute requiredType="employee">
              <LazyWrapper>
                <EmployeeLayout />
              </LazyWrapper>
            </ProtectedRoute>
          }
        >
          {/* Employee nested routes */}
          <Route
            index
            element={<Navigate to="/employee/dashboard" replace />}
          />
          <Route path="dashboard" element={<EmployeeDashboard />} />
          <Route path="leave-management" element={<Leaves />} />
          <Route path="leaves/allocations" element={<LeaveAllocations />} />
          <Route
            path="leaves/allocations/:id"
            element={<EditLeaveAllocation />}
          />
          <Route path="leaves" element={<EmployeeLeaves />} />
          <Route path="leaves/leave-types" element={<LeaveTypeManagement />} />
          <Route path="leaves/leave-policies" element={<LeavePolicy />} />
          <Route path="request-leave" element={<RequestLeave />} />
          <Route path="wfh" element={<EmployeeWFH />} />
          <Route path="my-tasks" element={<EmployeeTaskReports />} />
          <Route path="task-reports" element={<TaskReports />} />
          <Route path="tasks" element={<EmployeeTasks />} />
          <Route path="notifications" element={<EmployeeNotifications />} />
          <Route path="profile" element={<EmployeeProfile />} />
          <Route
            path="my-attendance-requests"
            element={<AttendanceRequests />}
          />
          <Route
            path="attendance-requests"
            element={<AttendanceRequests isAdmin={true} />}
          />
          <Route path="organizations" element={<Organizations />} />
          <Route path="my-warnings" element={<EmployeeWarnings />} />
          <Route path="overtime-claims" element={<EmployeeOvertimeClaims />} />
          <Route path="leave-encashment" element={<EmployeeLeaveEncashment />} />
          <Route path="company-surveys" element={<EmployeeCompanySurveys />} />
          <Route path="profile-update-request" element={<EmployeeProfileUpdateRequest />} />

          {/* Employee Offboarding Routes */}
          <Route path="offboarding" element={<Offboarding />} />
          <Route path="employees/offboarding" element={<Offboarding />} />
          <Route
            path="employees/offboarding-initiation"
            element={<OffboardingInitiation />}
          />
          <Route
            path="employees/offboarding-checklist-manager"
            element={<OffboardingChecklistManager />}
          />
          <Route
            path="employees/checklist-categories"
            element={<ChecklistCategories />}
          />
          <Route
            path="employees/asset-management"
            element={<AssetManagement />}
          />
          <Route
            path="employees/assets/types"
            element={<AssetTypeManagement />}
          />
          <Route
            path="employees/visa-cancellation"
            element={<VisaCancellationAndExit />}
          />
          <Route
            path="employees/offboarding-checklist"
            element={<OffboardingChecklist />}
          />
          <Route path="employees/asset-return" element={<AssetReturn />} />
          <Route path="employees/exit-interview" element={<ExitInterview />} />
          <Route
            path="employees/final-settlement"
            element={<FinalSettlement />}
          />
          <Route
            path="employees/letters-and-clearance"
            element={<LettersAndClearance />}
          />
          <Route path="employees/offboarding/handover" element={<Handover />} />
          <Route
            path="employees/offboarding/leave-check"
            element={<LeaveCheck />}
          />
          <Route
            path="employees/offboarding/access-removal"
            element={<AccessRemoval />}
          />

          {/* Add admin-style routes for HR managers */}
          <Route path="employees" element={<Employees />} />
          <Route path="employees/add-employee" element={<AddEmployee />} />
          <Route path="employees/edit/:id" element={<EditEmployee />} />
          <Route path="employees/:id" element={<EmployeeDetails />} />

          <Route path="onboarding">
            <Route index element={<OnboardingDashboard />} />
            <Route path=":section" element={<OnboardingInitalize />} />
          </Route>

          <Route
            path="employees/onboarding-initiation"
            element={<OnboardingInitalize />}
          />
          <Route path="attendance" element={<Attendances />} />
          <Route path="documents" element={<Agreements />} />
          <Route path="company-documents" element={<AdminCompanyDocuments />} />
          <Route path="company-surveys" element={<AdminCompanySurveys />} />
          <Route path="profile-update-requests" element={<AdminProfileUpdateRequests />} />
          <Route path="documents/add-agreement" element={<AddAgreement />} />
          <Route
            path="documents/edit-agreement/:id"
            element={<EditAgreement />}
          />
          <Route path="reports" element={<Reports />} />
          <Route path="my-payroll" element={<MyPayroll />} />
          <Route path="settings" element={<Settings />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:id/tasks" element={<ProjectTasks />} />
          <Route path="project-tasks" element={<ProjectsTasks />} />
          <Route
            path="reports/employee-details"
            element={<EmployeeDetailsReport />}
          />
          <Route
            path="reports/attendance-reports"
            element={<AttendanceReport />}
          />
          <Route path="reports/task-reports" element={<TaskReport />} />
          <Route
            path="reports/leave-requests-reports"
            element={<LeaveRequestReport />}
          />
          <Route
            path="reports/pending-leaves-reports"
            element={<PendingLeaveReport />}
          />
          <Route
            path="reports/employee-near-expiry"
            element={<EmployeeNearestExpiryReport />}
          />
          <Route
            path="reports/employee-upcoming-renewals"
            element={<EmployeeUpcomingRenewalReport />}
          />
          <Route
            path="reports/organization-near-expiry"
            element={<OrgNearestExpiryReport />}
          />
          <Route
            path="reports/organization-upcoming-renewals"
            element={<OrgUpcomingRenewalReport />}
          />
          <Route path="designations" element={<Designations />} />
          <Route path="departments" element={<Departments />} />
          <Route
            path="organizations/add-organization"
            element={<AddOrganization />}
          />
          <Route
            path="organizations/edit-organization/:id"
            element={<EditOrganization />}
          />
          <Route
            path="organizations/:organizationId/companies"
            element={<Companies />}
          />
          <Route
            path="organizations/:organizationId/add-company"
            element={<AddCompany />}
          />
          <Route
            path="organizations/:organizationId/edit-company/:id"
            element={<EditCompany />}
          />
          <Route path="warnings" element={<Warnings />} />
          <Route path="shifts" element={<ShiftManagement />} />
          <Route path="multi-punch" element={<MultiplePunchReview />} />
          <Route path="hr-analytics" element={<HrAnalyticsReports />} />

          <Route path="crm/dashboard" element={<CrmDashboard />} />
          <Route path="crm">
            <Route path="dashboard" element={<CrmDashboard />} />
            <Route path="leads" element={<CrmLeads />} />
            <Route path="leads/new" element={<AddLead />} />
            <Route path="leads/:leadId" element={<LeadDetail />} />
            <Route path="leads/:leadId/edit" element={<AddLead />} />
            <Route path="customers" element={<CrmCustomers />} />
            <Route path="customers/new" element={<AddCustomer />} />
            <Route path="customers/:customerId" element={<CustomerDetail />} />
            <Route
              path="customers/:customerId/edit"
              element={<AddCustomer />}
            />
            <Route path="opportunities" element={<CrmOpportunities />} />
            <Route path="opportunities/new" element={<AddOpportunity />} />
            <Route
              path="opportunities/:opportunityId"
              element={<OpportunityDetail />}
            />
            <Route
              path="opportunities/:opportunityId/edit"
              element={<AddOpportunity />}
            />
            <Route path="activities" element={<CrmActivities />} />
            <Route path="quotations" element={<CrmQuotations />} />
            <Route path="quotations/new" element={<AddQuotation />} />
            <Route path="quotations/:id" element={<ViewQuotation />} />
            <Route path="quotations/:id/edit" element={<AddQuotation />} />
            <Route path="products" element={<CrmProducts />} />
            <Route path="reports" element={<CrmReports />} />
            <Route path="settings" element={<CrmSettings />} />
            <Route path="proposals" element={<CrmProposals />} />
          </Route>
          <Route path="meetings" element={<Meetings />} />
          <Route path="my-meetings" element={<MyMeetings />} />

          <Route path="subscriptions" element={<SubscriptionsAdminPage />} />
          <Route
            path="subscriptions/plans"
            element={<SubscriptionsAdminPage />}
          />
          <Route path="subscriptions/subscribers" element={<SubscribersPage />} />
          <Route path="subscriptions/my-subscription" element={<MySubscriptionPage />} />

          {/* ───────────── ACCOUNTS ───────────── */}
          <Route
            path="accounts"
            element={<Navigate to="accounts/dashboard" replace />}
          />
          <Route path="accounts/dashboard" element={<AccountsDashboard />} />
          <Route path="accounts/items" element={<Items />} />
          <Route path="accounts/items/new" element={<AddItems />} />
          <Route path="accounts/items/edit/:id" element={<AddItems />} />
          <Route path="accounts/items/view/:id" element={<ItemViewPage />} />

          <Route path="accounts/sales/customers" element={<CustomersPage />} />
          <Route
            path="accounts/sales/customers/new"
            element={<CustomerForm />}
          />
          <Route
            path="accounts/sales/customers/edit/:id"
            element={<CustomerForm />}
          />

          <Route path="accounts/sales/quotes" element={<QuotesPage />} />
          <Route path="accounts/sales/quotes/new" element={<QuoteForm />} />
          <Route
            path="accounts/sales/quotes/edit/:id"
            element={<QuoteForm />}
          />

          <Route path="accounts/sales/orders" element={<SalesOrdersPage />} />
          <Route
            path="accounts/sales/orders/new"
            element={<SalesOrderForm />}
          />
          <Route
            path="accounts/sales/orders/edit/:id"
            element={<SalesOrderForm />}
          />

          <Route path="accounts/sales/invoices" element={<InvoicesPage />} />
          <Route path="accounts/sales/invoices/new" element={<InvoiceForm />} />
          <Route
            path="accounts/sales/invoices/edit/:id"
            element={<InvoiceForm />}
          />

          <Route
            path="accounts/sales/recurring"
            element={<RecurringInvoicesPage />}
          />
          <Route
            path="accounts/sales/recurring/new"
            element={<RecurringInvoiceForm />}
          />
          <Route
            path="accounts/sales/recurring/edit/:id"
            element={<RecurringInvoiceForm />}
          />

          <Route
            path="accounts/sales/challans"
            element={<DeliveryChallansPage />}
          />
          <Route
            path="accounts/sales/challans/new"
            element={<DeliveryChallanForm />}
          />
          <Route
            path="accounts/sales/challans/edit/:id"
            element={<DeliveryChallanForm />}
          />

          <Route
            path="accounts/sales/payments"
            element={<PaymentsReceivedPage />}
          />
          <Route
            path="accounts/sales/payments/new"
            element={<PaymentReceivedForm />}
          />
          <Route
            path="accounts/sales/payments/edit/:id"
            element={<PaymentReceivedForm />}
          />

          <Route
            path="accounts/sales/credit-notes"
            element={<CreditNotesPage />}
          />
          <Route
            path="accounts/sales/credit-notes/new"
            element={<CreditNoteForm />}
          />
          <Route
            path="accounts/sales/credit-notes/edit/:id"
            element={<CreditNoteForm />}
          />

          <Route path="accounts/purchases/vendors" element={<VendorsPage />} />
          <Route
            path="accounts/purchases/vendors/new"
            element={<VendorForm />}
          />
          <Route
            path="accounts/purchases/vendors/edit/:id"
            element={<VendorForm />}
          />

          <Route
            path="accounts/purchases/expenses"
            element={<ExpensesPage />}
          />
          <Route
            path="accounts/purchases/expenses/new"
            element={<ExpenseForm />}
          />
          <Route
            path="accounts/purchases/expenses/edit/:id"
            element={<ExpenseForm />}
          />

          <Route
            path="accounts/purchases/recurring-expenses"
            element={<RecurringExpensesPage />}
          />
          <Route
            path="accounts/purchases/recurring-expenses/new"
            element={<RecurringExpenseForm />}
          />
          <Route
            path="accounts/purchases/recurring-expenses/edit/:id"
            element={<RecurringExpenseForm />}
          />

          <Route path="accounts/purchases/bills" element={<BillsPage />} />
          <Route path="accounts/purchases/bills/new" element={<BillsForm />} />
          <Route
            path="accounts/purchases/bills/edit/:id"
            element={<BillsForm />}
          />

          <Route
            path="accounts/purchases/recurring-bills"
            element={<RecurringBillsPage />}
          />
          <Route
            path="accounts/purchases/recurring-bills/new"
            element={<RecurringBillsForm />}
          />
          <Route
            path="accounts/purchases/recurring-bills/edit/:id"
            element={<RecurringBillsForm />}
          />

          <Route
            path="accounts/purchases/payments-made"
            element={<PaymentsMadePage />}
          />
          <Route
            path="accounts/purchases/payments-made/new"
            element={<PaymentsMadeForm />}
          />
          <Route
            path="accounts/purchases/payments-made/edit/:id"
            element={<PaymentsMadeForm />}
          />

          <Route
            path="accounts/purchases/vendor-credits"
            element={<VendorCreditsPage />}
          />
          <Route
            path="accounts/purchases/vendor-credits/new"
            element={<VendorCreditsForm />}
          />
          <Route
            path="accounts/purchases/vendor-credits/edit/:id"
            element={<VendorCreditsForm />}
          />

          <Route
            path="accounts/time-tracking/projects"
            element={<ProjectsPage />}
          />
          <Route
            path="accounts/time-tracking/projects/new"
            element={<ProjectsForm />}
          />
          <Route
            path="accounts/time-tracking/projects/edit/:id"
            element={<ProjectsForm />}
          />

          <Route
            path="accounts/time-tracking/timesheet"
            element={<TimeSheetPage />}
          />

          <Route path="accounts/banking" element={<BankingPage />} />
          <Route path="accounts/banking/new" element={<BankingForm />} />

          <Route
            path="accounts/accountant/manual-journals"
            element={<ManualJournalPage />}
          />
          <Route
            path="accounts/accountant/manual-journals/new"
            element={<ManualJournalForm />}
          />
          <Route
            path="accounts/accountant/manual-journals/edit/:id"
            element={<ManualJournalForm />}
          />

          <Route
            path="accounts/accountant/bulk-update"
            element={<BulkUpdatePage />}
          />

          <Route
            path="accounts/accountant/currency-adjustments"
            element={<CurrencyAdjustmentsPage />}
          />

          <Route
            path="accounts/accountant/chart-of-accounts"
            element={<ChartOfAccountsPage />}
          />

          <Route path="accounts/accountant/budgets" element={<BudgetsPage />} />
          <Route
            path="accounts/accountant/budgets/new"
            element={<BudgetForm />}
          />
          <Route
            path="accounts/accountant/budgets/edit/:id"
            element={<BudgetForm />}
          />
          <Route
            path="accounts/accountant/budgets/:id"
            element={<BudgetView />}
          />

          <Route
            path="accounts/accountant/transaction-locking"
            element={<TransactionLockingPage />}
          />

          <Route
            path="accounts/purchases/purchase-orders"
            element={<PurchaseOrdersPage />}
          />
          <Route
            path="accounts/purchases/purchase-orders/new"
            element={<PurchaseOrdersForm />}
          />
          <Route
            path="accounts/purchases/purchase-orders/edit/:id"
            element={<PurchaseOrdersForm />}
          />

          <Route
            path="accounts/chart-of-accounts"
            element={<ChartOfAccountsPage />}
          />

          <Route path="accounts/documents" element={<AccountDocumentsPage />} />
          <Route path="accounts/journal-entries" element={<JournalEntries />} />
          <Route path="accounts/incomes" element={<Incomes />} />
          <Route path="accounts/expenses" element={<Expenses />} />
          <Route path="accounts/general-ledger" element={<GeneralLedger />} />
          <Route path="accounts/trial-balance" element={<TrialBalance />} />
          <Route path="accounts/reports" element={<AccountsReports />} />
          <Route path="accounts/settings" element={<AccountsSettings />} />
        </Route>

        <Route
          path="/admin/reports/employee-details"
          element={
            <ProtectedRoute>
              <LazyWrapper>
                {user?.type === "employee" ? (
                  <Navigate to="/employee/reports/employee-details" replace />
                ) : (
                  <Navigate to="/admin/reports/employee-details" replace />
                )}
              </LazyWrapper>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/reports/attendance-reports"
          element={
            <ProtectedRoute>
              <LazyWrapper>
                {user?.type === "employee" ? (
                  <Navigate to="/employee/reports/attendance-reports" replace />
                ) : (
                  <Navigate to="/admin/reports/attendance-reports" replace />
                )}
              </LazyWrapper>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/reports/task-reports"
          element={
            <ProtectedRoute>
              <LazyWrapper>
                {user?.type === "employee" ? (
                  <Navigate to="/employee/reports/task-reports" replace />
                ) : (
                  <Navigate to="/admin/reports/task-reports" replace />
                )}
              </LazyWrapper>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/reports/leave-requests-reports"
          element={
            <ProtectedRoute>
              <LazyWrapper>
                {user?.type === "employee" ? (
                  <Navigate
                    to="/employee/reports/leave-requests-reports"
                    replace
                  />
                ) : (
                  <Navigate
                    to="/admin/reports/leave-requests-reports"
                    replace
                  />
                )}
              </LazyWrapper>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/reports/pending-leaves-reports"
          element={
            <ProtectedRoute>
              <LazyWrapper>
                {user?.type === "employee" ? (
                  <Navigate
                    to="/employee/reports/pending-leaves-reports"
                    replace
                  />
                ) : (
                  <Navigate
                    to="/admin/reports/pending-leaves-reports"
                    replace
                  />
                )}
              </LazyWrapper>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/reports/employee-near-expiry"
          element={
            <ProtectedRoute>
              <LazyWrapper>
                {user?.type === "employee" ? (
                  <Navigate
                    to="/employee/reports/employee-near-expiry"
                    replace
                  />
                ) : (
                  <Navigate to="/admin/reports/employee-near-expiry" replace />
                )}
              </LazyWrapper>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/reports/employee-upcoming-renewals"
          element={
            <ProtectedRoute>
              <LazyWrapper>
                {user?.type === "employee" ? (
                  <Navigate
                    to="/employee/reports/employee-upcoming-renewals"
                    replace
                  />
                ) : (
                  <Navigate
                    to="/admin/reports/employee-upcoming-renewals"
                    replace
                  />
                )}
              </LazyWrapper>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/reports/organization-near-expiry"
          element={
            <ProtectedRoute>
              <LazyWrapper>
                {user?.type === "employee" ? (
                  <Navigate
                    to="/employee/reports/organization-near-expiry"
                    replace
                  />
                ) : (
                  <Navigate
                    to="/admin/reports/organization-near-expiry"
                    replace
                  />
                )}
              </LazyWrapper>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin/reports/organization-upcoming-renewals"
          element={
            <ProtectedRoute>
              <LazyWrapper>
                {user?.type === "employee" ? (
                  <Navigate
                    to="/employee/reports/organization-upcoming-renewals"
                    replace
                  />
                ) : (
                  <Navigate
                    to="/admin/reports/organization-upcoming-renewals"
                    replace
                  />
                )}
              </LazyWrapper>
            </ProtectedRoute>
          }
        />

        {/* Global 404 - No layout, full page */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </ThemeProvider>
  );
}

export default App;
