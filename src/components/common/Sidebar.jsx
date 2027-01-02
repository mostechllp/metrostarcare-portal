// src/components/layout/Sidebar.jsx
import { useState, useEffect } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import logo from "../../../public/logo.webp";
import { useMenuVisibility } from "../../context/MenuVisibilityContext";

// ─── ROUTES ───────────────────────────────────────────────────────────────
// Paths that share the same suffix under /admin and /employee
const COMMON = {
  dashboard: "dashboard",
  employees: "employees",
  "attendance-requests": "attendance-requests",
  documents: "documents",
  "task-reports": "task-reports",
  reports: "reports",
  projects: "projects",
  "project-tasks": "project-tasks",
  roles: "role-management",
  settings: "settings",
  "my-tasks": "my-tasks",
  organizations: "organizations",
  warnings: "warnings",
  meetings: "meetings",
  "crm-dashboard": "crm/dashboard",
  "crm-leads": "crm/leads",
  "crm-customers": "crm/customers",
  "crm-opportunities": "crm/opportunities",
  "crm-activities": "crm/activities",
  "crm-quotations": "crm/quotations",
  "crm-products": "crm/products",
  "crm-reports": "crm/reports",
  "crm-settings": "crm/settings",
  "crm-proposals": "crm/proposals",
  accounts: "accounts",
  "accounts-dashboard": "accounts/dashboard",
  "chart-of-accounts": "accounts/chart-of-accounts",
  "journal-entries": "accounts/journal-entries",
  incomes: "accounts/incomes",
  expenses: "accounts/expenses",
  "general-ledger": "accounts/general-ledger",
  "trial-balance": "accounts/trial-balance",
  "accounts-reports": "accounts/reports",
  subscriptions: "subscriptions",
  "subscriptions-plans": "subscriptions/plans",
  "subscriptions-subscribers": "subscriptions/subscribers",
  "employee-schedules": "employee-schedules",
};

const prefix = (base, map) =>
  Object.fromEntries(Object.entries(map).map(([k, v]) => [k, `${base}/${v}`]));

const ADMIN_ROUTE_MAP = {
  ...prefix("/admin", {
    ...COMMON,
    onboarding: "employees/onboarding",
    offboarding: "employees/offboarding",
    attendance: "attendances",
    "wfh-requests": "wfh-requests",
    leaves: "leaves",
    "my-leaves": "my-leaves",
    payroll: "payroll",
  }),
  "my-payroll": "/employee/my-payroll",
};

const EMPLOYEE_ROUTE_MAP = prefix("/employee", {
  ...COMMON,
  onboarding: "onboarding",
  offboarding: "offboarding",
  attendance: "attendance",
  "wfh-requests": "wfh",
  leaves: "leave-management",
  "my-leaves": "leaves",
  payroll: "payroll/add",
  "my-payroll": "my-payroll",
  "my-warnings": "my-warnings",
  "my-attendance-requests": "my-attendance-requests",
  "my-meetings": "my-meetings",
  "my-subscription": "subscriptions/my-subscription",
});

