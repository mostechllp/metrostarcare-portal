// src/admin/pages/accounts/ChartOfAccounts.jsx
import React, { useEffect, useState, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchAccounts,
  fetchFormOptions,
  addAccount,
  fetchAccountById,
  updateAccount,
  toggleAccountStatus,
  deleteAccount,
  clearSelectedAccount,
  clearErrors,
} from "../../store/slices/accounts/chartOfAccountsSlice";
import {
  Plus,
  Search,
  X,
  Edit2,
  Trash2,
  FileText,
  BookOpen,
  Book,
  Building2,
  TrendingUp,
  TrendingDown,
  UserPlus,
  Star,
  Power,
  Settings,
  AlertCircle,
  Lock,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

const inputCls =
  "w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-400 transition";

const FALLBACK_ACCOUNT_TYPES = [
  "Other Asset",
  "Other Current Asset",
  "Cash",
  "Bank",
  "Fixed Asset",
  "Accounts Receivable",
  "Other Current Liability",
  "Accounts Payable",
  "Non Current Liability",
  "Other Liability",
  "Equity",
  "Income",
  "Expense",
  "Cost Of Goods Sold",
  "Other Expense",
  "Stock",
];

const EMPTY_FORM = {
  type: "Other Asset",
  name: "",
  code: "",
  parent_id: "",
  description: "",
  watchlist: false,
};

/* ---------- primitives ---------- */

const GhostBtn = ({ children, className = "", ...props }) => (
  <button
    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs md:text-sm font-medium text-gray-600 dark:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${className}`}
    {...props}
  >
    {children}
  </button>
);

const Card = ({ children, className = "" }) => (
  <div
    className={`bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-soft ${className}`}
  >
    {children}
  </div>
);

const Field = ({ label, required, error, hint, children, className = "" }) => (
  <div className={`flex flex-col gap-1.5 ${className}`}>
    <label className="flex items-center gap-1 text-xs font-medium text-gray-600 dark:text-gray-300">
      {label}
      {required && <span className="text-red-500">*</span>}
    </label>
    {children}
    {error ? (
      <p className="text-[11px] text-red-500">{error}</p>
    ) : hint ? (
      <p className="text-[11px] text-gray-400">{hint}</p>
    ) : null}
  </div>
);

const SectionLabel = ({ children }) => (
  <h3 className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-2">
    {children}
  </h3>
);

const DetailRow = ({ label, value }) => (
  <div>
    <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-1">
      {label}
    </p>
    <p className="text-xs md:text-[13px] text-gray-900 dark:text-gray-100 font-medium">
      {value || "—"}
    </p>
  </div>
);

const IconAction = ({ icon: Icon, label, onClick, tone = "default", disabled = false }) => {
  const tones = {
    default:
      "text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700",
    primary:
      "text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20",
    warning:
      "text-gray-400 hover:text-orange-500 dark:hover:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-900/20",
    danger:
      "text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`p-1.5 rounded-lg transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${tones[tone]}`}
    >
      <Icon size={14} />
    </button>
  );
};

/* ---------- page ---------- */

const ChartOfAccountsPage = () => {
  const dispatch = useDispatch();
  const {
    accounts,
    pagination,
    summary,
    formOptions,
    selectedAccount,
    loading,
    loadingDetail,
    submitting,
    error,
    fieldErrors,
  } = useSelector((state) => state.chartOfAccounts);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerFallback, setDrawerFallback] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [localError, setLocalError] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  useEffect(() => {
    if (!openMenuId) return;
    const closeMenu = () => setOpenMenuId(null);
    window.addEventListener("click", closeMenu);
    return () => window.removeEventListener("click", closeMenu);
  }, [openMenuId]);

  // Filters & pagination
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [watchlistOnly, setWatchlistOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Load form options once
  useEffect(() => {
    dispatch(fetchFormOptions());
  }, [dispatch]);

  // Load accounts whenever filters or pagination change
  useEffect(() => {
    dispatch(
      fetchAccounts({
        search: debouncedSearch,
        category: categoryFilter,
        status: statusFilter,
        watchlist: watchlistOnly ? 1 : "",
        page,
        per_page: perPage,
      })
    );
  }, [dispatch, debouncedSearch, categoryFilter, statusFilter, watchlistOnly, page, perPage]);

  // Escape key closes modal/drawer
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (deleteTarget && !submitting) {
        setDeleteTarget(null);
      } else if (isModalOpen) {
        closeModal();
      } else if (drawerOpen) {
        closeDrawer();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const activeAccount =
    selectedAccount && drawerFallback && selectedAccount.id === drawerFallback.id
      ? selectedAccount
      : selectedAccount || drawerFallback;

  const setField = (key, value) =>
    setFormData((prev) => ({ ...prev, [key]: value }));

  const openCreateModal = () => {
    dispatch(clearErrors());
    setLocalError(null);
    setEditingAccount(null);
    const defaultType =
      formOptions.types?.[0]?.value ??
      formOptions.types?.[0] ??
      "Other Asset";
    setFormData({ ...EMPTY_FORM, type: defaultType });
    setIsModalOpen(true);
  };

  const openEditModal = (acc) => {
    dispatch(clearErrors());
    setLocalError(null);
    setEditingAccount(acc);
    setFormData({
      type: acc.type || "Other Asset",
      name: acc.name || "",
      code: acc.code || "",
      parent_id: acc.parentId ? String(acc.parentId) : "",
      description: acc.description || "",
      watchlist: Boolean(acc.watchlist),
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingAccount(null);
    setLocalError(null);
    dispatch(clearErrors());
  };

  const openDrawer = (acc) => {
    setDrawerFallback(acc);
    setDrawerOpen(true);
    dispatch(fetchAccountById(acc.id));
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setDrawerFallback(null);
    dispatch(clearSelectedAccount());
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    setLocalError(null);
    try {
      if (editingAccount) {
        await dispatch(
          updateAccount({ id: editingAccount.id, formData })
        ).unwrap();
      } else {
        await dispatch(addAccount(formData)).unwrap();
      }
      closeModal();
      dispatch(fetchFormOptions());
    } catch (err) {
      setLocalError(err?.message || "Failed to save account");
    }
  };

  const handleToggleStatus = async (acc) => {
    const nextStatus = acc.isActive ? "inactive" : "active";
    try {
      await dispatch(
        toggleAccountStatus({ id: acc.id, status: nextStatus })
      ).unwrap();
    } catch {
      // error is stored in Redux state.error
    }
  };

  const handleDelete = (acc) => {
    if (acc.isSystem || acc.hasSubAccounts) return;
    setDeleteTarget(acc);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const acc = deleteTarget;
    try {
      await dispatch(deleteAccount(acc.id)).unwrap();
      setDeleteTarget(null);
      if (drawerFallback?.id === acc.id) {
        closeDrawer();
      }
      setSuccessMessage(`Account "${acc.name}" deleted from backend.`);
      handleRefresh();
      dispatch(fetchFormOptions());
    } catch {
      setDeleteTarget(null);
      // error is stored in Redux state.error
    }
  };

  const handleRefresh = () => {
    dispatch(clearErrors());
    dispatch(
      fetchAccounts({
        search: debouncedSearch,
        category: categoryFilter,
        status: statusFilter,
        watchlist: watchlistOnly ? 1 : "",
        page,
        per_page: perPage,
      })
    );
  };

  // Normalize account type options from formOptions
  const { groupedCategories, flatTypes } = useMemo(() => {
    const grouped = Array.isArray(formOptions.groupedTypes) ? formOptions.groupedTypes : [];
    const types = Array.isArray(formOptions.types) ? formOptions.types : [];

    if (grouped.some((g) => Array.isArray(g?.types || g?.options) && (g.types || g.options).length > 0)) {
      return { groupedCategories: grouped, flatTypes: [] };
    }

    if (types.length > 0) {
      return { groupedCategories: [], flatTypes: types };
    }

    return { groupedCategories: [], flatTypes: FALLBACK_ACCOUNT_TYPES };
  }, [formOptions]);

  const categoryFilterOptions = useMemo(() => {
    if (Array.isArray(formOptions.categories) && formOptions.categories.length > 0) {
      return formOptions.categories.map((c) =>
        typeof c === "string"
          ? { value: c, label: c }
          : { value: c.value ?? c.key ?? c.name ?? c.label, label: c.label ?? c.name ?? c.value }
      );
    }
    const unique = [...new Set(accounts.map((a) => a.category || a.type).filter(Boolean))];
    return unique.map((u) => ({ value: u, label: u }));
  }, [formOptions.categories, accounts]);

  const parentAccountOptions = useMemo(() => {
    const source =
      formOptions.parentAccounts?.length > 0
        ? formOptions.parentAccounts
        : accounts.filter((a) => a.isActive);
    return source.filter((a) => !editingAccount || a.id !== editingAccount.id);
  }, [formOptions.parentAccounts, accounts, editingAccount]);

  const totalAccounts = summary?.total ?? pagination.total ?? accounts.length;
  const assetCount =
    summary?.assets ??
    accounts.filter((a) => (a.category || a.type || "").toLowerCase().includes("asset")).length;
  const incomeCount =
    summary?.income ??
    accounts.filter((a) => (a.category || a.type || "").toLowerCase().includes("income")).length;
  const expenseCount =
    summary?.expenses ??
    accounts.filter((a) => (a.category || a.type || "").toLowerCase().includes("expense")).length;

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    categoryFilter !== "all" ||
    statusFilter !== "all" ||
    watchlistOnly;

  return (
    <div className="w-full overflow-x-hidden">
      {/* ---- Stats Cards ---- */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat label="Total Accounts" value={totalAccounts} icon={Book} color="green" />
        <MiniStat label="Assets" value={assetCount} icon={Building2} color="blue" />
        <MiniStat label="Income" value={incomeCount} icon={TrendingUp} color="violet" />
        <MiniStat label="Expenses" value={expenseCount} icon={TrendingDown} color="amber" />
      </div>

      {/* ---- Success Banner ---- */}
      {successMessage && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 flex items-center justify-between gap-3">
          <span className="text-xs md:text-sm text-green-700 dark:text-green-300">
            {successMessage}
          </span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="p-1 text-green-600 hover:text-green-800"
            aria-label="Dismiss message"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ---- Error Banner ---- */}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs md:text-sm text-red-700 dark:text-red-300">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              className="text-xs font-semibold text-red-700 dark:text-red-300 hover:underline"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => dispatch(clearErrors())}
              className="p-1 text-red-500 hover:text-red-700"
              aria-label="Dismiss error"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Chart of accounts
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {totalAccounts === 0
              ? "No accounts yet"
              : `${totalAccounts} ${totalAccounts === 1 ? "account" : "accounts"} in your chart`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <GhostBtn
            type="button"
            className="border border-gray-200 dark:border-gray-700"
          >
            <UserPlus size={13} /> Find accountants
          </GhostBtn>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={13} /> New Account
          </button>
        </div>
      </div>

      {/* ---- Empty / Table ---- */}
      {!loading && totalAccounts === 0 && !hasActiveFilters ? (
        <Card className="py-16 px-6">
          <div className="max-w-md mx-auto text-center">
            <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
              <BookOpen size={22} className="text-gray-400" />
            </div>
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
              Build your chart of accounts
            </h2>
            <p className="text-sm text-gray-500 mt-1.5 mb-6">
              Organize every asset, liability, income, and expense into a
              structured chart of accounts.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
            >
              <Plus size={14} /> Create account
            </button>
          </div>

          <div className="mt-12 max-w-md mx-auto space-y-2">
            {[
              "Group accounts by type for accurate reporting",
              "Assign codes to keep the chart tidy",
              "Watch key accounts from your dashboard",
            ].map((b) => (
              <div
                key={b}
                className="flex items-start gap-2 text-xs md:text-[12.5px] text-gray-600 dark:text-gray-300"
              >
                <div className="w-1 h-1 rounded-full bg-green-500 mt-2 shrink-0" />
                <span>{b}</span>
              </div>
            ))}
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-2 px-4 sm:px-5 py-3 border-b border-gray-200 dark:border-gray-700">
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by category"
              className="px-3 py-1.5 text-xs bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-700 rounded-full text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-green-500/30"
            >
              <option value="all">All Categories</option>
              {categoryFilterOptions.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
              className="px-3 py-1.5 text-xs bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-700 rounded-full text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-green-500/30"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setWatchlistOnly((v) => !v);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-full border transition-colors ${watchlistOnly
                ? "bg-amber-50 dark:bg-amber-900/20 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300"
                : "bg-gray-50 dark:bg-gray-700/50 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300"
                }`}
            >
              <Star size={12} className={watchlistOnly ? "fill-amber-500 text-amber-500" : ""} />
              Watchlist
            </button>

            <div className="relative ml-auto w-full sm:w-64">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                placeholder="Search name, code, type…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs md:text-sm bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-700 rounded-full text-gray-700 dark:text-gray-200 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[900px] lg:min-w-0">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                    <th className="px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Account name</th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Account code</th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Account type</th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Status</th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Parent account</th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Closing balance</th>
                    <th className="px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && accounts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-xs md:text-sm text-gray-500">
                        Loading chart of accounts…
                      </td>
                    </tr>
                  ) : accounts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-xs md:text-[13px] text-gray-500">
                        No accounts match your current filters
                      </td>
                    </tr>
                  ) : (
                    accounts.map((acc, idx) => {
                      const deleteBlocked = acc.isSystem || acc.hasSubAccounts;
                      const deleteTitle = acc.isSystem
                        ? "System account cannot be deleted"
                        : acc.hasSubAccounts
                          ? "Account with sub-accounts cannot be deleted"
                          : "Delete";
                      const openUpward = accounts.length > 2 && idx >= accounts.length - 2;

                      return (
                        <tr
                          key={acc.id}
                          className="group cursor-pointer border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                          onClick={() => openDrawer(acc)}
                        >
                          <td className="px-4 py-2 md:py-3 text-xs md:text-sm font-semibold whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openDrawer(acc);
                                }}
                                className="text-left font-semibold text-gray-800 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 hover:underline transition-colors"
                              >
                                {acc.name}
                              </button>
                              {acc.watchlist && (
                                <Star size={12} className="fill-amber-400 text-amber-400 shrink-0" title="On watchlist" />
                              )}
                              {acc.isSystem && (
                                <Lock size={11} className="text-gray-400 shrink-0" title="System account" />
                              )}
                            </div>
                          </td>
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 tabular-nums">
                            {acc.code || "—"}
                          </td>
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400">
                            {acc.type || "—"}
                          </td>
                          <td
                            className="px-3 md:px-4 py-2 md:py-3"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(acc)}
                              title="Click to toggle status"
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold transition-colors ${acc.isActive
                                ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 hover:bg-green-200"
                                : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200"
                                }`}
                            >
                              {acc.isActive ? "Active" : "Inactive"}
                            </button>
                          </td>
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400">
                            {acc.parent || "—"}
                          </td>
                          <td className="px-3 md:px-4 py-2 md:py-3 text-right text-xs md:text-sm font-medium text-gray-800 dark:text-gray-200 tabular-nums whitespace-nowrap">
                            ₹{Number(acc.balance || 0).toFixed(2)}{" "}
                            <span className="text-[10px] text-gray-500 uppercase">
                              {acc.balanceType}
                            </span>
                          </td>
                          <td
                            className="px-4 py-2 md:py-3 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-end gap-1">
                              <IconAction
                                icon={Edit2}
                                label="Edit"
                                tone="warning"
                                onClick={() => openEditModal(acc)}
                              />
                              <div className="relative">
                                <IconAction
                                  icon={Settings}
                                  label="Settings"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOpenMenuId((prev) => (prev === acc.id ? null : acc.id));
                                  }}
                                />
                                {openMenuId === acc.id && (
                                  <div
                                    className={`absolute right-0 ${
                                      openUpward ? "bottom-full mb-1" : "top-full mt-1"
                                    } w-44 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-lg z-30 py-1 text-left`}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        handleToggleStatus(acc);
                                      }}
                                      className="w-full px-3 py-2 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/60 flex items-center gap-2 transition-colors"
                                    >
                                      <Power size={13} className="text-blue-500" />
                                      {acc.isActive ? "Deactivate" : "Activate"}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deleteBlocked || submitting}
                                      title={deleteTitle}
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        handleDelete(acc);
                                      }}
                                      className="w-full px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                    >
                                      <Trash2 size={13} />
                                      Delete
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination Footer */}
          {pagination.lastPage > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-t border-gray-200 dark:border-gray-700 text-xs text-gray-500 dark:text-gray-400">
              <div className="flex items-center gap-2">
                <span>
                  Page {pagination.currentPage} of {pagination.lastPage} ({pagination.total} total)
                </span>
                <select
                  value={perPage}
                  onChange={(e) => {
                    setPerPage(Number(e.target.value));
                    setPage(1);
                  }}
                  aria-label="Rows per page"
                  className="px-2 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-xs"
                >
                  {[15, 25, 50, 100].map((n) => (
                    <option key={n} value={n}>
                      {n} / page
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={pagination.currentPage <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={14} /> Prev
                </button>
                <button
                  type="button"
                  disabled={pagination.currentPage >= pagination.lastPage || loading}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* ---- DETAILS DRAWER ---- */}
      {drawerOpen && activeAccount && (
        <>
          <div
            className="fixed inset-0 bg-gray-900/30 backdrop-blur-[1px] z-40 transition-opacity"
            onClick={closeDrawer}
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={`Account details for ${activeAccount.name}`}
            className="fixed top-0 right-0 h-full w-full md:w-[45%] lg:w-[40%] bg-gray-50 dark:bg-gray-900 shadow-2xl z-50 flex flex-col border-l border-gray-200 dark:border-gray-700 animate-slide-in"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                  {activeAccount.type}
                </p>
                <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight truncate mt-0.5">
                  {activeAccount.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick actions */}
            <div className="px-5 py-3 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex items-center gap-1">
              <GhostBtn type="button" onClick={() => openEditModal(activeAccount)}>
                <Edit2 size={13} /> Edit
              </GhostBtn>
              <div className="h-4 w-px bg-gray-200 dark:bg-gray-700" />
              <GhostBtn type="button" onClick={() => handleToggleStatus(activeAccount)}>
                <Power size={13} /> {activeAccount.isActive ? "Deactivate" : "Activate"}
              </GhostBtn>
              {!activeAccount.isSystem && !activeAccount.hasSubAccounts && (
                <>
                  <div className="h-4 w-px bg-gray-200 dark:bg-gray-700" />
                  <GhostBtn
                    type="button"
                    onClick={() => handleDelete(activeAccount)}
                    className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                  >
                    <Trash2 size={13} /> Delete
                  </GhostBtn>
                </>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
              {loadingDetail && (
                <p className="text-xs text-gray-500">Refreshing account details…</p>
              )}

              {/* Balance + details */}
              <Card className="px-5 py-5">
                <SectionLabel>Closing balance</SectionLabel>
                <p className="text-2xl font-semibold text-gray-900 dark:text-gray-50 tabular-nums">
                  ₹{Number(activeAccount.balance || 0).toFixed(2)}
                  <span className="text-[11px] font-medium text-gray-500 ml-1.5 align-middle uppercase tracking-wider">
                    {activeAccount.balanceType}
                  </span>
                </p>

                <div className="mt-5 pt-4 border-t border-gray-200 dark:border-gray-700 grid grid-cols-2 gap-4">
                  <DetailRow label="Account code" value={activeAccount.code} />
                  <DetailRow
                    label="Status"
                    value={activeAccount.isActive ? "Active" : "Inactive"}
                  />
                  <DetailRow label="Parent account" value={activeAccount.parent} />
                  <DetailRow
                    label="Watchlist"
                    value={activeAccount.watchlist ? "Yes" : "No"}
                  />
                </div>

                <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                  <DetailRow
                    label="Description"
                    value={activeAccount.description}
                  />
                </div>
              </Card>

              {/* Sub-accounts */}
              {activeAccount.subAccounts?.length > 0 && (
                <Card className="px-5 py-4">
                  <SectionLabel>Sub-accounts ({activeAccount.subAccounts.length})</SectionLabel>
                  <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                    {activeAccount.subAccounts.map((sub) => (
                      <li key={sub.id} className="py-2 flex items-center justify-between text-xs">
                        <span className="font-medium text-gray-800 dark:text-gray-200">
                          {sub.name}
                        </span>
                        <span className="text-gray-500 tabular-nums">
                          ₹{Number(sub.balance || 0).toFixed(2)} {sub.balanceType}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              {/* Transactions */}
              {activeAccount.transactions?.length > 0 ? (
                <Card className="px-5 py-4">
                  <SectionLabel>Recent transactions ({activeAccount.transactions.length})</SectionLabel>
                  <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                    {activeAccount.transactions.map((tx, idx) => (
                      <li key={tx.id ?? idx} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-medium text-gray-800 dark:text-gray-200">
                            {tx.description || tx.reference || tx.type || "Transaction"}
                          </p>
                          {tx.date && <p className="text-[11px] text-gray-500">{tx.date}</p>}
                        </div>
                        <span className="font-semibold tabular-nums text-gray-900 dark:text-gray-100">
                          ₹{Number(tx.amount ?? 0).toFixed(2)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : (
                <Card className="py-12 px-5">
                  <div className="max-w-xs mx-auto text-center">
                    <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                      <FileText size={22} className="text-gray-400" />
                    </div>
                    <p className="text-xs md:text-[13px] font-semibold text-gray-800 dark:text-gray-100">
                      No transactions yet
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Transactions posted to this account will appear here.
                    </p>
                  </div>
                </Card>
              )}
            </div>
          </aside>
        </>
      )}

      {/* ---- CREATE / EDIT ACCOUNT MODAL ---- */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingAccount ? "Edit account" : "Create account"}
          className="fixed inset-0 bg-gray-900/50 backdrop-blur-[1px] z-[60] flex items-start justify-center pt-8 sm:pt-16 px-4 overflow-y-auto"
        >
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl w-full max-w-xl overflow-hidden animate-fade-in">
            {/* Header */}
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                  {editingAccount ? "Update" : "New"}
                </p>
                <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight mt-0.5">
                  {editingAccount ? "Edit account" : "Create account"}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleSubmit}>
              <div className="px-5 py-5 space-y-4 max-h-[65vh] overflow-y-auto">
                {localError && (
                  <div className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                    {localError}
                  </div>
                )}

                <Field
                  label="Account type"
                  required
                  error={fieldErrors?.account_type?.[0] || fieldErrors?.type?.[0]}
                >
                  <select
                    className={inputCls}
                    value={formData.type}
                    onChange={(e) => setField("type", e.target.value)}
                  >
                    {groupedCategories.length > 0
                      ? groupedCategories.map((group, gIdx) => {
                        const groupLabel = group.label || group.name || group.category || `Group ${gIdx + 1}`;
                        const items = group.types || group.options || [];
                        return (
                          <optgroup key={groupLabel} label={groupLabel}>
                            {items.map((opt) => {
                              const val = typeof opt === "string" ? opt : opt.value ?? opt.name ?? opt.type;
                              const lbl = typeof opt === "string" ? opt : opt.label ?? opt.name ?? val;
                              return (
                                <option key={val} value={val}>
                                  {lbl}
                                </option>
                              );
                            })}
                          </optgroup>
                        );
                      })
                      : flatTypes.map((opt) => {
                        const val = typeof opt === "string" ? opt : opt.value ?? opt.name ?? opt.type;
                        const lbl = typeof opt === "string" ? opt : opt.label ?? opt.name ?? val;
                        return (
                          <option key={val} value={val}>
                            {lbl}
                          </option>
                        );
                      })}
                  </select>
                </Field>

                <Field
                  label="Account name"
                  required
                  error={fieldErrors?.account_name?.[0] || fieldErrors?.name?.[0]}
                >
                  <input
                    type="text"
                    className={inputCls}
                    value={formData.name}
                    onChange={(e) => setField("name", e.target.value)}
                    autoFocus
                  />
                </Field>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field
                    label="Account code"
                    error={fieldErrors?.account_code?.[0] || fieldErrors?.code?.[0]}
                  >
                    <input
                      type="text"
                      className={inputCls}
                      value={formData.code}
                      onChange={(e) => setField("code", e.target.value)}
                    />
                  </Field>

                  <Field label="Parent account" error={fieldErrors?.parent_id?.[0]}>
                    <select
                      className={inputCls}
                      value={formData.parent_id}
                      onChange={(e) => setField("parent_id", e.target.value)}
                    >
                      <option value="">None (Top-level account)</option>
                      {parentAccountOptions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <Field
                  label="Description"
                  error={fieldErrors?.description?.[0]}
                  hint={`${formData.description.length}/500 characters`}
                >
                  <textarea
                    rows={3}
                    maxLength={500}
                    className={inputCls}
                    placeholder="Max. 500 characters"
                    value={formData.description}
                    onChange={(e) => setField("description", e.target.value)}
                  />
                </Field>

                <label className="inline-flex items-center gap-2 text-xs md:text-[12.5px] text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.watchlist}
                    onChange={(e) => setField("watchlist", e.target.checked)}
                    className="rounded border-gray-300 dark:border-gray-600 text-green-500 focus:ring-green-400"
                  />
                  Add to the watchlist on my dashboard
                </label>
              </div>

              {/* Footer */}
              <div className="px-5 py-3 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-200 dark:border-gray-700 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !formData.name.trim()}
                  className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting
                    ? "Saving…"
                    : editingAccount
                      ? "Update account"
                      : "Save account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---- DELETE CONFIRMATION MODAL ---- */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Delete account"
          className="fixed inset-0 bg-gray-900/50 backdrop-blur-[1px] z-[70] flex items-center justify-center px-4"
          onClick={() => !submitting && setDeleteTarget(null)}
        >
          <div
            className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-5 flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <Trash2 size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">
                  Delete account
                </h3>
                <p className="text-xs md:text-sm text-gray-600 dark:text-gray-300 mt-1">
                  Are you sure you want to delete{" "}
                  <span className="font-semibold text-gray-900 dark:text-gray-100">
                    "{deleteTarget.name}"
                  </span>
                  ? This action cannot be undone.
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setDeleteTarget(null)}
                className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-lg transition-colors disabled:opacity-40"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div className="px-5 py-3 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-200 dark:border-gray-700 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={confirmDelete}
                className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? "Deleting…" : "Delete account"}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        .animate-slide-in { animation: slideIn 0.3s ease-out forwards; }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in { animation: fadeIn 0.2s ease-out forwards; }
      `}</style>
    </div>
  );
};

