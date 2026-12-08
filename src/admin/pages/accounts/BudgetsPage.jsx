// src/admin/pages/accounts/BudgetsPage.jsx
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchBudgets,
  fetchBudgetFormOptions,
  deleteBudget,
  cloneBudget,
  exportBudgetCsv,
} from "../../store/slices/accounts/budgetsSlice";
import {
  Plus,
  Eye,
  Edit2,
  Trash2,
  Target,
  Search,
  CalendarDays,
  CalendarRange,
  Calendar,
  Copy,
  Download,
  AlertCircle,
  Loader2,
  X,
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import SearchableSelect from "../../../components/common/SearchableSelect";

/* ---------- primitives ---------- */

const Card = ({ children, className = "" }) => (
  <div
    className={`bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-soft ${className}`}
  >
    {children}
  </div>
);

const IconAction = ({ icon: Icon, label, onClick, tone = "default" }) => {
  const tones = {
    default:
      "text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700",
    danger:
      "text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20",
    primary:
      "text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20",
    warning:
      "text-gray-400 hover:text-orange-500 dark:hover:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-900/20",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`p-1.5 rounded-lg transition-colors ${tones[tone]}`}
    >
      <Icon size={14} />
    </button>
  );
};

/* ---------- page ---------- */

const BudgetsPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { budgets, periodCounts, formOptions, loading, actionLoading, error } = useSelector(
    (state) => state.budgets
  );

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const [cloneTarget, setCloneTarget] = useState(null);
  const [cloneName, setCloneName] = useState("");
  const [cloneFiscalYear, setCloneFiscalYear] = useState("");
  const [cloneError, setCloneError] = useState(null);

  const [filters, setFilters] = useState({
    search: "",
    period: "all",
    fiscal_year: "all",
  });

  useEffect(() => {
    dispatch(fetchBudgetFormOptions());
  }, [dispatch]);

  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch(fetchBudgets(filters));
    }, filters.search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [dispatch, filters]);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await dispatch(deleteBudget(deleteTarget.id)).unwrap();
      setIsDeleting(false);
      setDeleteTarget(null);
      dispatch(fetchBudgets(filters));
    } catch (err) {
      setIsDeleting(false);
      setDeleteError(typeof err === "string" ? err : err?.message || "Failed to delete budget.");
    }
  };

  const openCloneModal = (budget) => {
    setCloneTarget(budget);
    setCloneName(`${budget.name} (Copy)`);
    setCloneFiscalYear(budget.fiscalYear || "");
    setCloneError(null);
  };

  const handleCloneSubmit = async (e) => {
    e.preventDefault();
    if (!cloneTarget) return;
    setCloneError(null);
    try {
      const cloned = await dispatch(
        cloneBudget({
          id: cloneTarget.id,
          payload: {
            ...(cloneName.trim() ? { name: cloneName.trim() } : {}),
            ...(cloneFiscalYear ? { fiscal_year: cloneFiscalYear } : {}),
          },
        })
      ).unwrap();
      setCloneTarget(null);
      dispatch(fetchBudgets(filters));
      if (cloned?.id) {
        navigate(`/admin/accounts/accountant/budgets/${cloned.id}`);
      }
    } catch (err) {
      setCloneError(typeof err === "string" ? err : "Failed to clone budget.");
    }
  };

  const hasActiveFilters =
    filters.search !== "" || filters.period !== "all" || filters.fiscal_year !== "all";

  const totalBudgets = Number(periodCounts?.total ?? budgets.length);
  const monthlyCount = Number(
    periodCounts?.Monthly ??
      periodCounts?.monthly ??
      budgets.filter((b) => b.period === "Monthly").length
  );
  const quarterlyCount = Number(
    periodCounts?.Quarterly ??
      periodCounts?.quarterly ??
      budgets.filter((b) => b.period === "Quarterly").length
  );
  const yearlyCount = Number(
    periodCounts?.Yearly ??
      periodCounts?.yearly ??
      budgets.filter((b) => b.period === "Yearly").length
  );

  return (
    <div className="w-full overflow-x-hidden">
      {/* ---- Stats Cards ---- */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat label="Total Budgets" value={totalBudgets} icon={Target} color="green" />
        <MiniStat label="Monthly" value={monthlyCount} icon={CalendarDays} color="blue" />
        <MiniStat label="Quarterly" value={quarterlyCount} icon={CalendarRange} color="violet" />
        <MiniStat label="Yearly" value={yearlyCount} icon={Calendar} color="amber" />
      </div>

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Budgets
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {totalBudgets === 0
              ? "No budgets created yet"
              : `${totalBudgets} ${totalBudgets === 1 ? "budget" : "budgets"}`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/admin/accounts/accountant/budgets/new")}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
        >
          <Plus size={14} /> New Budget
        </button>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs md:text-sm text-red-700 dark:text-red-300">
          <AlertCircle size={15} className="shrink-0" />
          <span>{typeof error === "string" ? error : "Unable to load budgets."}</span>
        </div>
      )}

      {/* ---- Empty / Table ---- */}
      {!loading && budgets.length === 0 && !hasActiveFilters ? (
        <Card className="py-16 px-6">
          <div className="max-w-md mx-auto text-center">
            <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
              <Target size={22} className="text-gray-400" />
            </div>
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
              Budget your business finances
            </h2>
            <p className="text-sm text-gray-500 mt-1.5 mb-6">
              Create budgets for the various activities of your business,
              compare them with actuals, and see how it's performing.
            </p>
            <button
              type="button"
              onClick={() => navigate("/admin/accounts/accountant/budgets/new")}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
            >
              <Plus size={14} /> Create budget
            </button>
          </div>

          <div className="mt-12 max-w-md mx-auto space-y-2">
            {[
              "Forecast income and expenses per period",
              "Auto-fill amounts from fixed values, adjustments, or prior budgets",
              "Export budget breakdowns as CSV at any time",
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
            <div className="w-40">
              <SearchableSelect
                value={filters.period}
                onChange={(val) => setFilters((p) => ({ ...p, period: val || "all" }))}
                clearable={false}
                options={[
                  { value: "all", label: "All Periods" },
                  ...(formOptions.periods || ["Monthly", "Quarterly", "Half-Yearly", "Yearly"]).map(
                    (p) => ({ value: p, label: p })
                  ),
                ]}
              />
            </div>

            <div className="w-48">
              <SearchableSelect
                value={filters.fiscal_year}
                onChange={(val) => setFilters((p) => ({ ...p, fiscal_year: val || "all" }))}
                clearable={false}
                options={[
                  { value: "all", label: "All Fiscal Years" },
                  ...(formOptions.fiscalYears || []).map((fy) => ({
                    value: fy,
                    label: fy,
                  })),
                ]}
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => setFilters({ search: "", period: "all", fiscal_year: "all" })}
                className="text-xs text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 underline"
              >
                Clear
              </button>
            )}

            <div className="relative ml-auto w-full sm:w-64">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                placeholder="Search budgets…"
                value={filters.search}
                onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
                className="w-full pl-9 pr-3 py-1.5 text-xs md:text-sm bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-700 rounded-full text-gray-700 dark:text-gray-200 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[700px] lg:min-w-0">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                    <th className="px-4 sm:px-5 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Name
                    </th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Fiscal year
                    </th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Budget period
                    </th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-xs text-gray-500">
                        <span className="inline-flex items-center gap-2">
                          <Loader2 size={15} className="animate-spin" /> Loading budgets…
                        </span>
                      </td>
                    </tr>
                  ) : budgets.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-xs md:text-[13px] text-gray-500">
                        No budgets match the current filters.
                      </td>
                    </tr>
                  ) : (
                    budgets.map((budget) => (
                      <tr
                        key={budget.id}
                        className="group cursor-pointer border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                        onClick={() =>
                          navigate(`/admin/accounts/accountant/budgets/${budget.id}`)
                        }
                      >
                        <td className="px-4 sm:px-5 py-2 md:py-3 text-xs md:text-sm font-semibold whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/admin/accounts/accountant/budgets/${budget.id}`);
                            }}
                            className="text-left font-semibold text-gray-800 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 hover:underline transition-colors"
                          >
                            {budget.name}
                          </button>
                        </td>
                        <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400">
                          {budget.fiscalYear}
                        </td>
                        <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400">
                          {budget.period}
                        </td>
                        <td
                          className="px-3 md:px-4 py-2 md:py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1">
                            <IconAction
                              icon={Eye}
                              label="View"
                              tone="primary"
                              onClick={() =>
                                navigate(`/admin/accounts/accountant/budgets/${budget.id}`)
                              }
                            />
                            <IconAction
                              icon={Edit2}
                              label="Edit"
                              tone="warning"
                              onClick={() =>
                                navigate(`/admin/accounts/accountant/budgets/edit/${budget.id}`)
                              }
                            />
                            <IconAction
                              icon={Copy}
                              label="Clone"
                              onClick={() => openCloneModal(budget)}
                            />
                            <IconAction
                              icon={Download}
                              label="Export CSV"
                              onClick={() =>
                                dispatch(
                                  exportBudgetCsv({
                                    id: budget.id,
                                    fileName: `${budget.name || `budget-${budget.id}`}.csv`,
                                  })
                                )
                              }
                            />
                            <IconAction
                              icon={Trash2}
                              label="Delete"
                              tone="danger"
                              onClick={() => setDeleteTarget(budget)}
                            />
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      )}

      {/* Clone Modal */}
      {cloneTarget && (
        <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                Clone Budget
              </h3>
              <button
                type="button"
                onClick={() => setCloneTarget(null)}
                className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-lg"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCloneSubmit} className="p-5 space-y-4">
              {cloneError && (
                <p className="text-xs text-red-600 dark:text-red-400">{cloneError}</p>
              )}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
                  New Budget Name
                </label>
                <input
                  type="text"
                  value={cloneName}
                  onChange={(e) => setCloneName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
                  Fiscal Year
                </label>
                <SearchableSelect
                  value={cloneFiscalYear}
                  onChange={(val) => setCloneFiscalYear(val)}
                  clearable={false}
                  options={(formOptions.fiscalYears?.length
                    ? formOptions.fiscalYears
                    : [cloneTarget.fiscalYear].filter(Boolean)
                  ).map((fy) => ({ value: fy, label: fy }))}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCloneTarget(null)}
                  className="px-4 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-gray-700 rounded-full"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full disabled:opacity-50"
                >
                  {actionLoading ? "Cloning…" : "Clone"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete budget"
        message={
          deleteError
            ? deleteError
            : isDeleting
              ? "Deleting budget, please wait..."
              : `Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`
        }
        confirmText={isDeleting ? "Deleting…" : "Delete"}
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
};

/* ---------- sub-components ---------- */

const MiniStat = ({ label, value, icon: Icon, color, isMoney }) => {
  const bg =
    {
      green: "bg-green-100 dark:bg-green-900/30",
      blue: "bg-blue-100 dark:bg-blue-900/30",
      amber: "bg-amber-100 dark:bg-amber-900/30",
      red: "bg-red-100 dark:bg-red-900/30",
      violet: "bg-violet-100 dark:bg-violet-900/30",
    }[color] || "bg-gray-100 dark:bg-gray-700";

  const fg =
    {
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
      <div
        className={`text-xl md:text-2xl font-bold ${fg} tabular-nums ${
          isMoney ? "truncate" : ""
        }`}
      >
        {value}
      </div>
      <div className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 font-medium">
        {label}
      </div>
    </div>
  );
};

export default BudgetsPage;