// ─── ICONS ────────────────────────────────────────────────────────────────
const ICON_MAP = {
  dashboard: "fas fa-chart-line", onboarding: "fas fa-user-plus",
  offboarding: "fas fa-user-minus", employees: "fas fa-users",
  attendance: "fas fa-fingerprint", "attendance-requests": "fas fa-clock",
  "my-attendance-requests": "fas fa-clock", "wfh-requests": "fas fa-house-user",
  documents: "fas fa-file-signature", leaves: "fas fa-calendar-check",
  "my-leaves": "fas fa-calendar-alt", "task-reports": "fas fa-tasks",
  "project-tasks": "fa-solid fa-diagram-project", reports: "fas fa-chart-bar",
  projects: "fas fa-folder", payroll: "fas fa-file-invoice-dollar",
  roles: "fas fa-user-shield", settings: "fas fa-gear",
  "my-tasks": "fas fa-user-check", organizations: "fas fa-building",
  "my-payroll": "fas fa-file-invoice-dollar",
  warnings: "fas fa-triangle-exclamation", "my-warnings": "fas fa-triangle-exclamation",
  "crm-dashboard": "fas fa-gauge-high", "crm-leads": "fas fa-user-tag",
  "crm-customers": "fas fa-address-book", "crm-opportunities": "fas fa-bullseye",
  "crm-activities": "fas fa-phone-volume", "crm-quotations": "fas fa-file-invoice",
  "crm-products": "fas fa-box-open", "crm-reports": "fas fa-chart-pie",
  "crm-settings": "fas fa-sliders", "crm-proposals": "fas fa-file-lines",
  meetings: "fas fa-calendar-days", "my-meetings": "fas fa-calendar-alt",
  accounts: "fas fa-compass", "accounts-dashboard": "fas fa-gauge",
  sales: "fas fa-arrow-trend-up", purchases: "fas fa-arrow-trend-down",
  money: "fas fa-wallet", operations: "fas fa-layer-group",
  accountant: "fas fa-sliders", "accounts-reports": "fas fa-chart-line",
  "accounts-settings": "fas fa-sliders", items: "fas fa-cubes",
  "time-tracking": "fas fa-stopwatch", banking: "fas fa-vault",
  "account-documents": "fas fa-folder-tree", "money-cards": "fas fa-credit-card",
  "money-transfers": "fas fa-money-bill-transfer",
  "time-projects": "fas fa-diagram-project", "time-timesheet": "fas fa-clock-rotate-left",
  "sales-customers": "fas fa-user-tie", "sales-quotes": "fas fa-file-signature",
  "sales-orders": "fas fa-shopping-cart", "sales-invoices": "fas fa-file-invoice",
  "sales-recurring": "fas fa-sync-alt", "sales-challans": "fas fa-truck",
  "sales-payments": "fas fa-hand-holding-usd", "sales-credits": "fas fa-undo-alt",
  "purchases-vendors": "fas fa-store", "purchases-orders": "fas fa-clipboard-list",
  "purchases-bills": "fas fa-file-invoice-dollar",
  "purchases-recurring-bills": "fas fa-calendar-alt",
  "purchases-expenses": "fas fa-receipt", "purchases-recurring": "fas fa-redo-alt",
  "purchases-payments": "fas fa-money-bill-wave", "purchases-credits": "fas fa-file-export",
  subscriptions: "fas fa-arrows-rotate", "subscriptions-plans": "fas fa-layer-group",
  "subscriptions-subscribers": "fas fa-users", "my-subscription": "fas fa-id-card",
  "employee-schedules": "fas fa-calendar-week",
};

// ─── FIXED PARENT MENUS ───────────────────────────────────────────────────
const link = (slug, label, suffix) => ({
  slug,
  label,
  path: `/admin/${suffix}`,
  employeePath: `/employee/${suffix}`,
});
const folder = (slug, label, children) => ({
  slug, label, path: "#", employeePath: "#", children,
});