/* ---------- sub-components ---------- */

const MiniStat = ({ label, value, icon: Icon, color, isMoney }) => {
  const bg = {
    green: "bg-green-100 dark:bg-green-900/30",
    blue: "bg-blue-100 dark:bg-blue-900/30",
    amber: "bg-amber-100 dark:bg-amber-900/30",
    red: "bg-red-100 dark:bg-red-900/30",
    violet: "bg-violet-100 dark:bg-violet-900/30",
  }[color] || "bg-gray-100 dark:bg-gray-700";

  const fg = {
    green: "text-green-600 dark:text-green-400",
    blue: "text-blue-600 dark:text-blue-400",
    amber: "text-amber-600 dark:text-amber-400",
    red: "text-red-600 dark:text-red-400",
    violet: "text-violet-600 dark:text-violet-400",
  }[color] || "text-gray-600 dark:text-gray-400";

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl p-3 md:p-4 border border-gray-200 dark:border-gray-700 transition-all hover:-translate-y-0.5 hover:shadow-soft">
      <div className="flex justify-between items-start mb-1 md:mb-2">
        <div className={`w-8 h-8 md:w-10 md:h-10 ${bg} rounded-xl flex items-center justify-center`}>
          {Icon && <Icon size={18} className={fg} />}
        </div>
      </div>
      <div className={`text-xl md:text-2xl font-bold ${fg} tabular-nums ${isMoney ? "truncate" : ""}`}>
        {value}
      </div>
      <div className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 font-medium">
        {label}
      </div>
    </div>
  );
};

export default ChartOfAccountsPage;