const PARENT_MENU_CONFIG = {
  crm: {
    label: "CRM",
    icon: "fas fa-handshake",
    permissionKeys: ["crm", "crm-dashboard"],
    order: 20,
    children: [
      link("crm-dashboard", "Dashboard", "crm/dashboard"),
      link("crm-leads", "Leads", "crm/leads"),
      link("crm-customers", "Customers", "crm/customers"),
      link("crm-opportunities", "Opportunities", "crm/opportunities"),
      link("crm-activities", "Activities", "crm/activities"),
      link("crm-quotations", "Quotations", "crm/quotations"),
      link("crm-proposals", "Proposals", "crm/proposals"),
      link("crm-products", "Products & Services", "crm/products"),
      link("crm-reports", "Reports", "crm/reports"),
      link("crm-settings", "CRM Settings", "crm/settings"),
    ],
  },
  accounts: {
    label: "Finance & Accounts",
    icon: "fas fa-compass",
    permissionKeys: ["accounts", "accounts-dashboard"],
    order: 25,
    children: [
      link("accounts-dashboard", "Dashboard", "accounts/dashboard"),
      folder("sales", "Revenue", [
        link("sales-customers", "Customers", "accounts/sales/customers"),
        link("sales-quotes", "Quotes", "accounts/sales/quotes"),
        link("sales-orders", "Sales Orders", "accounts/sales/orders"),
        link("sales-invoices", "Invoices", "accounts/sales/invoices"),
        link("sales-recurring", "Recurring Invoices", "accounts/sales/recurring"),
        link("sales-challans", "Delivery Challans", "accounts/sales/challans"),
        link("sales-payments", "Payments Received", "accounts/sales/payments"),
        link("sales-credits", "Credit Notes", "accounts/sales/credit-notes"),
      ]),
      folder("purchases", "Spend", [
        link("purchases-vendors", "Vendors", "accounts/purchases/vendors"),
        link("purchases-orders", "Purchase Orders", "accounts/purchases/purchase-orders"),
        link("purchases-bills", "Bills", "accounts/purchases/bills"),
        link("purchases-recurring-bills", "Recurring Bills", "accounts/purchases/recurring-bills"),
        link("purchases-expenses", "Expenses", "accounts/purchases/expenses"),
        link("purchases-recurring", "Recurring Expenses", "accounts/purchases/recurring-expenses"),
        link("purchases-payments", "Payments Made", "accounts/purchases/payments-made"),
        link("purchases-credits", "Vendor Credits", "accounts/purchases/vendor-credits"),
      ]),
      folder("money", "Money", [link("banking", "Bank Accounts", "accounts/banking")]),
      folder("items-parent", "Items", [
        link("items", "Items", "accounts/items"),
        link("account-documents", "Documents", "accounts/documents"),
      ]),
      folder("operations", "Operations", [
        folder("time-tracking", "Time & Billables", [
          link("time-projects", "Projects", "accounts/time-tracking/projects"),
          link("time-timesheet", "Timesheets", "accounts/time-tracking/timesheet"),
        ]),
      ]),
      folder("accountant", "Controls", [
        link("acc-coa", "Chart of Accounts", "accounts/accountant/chart-of-accounts"),
        link("acc-journals", "Manual Journals", "accounts/accountant/manual-journals"),
        link("acc-currency", "Currency Adjustments", "accounts/accountant/currency-adjustments"),
        link("acc-budgets", "Budgets", "accounts/accountant/budgets"),
        link("acc-locking", "Transaction locking", "accounts/accountant/transaction-locking"),
        link("acc-bulk", "Bulk Update", "accounts/accountant/bulk-update"),
      ]),
      link("accounts-reports", "Reports", "accounts/reports"),
      link("accounts-settings", "Menu Settings", "accounts/settings"),
    ],
  },
  subscriptions: {
    label: "Subscriptions",
    icon: "fas fa-arrows-rotate",
    permissionKeys: ["subscriptions", "subscriptions-plans"],
    order: 24,
    children: [
      link("subscriptions-plans", "Plans", "subscriptions/plans"),
      link("subscriptions-subscribers", "Subscribers", "subscriptions/subscribers"),
    ],
  },
};

// ─── HOSPITAL MENUS (group the permission-based modules) ──────────────────
const group = (slug, label, icon, order, modules) => ({ slug, label, icon, order, modules });

const HOSPITAL_GROUPS = [
  group("grp-workforce", "Workforce Management", "fas fa-users", 2,
    ["employees", "onboarding", "offboarding", "warnings", "my-warnings"]),
  group("grp-attendance", "Attendance & Time", "fas fa-fingerprint", 3,
    ["attendance", "attendance-requests", "my-attendance-requests", "wfh-requests", "employee-schedules",]),
  group("grp-leave", "Leave Management", "fas fa-calendar-check", 4, ["leaves", "my-leaves"]),
  group("grp-payroll", "Payroll", "fas fa-money-check-dollar", 5, ["payroll", "my-payroll"]),
  group("grp-documents", "Employee Documents", "fas fa-folder-open", 6, ["documents"]),
  group("grp-duties", "Duties & Projects", "fas fa-clipboard-list", 7,
    ["projects", "project-tasks", "task-reports", "my-tasks"]),
  group("grp-meetings", "Meetings", "fas fa-calendar-days", 8, ["meetings", "my-meetings"]),
  group("grp-reports", "HR Reports", "fas fa-chart-column", 40, ["reports"]),
  group("grp-admin", "Administration", "fas fa-user-shield", 50,
    ["organizations", "roles", "settings"]),
];

// These paths are prefixes of sibling routes, so they must match exactly
const EXACT_PATHS = [
  "/admin/employees", "/employee/employees",
  "/admin/dashboard", "/employee/dashboard",
];

const groupModules = (singles, pathname) => {
  const bySlug = new Map(singles.map((item) => [item.slug, item]));
  const used = new Set();

  const groups = HOSPITAL_GROUPS.filter(
    (g) => !HIDDEN_PARENT_MENUS.has(g.slug),
  ).map(({ modules, ...parent }) => {
    const children = modules
      .filter((slug) => bySlug.has(slug))
      .map((slug) => {
        used.add(slug);
        const item = bySlug.get(slug);
        return { ...item, end: EXACT_PATHS.includes(item.path), children: null };
      });

    // Only inject custom links if the user already has permission to view at least one module in this group
    const hasGroupAccess = children.length > 0;

    if (pathname.startsWith("/admin") && hasGroupAccess) {
      if (parent.slug === "grp-leave" && bySlug.has("leaves")) {
        children.push({
          slug: "leave-encashment",
          label: "Leave Encashment",
          path: "/admin/leave-encashment",
          icon: "fas fa-hand-holding-usd",
          end: false,
          children: null,
        });
      }
      if (parent.slug === "grp-attendance" && bySlug.has("attendance")) {
        children.push({
          slug: "shifts-duty",
          label: "Shifts & Duty",
          path: "/admin/shifts",
          icon: "fas fa-business-time",
          end: false,
          children: null,
        });
        children.push({
          slug: "overtime-claims",
          label: "Overtime Claims",
          path: "/admin/overtime-claims",
          icon: "fas fa-clock",
          end: false,
          children: null,
        });
      }
      if (parent.slug === "grp-reports" && bySlug.has("reports")) {
        children.push({
          slug: "hr-analytics-reports",
          label: "Shift / LOP / OT Reports",
          path: "/admin/hr-analytics",
          icon: "fas fa-chart-line",
          end: false,
          children: null,
        });
      }
      if (parent.slug === "grp-admin" && bySlug.has("settings")) {
        children.push({
          slug: "company-documents",
          label: "Company Documents",
          path: "/admin/company-documents",
          icon: "fas fa-file-contract",
          end: false,
          children: null,
        });
      }
      if (parent.slug === "grp-workforce" && bySlug.has("employees")) {
        children.push({
          slug: "company-surveys",
          label: "Quarterly Surveys",
          path: "/admin/company-surveys",
          icon: "fas fa-poll",
          end: false,
          children: null,
        });
        children.push({
          slug: "profile-update-requests",
          label: "Profile Requests",
          path: "/admin/profile-update-requests",
          icon: "fas fa-user-edit",
          end: false,
          children: null,
        });
      }
    }

    if (pathname.startsWith("/employee") && hasGroupAccess) {
      if (parent.slug === "grp-leave") {
        children.push({
          slug: "employee-leave-encashment",
          label: "Leave Encashment",
          path: "/employee/leave-encashment",
          icon: "fas fa-hand-holding-usd",
          end: false,
          children: null,
        });
      }
      if (parent.slug === "grp-attendance") {
        children.push({
          slug: "employee-overtime-claims",
          label: "My Overtime Claims",
          path: "/employee/overtime-claims",
          icon: "fas fa-clock",
          end: false,
          children: null,
        });
      }
      if (parent.slug === "grp-workforce") {
        children.push({
          slug: "employee-company-surveys",
          label: "Company Surveys",
          path: "/employee/company-surveys",
          icon: "fas fa-poll",
          end: false,
          children: null,
        });
      }
    }

    const isActive = children.some(
      (c) => pathname === c.path || (!c.end && pathname.startsWith(`${c.path}/`)),
    );
    return { ...parent, type: "parent", children, isActive };
  }).filter((parent) => parent.children.length > 0);

  // Ungrouped modules (Dashboard and any new ones) stay as single links
  return [...singles.filter((item) => !used.has(item.slug)), ...groups];
};

const getAllSlugs = (children) =>
  children.flatMap((c) => [c.slug, ...(c.children ? getAllSlugs(c.children) : [])]);

const ALL_PARENT_CHILD_SLUGS = Object.values(PARENT_MENU_CONFIG).flatMap((c) =>
  getAllSlugs(c.children),
);

const MODULE_ORDER = { dashboard: 1 };
const HIDDEN_FOR_ADMIN = ["my-leaves", "my-tasks", "my-warnings", "my-subscription"];
const ALWAYS_SHOWN_MODULES = [];
const HIDDEN_PARENT_MENUS = new Set([
  "grp-duties",
  "grp-meetings",
  "crm",
  "subscriptions",
  "accounts",
]);
const HIDDEN_MODULES = new Set([
  "projects",
  "project-tasks",
  "task-reports",
  "my-tasks",
  "meetings",
  "my-meetings",
  "subscriptions",
  "subscriptions-plans",
  "subscriptions-subscribers",
  "my-subscription",
  "crm",
  "accounts",
]);

const Sidebar = ({ isMobile, mobileOpen, setMobileOpen, collapsed, onToggleCollapse }) => {
  const [expandedMenus, setExpandedMenus] = useState({});
  const location = useLocation();
  const { user } = useSelector((state) => state.auth);
  const { isMenuVisible } = useMenuVisibility();

  useEffect(() => {
    if (isMobile) setMobileOpen(false);
  }, [location.pathname, isMobile, setMobileOpen]);

  const showLabels = isMobile || !collapsed;
  const isCollapsedDesktop = !isMobile && collapsed;
  const itemPad = isCollapsedDesktop ? "justify-center px-0" : "px-5";

  const isAdmin = user?.type === "admin";
  const activeRouteMap = isAdmin ? ADMIN_ROUTE_MAP : EMPLOYEE_ROUTE_MAP;
  const permissions = user?.permissions || {};
  const hasAllPermissions = permissions.all === true;

  const hasReadPermission = (slug) =>
    hasAllPermissions ||
    (isAdmin && ALWAYS_SHOWN_MODULES.includes(slug)) ||
    permissions[slug]?.read === true;

  const canAccessParent = (config) =>
    hasAllPermissions ||
    config.permissionKeys.some((key) => permissions[key]?.read === true);

  const allModules = (user?.sidebar_modules || [])
    .filter(
      (mod) =>
        mod.status === "active" &&
        activeRouteMap[mod.slug] &&
        hasReadPermission(mod.slug) &&
        !HIDDEN_MODULES.has(mod.slug) &&
        !(isAdmin && HIDDEN_FOR_ADMIN.includes(mod.slug)),
    )
    .map((mod) => mod.slug);

  const buildNavItems = () => {
    const processedSlugs = new Set();
    const parentItems = [];
    const standaloneItems = [];

    Object.entries(PARENT_MENU_CONFIG).forEach(([parentKey, config]) => {
      if (HIDDEN_PARENT_MENUS.has(parentKey)) return;
      if (!canAccessParent(config)) return;

      const mapChildren = (children) =>
        children
          .filter(
            // Accounts children can be hidden from Menu Settings
            (child) =>
              parentKey !== "accounts" ||
              child.slug === "accounts-settings" ||
              isMenuVisible(child.slug),
          )
          .map((child) => {
            const isAccordion = child.children?.length > 0;
            return {
              slug: child.slug,
              label: child.label,
              path: isAccordion ? "#" : isAdmin ? child.path : child.employeePath,
              icon: ICON_MAP[child.slug] || "fas fa-circle",
              children: isAccordion ? mapChildren(child.children) : null,
            };
          });

      const children = mapChildren(config.children);
      if (children.length === 0) return;

      const isActive = children.some(
        (child) =>
          location.pathname === child.path ||
          child.children?.some((c) => c.path === location.pathname),
      );

      parentItems.push({
        type: "parent",
        slug: parentKey,
        label: config.label,
        icon: config.icon,
        children,
        isActive,
        order: config.order,
      });

      processedSlugs.add(parentKey);
      getAllSlugs(config.children).forEach((s) => processedSlugs.add(s));
    });

    allModules.forEach((slug) => {
      if (processedSlugs.has(slug) || ALL_PARENT_CHILD_SLUGS.includes(slug)) return;

      const module = user?.sidebar_modules?.find((m) => m.slug === slug);
      let moduleName = module?.name || slug;

      if (moduleName === "My Tasks" || slug === "my-tasks") moduleName = "My Task Reports";
      if (slug === "project-tasks") moduleName = "Project Tasks";
      if (slug === "warnings") moduleName = "Warnings";
      if (slug === "my-warnings") moduleName = "My Warnings";
      if (slug === "my-subscription") moduleName = "My Subscription";
      if (slug === "employee-schedules") moduleName = "Employee Schedule";

      standaloneItems.push({
        type: "single",
        slug,
        label: moduleName,
        path: activeRouteMap[slug],
        icon: ICON_MAP[slug] || "fas fa-circle",
        order: MODULE_ORDER[slug] || 30,
      });
    });

    return [...groupModules(standaloneItems, location.pathname), ...parentItems].sort(
      (a, b) => a.order - b.order,
    );
  };

  const navItems = buildNavItems();

  const toggleMenu = (slug, isOpen) => {
    setExpandedMenus((prev) => ({ ...prev, [slug]: !isOpen }));
  };

  // The active group opens by itself until the user closes it
  const isOpen = (item) => expandedMenus[item.slug] ?? item.isActive;

  const handleParentClick = (item) => {
    if (isCollapsedDesktop) {
      onToggleCollapse();
      setExpandedMenus((prev) => ({ ...prev, [item.slug]: true }));
    } else {
      toggleMenu(item.slug, isOpen(item));
    }
  };

  const handleEmptyAreaClick = (e) => {
    if (e.target === e.currentTarget) onToggleCollapse();
  };

  const renderSubMenu = (children, level = 1) => (
    <div
      className={`mt-1 space-y-1 ${level === 1 ? "ml-6 border-l-2 border-gray-700/50 pl-2" : "ml-4 border-l border-gray-700/30 pl-2"}`}
    >
      {children.map((child) => {
        const hasChildren = child.children?.length > 0;

        if (hasChildren) {
          const isChildActive = child.children.some((c) => c.path === location.pathname);
          const isChildExpanded = expandedMenus[child.slug] ?? isChildActive;

          return (
            <div key={child.slug}>
              <div
                onClick={() => toggleMenu(child.slug, isChildExpanded)}
                className={`flex items-center justify-between gap-3 px-3 py-2 mx-2 rounded-xl transition-all duration-200 cursor-pointer select-none ${
                  isChildActive
                    ? "sidebar-active text-white font-medium"
                    : "text-gray-400 hover:text-white hover:bg-white/10"
                }`}
              >
                <div className="flex items-center gap-3">
                  <i className={`${child.icon} w-5 text-xs flex-shrink-0`}></i>
                  <span className="text-sm">{child.label}</span>
                </div>
                <i className={`fas fa-chevron-${isChildExpanded ? "up" : "down"} text-[10px]`}></i>
              </div>
              {isChildExpanded && renderSubMenu(child.children, level + 1)}
            </div>
          );
        }

        return (
          <NavLink
            key={child.slug}
            to={child.path}
            end={child.end}
            onClick={() => isMobile && setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 mx-2 rounded-xl transition-all duration-200 cursor-pointer ${
                isActive
                  ? "sidebar-active text-white"
                  : "text-gray-400 hover:text-white hover:bg-white/10"
              }`
            }
          >
            <i className={`${child.icon} w-5 text-xs flex-shrink-0`}></i>
            <span className="text-sm">{child.label}</span>
          </NavLink>
        );
      })}
    </div>
  );

  const toggleLabel = isMobile ? "Close menu" : collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <>
      {isMobile && mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 transition-opacity duration-300"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        className={`fixed top-0 left-0 h-full bg-gray-900 z-50 transition-all duration-300 flex flex-col ${
          isMobile
            ? `w-[288px] ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`
            : collapsed
              ? "w-[72px]"
              : "w-[268px]"
        }`}
      >
        <div
          className={`flex-shrink-0 h-[88px] border-b border-white/10 flex items-center ${
            isCollapsedDesktop ? "justify-center px-0" : "justify-between px-4"
          }`}
        >
          {!isCollapsedDesktop && (
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={logo}
                alt="Metrostarcare logo"
                className="w-12 h-12 flex-shrink-0 object-contain rounded-lg p-1"
              />
              <div className="min-w-0 leading-tight">
                <p className="text-white text-lg font-semibold truncate">Metrostarcare</p>
                <p className="text-white/70 text-xs truncate">Hospital HRMS</p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => (isMobile ? setMobileOpen(false) : onToggleCollapse())}
            aria-label={toggleLabel}
            title={toggleLabel}
            className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-gray-200 transition-colors duration-200 hover:bg-green-500 hover:text-white"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <line x1="15" y1="4" x2="15" y2="20" />
            </svg>
          </button>
        </div>

        <nav
          onClick={handleEmptyAreaClick}
          className="flex-1 overflow-y-auto overflow-x-hidden py-4 scrollbar-thin scrollbar-thumb-gray-700 scrollbar-track-transparent hover:scrollbar-thumb-gray-600 cursor-default"
        >
          {navItems.map((item) => {
            if (item.type === "parent") {
              const expanded = showLabels && isOpen(item);
              return (
                <div key={item.slug} className="mb-1">
                  <div
                    onClick={() => handleParentClick(item)}
                    title={isCollapsedDesktop ? item.label : undefined}
                    className={`flex items-center gap-3 ${itemPad} py-3 mx-2 rounded-xl transition-all duration-200 cursor-pointer select-none ${
                      item.isActive
                        ? "sidebar-active text-white"
                        : "text-gray-400 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <i className={`${item.icon} w-6 text-lg text-center flex-shrink-0`}></i>
                    {showLabels && (
                      <>
                        <span className="flex-1 truncate">{item.label}</span>
                        <i
                          className={`fas fa-chevron-${expanded ? "up" : "down"} text-xs flex-shrink-0`}
                        ></i>
                      </>
                    )}
                  </div>
                  {expanded && renderSubMenu(item.children)}
                </div>
              );
            }

            return (
              <NavLink
                key={item.slug}
                to={item.path}
                end={EXACT_PATHS.includes(item.path)}
                title={isCollapsedDesktop ? item.label : undefined}
                onClick={() => isMobile && setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 ${itemPad} py-3 mx-2 rounded-xl transition-all duration-200 cursor-pointer whitespace-nowrap overflow-hidden ${
                    isActive
                      ? "sidebar-active text-white"
                      : "text-gray-400 hover:text-white hover:bg-white/10"
                  }`
                }
              >
                <i className={`${item.icon} w-6 text-lg text-center flex-shrink-0`}></i>
                {showLabels && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;