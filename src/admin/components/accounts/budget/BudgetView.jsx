// src/admin/components/accounts/budget/BudgetView.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchBudgetById,
  fetchBudgets,
  updateBudget,
  deleteBudget,
  autofillBudget,
  cloneBudget,
  exportBudgetCsv,
} from "../../../store/slices/accounts/budgetsSlice";
import {
  Calendar,
  Clock,
  Edit2,
  Trash2,
  FileText,
  ArrowLeft,
  X,
  Sparkles,
  Copy,
  Download,
  Save,
  Loader2,
  AlertCircle,
} from "lucide-react";
import ConfirmModal from "../../common/ConfirmModal";
import SearchableSelect from "../../../../components/common/SearchableSelect";

/* ---------- primitives ---------- */

const GhostBtn = ({ children, className = "", ...props }) => (
  <button
    type="button"
    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs md:text-sm font-medium text-gray-600 dark:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50 ${className}`}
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

const MetaCard = ({ icon: Icon, label, value }) => (
  <div className="flex items-center gap-3">
    <div className="w-9 h-9 rounded-lg bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 flex items-center justify-center shrink-0">
      <Icon size={15} />
    </div>
    <div>
      <p className="text-[11px] text-gray-500 uppercase tracking-wider font-medium">{label}</p>
      <p className="text-xs md:text-[13px] font-semibold text-gray-800 dark:text-gray-100">
        {value || "—"}
      </p>
    </div>
  </div>
);

/* ---------- page ---------- */

const BudgetView = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();

  const {
    budgets,
    selectedBudget,
    formOptions,
    loadingDetail,
    submitting,
    actionLoading,
    error,
  } = useSelector((state) => state.budgets);

  const budget =
    selectedBudget && String(selectedBudget.id) === String(id)
      ? selectedBudget
      : budgets.find((b) => String(b.id) === String(id));

  const [editedAmounts, setEditedAmounts] = useState({});
  const [isDirty, setIsDirty] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isAutofillOpen, setIsAutofillOpen] = useState(false);
  const [autofillMode, setAutofillMode] = useState("fixed_amount");
  const [autofillValue, setAutofillValue] = useState("");
  const [autofillSourceId, setAutofillSourceId] = useState("");

  const [isCloneOpen, setIsCloneOpen] = useState(false);
  const [cloneName, setCloneName] = useState("");
  const [cloneFiscalYear, setCloneFiscalYear] = useState("");

  useEffect(() => {
    if (id) {
      dispatch(fetchBudgetById(id));
      dispatch(fetchBudgets());
    }
  }, [dispatch, id]);

  useEffect(() => {
    if (budget?.lines) {
      const map = {};
      budget.lines.forEach((line) => {
        const key = String(line.accountId ?? line.id);
        map[key] = { ...(line.amounts || {}) };
      });
      setEditedAmounts(map);
      setIsDirty(false);
    }
  }, [budget]);

  const columns = useMemo(() => {
    if (budget?.periodColumns?.length) return budget.periodColumns;
    const firstAmounts = budget?.lines?.[0]?.amounts;
    if (firstAmounts && typeof firstAmounts === "object") {
      return Object.keys(firstAmounts);
    }
    return [];
  }, [budget]);

  const groupedLines = useMemo(() => {
    const groups = {};
    (budget?.lines || []).forEach((line) => {
      const cat = line.category || "Accounts";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(line);
    });
    return Object.entries(groups);
  }, [budget]);

  const handleAmountChange = (lineKey, col, val) => {
    setEditedAmounts((prev) => ({
      ...prev,
      [lineKey]: {
        ...(prev[lineKey] || {}),
        [col]: val === "" ? 0 : Number(val),
      },
    }));
    setIsDirty(true);
  };

  const handleSaveAmounts = async () => {
    if (!budget) return;
    setFeedback(null);
    const lines = (budget.lines || []).map((line) => {
      const key = String(line.accountId ?? line.id);
      return {
        accountId: line.accountId,
        amounts: editedAmounts[key] || line.amounts || {},
      };
    });

    try {
      await dispatch(
        updateBudget({
          id: budget.id,
          formData: {
            name: budget.name,
            fiscalYear: budget.fiscalYear,
            period: budget.period,
            includeBalanceSheet: budget.includeBalanceSheet,
            accountIds: budget.accountIds,
            lines,
          },
        })
      ).unwrap();
      setIsDirty(false);
      setFeedback({ type: "success", text: "Budget amounts saved." });
      dispatch(fetchBudgetById(budget.id));
    } catch (err) {
      setFeedback({
        type: "error",
        text: typeof err === "string" ? err : err?.message || "Failed to save amounts.",
      });
    }
  };

  const handleAutofillSubmit = async (e) => {
    e.preventDefault();
    if (!budget) return;
    setFeedback(null);

    const payload = { mode: autofillMode };
    if (autofillMode === "fixed_amount" || autofillMode === "adjust_by_amount") {
      payload.amount = Number(autofillValue) || 0;
    } else if (autofillMode === "adjust_by_percentage") {
      payload.percentage = Number(autofillValue) || 0;
    } else if (autofillMode === "previous_budget") {
      payload.source_budget_id = Number(autofillSourceId);
    }

    try {
      await dispatch(autofillBudget({ id: budget.id, payload })).unwrap();
      setIsAutofillOpen(false);
      setFeedback({ type: "success", text: "Budget amounts auto-filled." });
      dispatch(fetchBudgetById(budget.id));
    } catch (err) {
      setFeedback({
        type: "error",
        text: typeof err === "string" ? err : "Failed to auto-fill budget.",
      });
    }
  };

  const handleCloneSubmit = async (e) => {
    e.preventDefault();
    if (!budget) return;
    try {
      const cloned = await dispatch(
        cloneBudget({
          id: budget.id,
          payload: {
            ...(cloneName.trim() ? { name: cloneName.trim() } : {}),
            ...(cloneFiscalYear ? { fiscal_year: cloneFiscalYear } : {}),
          },
        })
      ).unwrap();
      setIsCloneOpen(false);
      if (cloned?.id) {
        navigate(`/admin/accounts/accountant/budgets/${cloned.id}`);
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: typeof err === "string" ? err : "Failed to clone budget.",
      });
    }
  };

  const handleDelete = async () => {
    if (!budget) return;
    try {
      await dispatch(deleteBudget(budget.id)).unwrap();
      navigate("/admin/accounts/accountant/budgets");
    } catch (err) {
      setFeedback({
        type: "error",
        text: typeof err === "string" ? err : "Failed to delete budget.",
      });
      setIsDeleteOpen(false);
    }
  };

  if (loadingDetail && !budget) {
    return (
      <Card className="py-16">
        <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
          <Loader2 size={16} className="animate-spin" /> Loading budget…
        </div>
      </Card>
    );
  }

  if (!budget) {
    return (
      <div className="w-full flex items-center justify-center px-4">
        <Card className="py-16 px-6 max-w-md w-full">
          <div className="text-center">
            <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
              <FileText size={22} className="text-gray-400" />
            </div>
            <h2 className="text-xs md:text-[13px] font-semibold text-gray-800 dark:text-gray-100">
              Budget not found
            </h2>
            <p className="text-xs md:text-[12.5px] text-gray-500 mt-1.5 mb-5">
              This budget may have been deleted or the link is incorrect.
            </p>
            <button
              type="button"
              onClick={() => navigate("/admin/accounts/accountant/budgets")}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
            >
              <ArrowLeft size={13} /> Back to budgets
            </button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-hidden pb-10">
      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-start mb-4 md:mb-6 gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate("/admin/accounts/accountant/budgets")}
            className="p-1.5 mt-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
            aria-label="Back"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
              Budget
            </p>
            <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent mt-0.5 truncate">
              {budget.name}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDirty && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSaveAmounts}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md transition-all disabled:opacity-50"
            >
              <Save size={13} /> {submitting ? "Saving…" : "Save amounts"}
            </button>
          )}
          <GhostBtn
            className="border border-gray-200 dark:border-gray-700"
            onClick={() => setIsAutofillOpen(true)}
          >
            <Sparkles size={13} /> Auto-fill
          </GhostBtn>
          <GhostBtn
            className="border border-gray-200 dark:border-gray-700"
            onClick={() => navigate(`/admin/accounts/accountant/budgets/edit/${budget.id}`)}
          >
            <Edit2 size={13} /> Edit
          </GhostBtn>
          <GhostBtn
            className="border border-gray-200 dark:border-gray-700"
            onClick={() => {
              setCloneName(`${budget.name} (Copy)`);
              setCloneFiscalYear(budget.fiscalYear || "");
              setIsCloneOpen(true);
            }}
          >
            <Copy size={13} /> Clone
          </GhostBtn>
          <GhostBtn
            className="border border-gray-200 dark:border-gray-700"
            onClick={() =>
              dispatch(
                exportBudgetCsv({
                  id: budget.id,
                  fileName: `${budget.name || `budget-${budget.id}`}.csv`,
                })
              )
            }
          >
            <Download size={13} /> Export CSV
          </GhostBtn>
          <GhostBtn
            className="!px-2 border border-gray-200 dark:border-gray-700 text-red-500 hover:text-red-600"
            onClick={() => setIsDeleteOpen(true)}
            aria-label="Delete"
          >
            <Trash2 size={13} />
          </GhostBtn>
        </div>
      </div>

      {(feedback || error) && (
        <div
          className={`mb-4 px-4 py-2.5 rounded-xl text-xs flex items-center justify-between ${
            feedback?.type === "error" || error
              ? "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
              : "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {(feedback?.type === "error" || error) && <AlertCircle size={14} />}
            {feedback?.text || (typeof error === "string" ? error : "Error loading budget.")}
          </span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X size={13} />
          </button>
        </div>
      )}

      {/* ---- Meta strip ---- */}
      <Card className="px-5 py-4 mb-4">
        <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
          <MetaCard icon={Calendar} label="Fiscal year" value={budget.fiscalYear} />
          <MetaCard icon={Clock} label="Budget period" value={budget.period} />
        </div>
      </Card>

      {/* ---- Budget Breakdown Table ---- */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
            Budget breakdown
          </h2>
          <span className="text-[11px] text-gray-500">
            Click any cell to edit amounts
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[12px] whitespace-nowrap border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[10px] md:text-[11px] text-gray-500 uppercase tracking-wider">
                <th className="px-5 py-2.5 w-64 text-left font-semibold border-r border-gray-200 dark:border-gray-700 sticky left-0 bg-gray-50 dark:bg-gray-700 z-10">
                  Account
                </th>
                {columns.map((col) => (
                  <th
                    key={col}
                    className="px-3 py-2.5 text-right font-semibold border-r border-gray-200 dark:border-gray-700 min-w-[100px]"
                  >
                    {col}
                  </th>
                ))}
                <th className="px-3 py-2.5 text-right font-semibold bg-gray-100 dark:bg-gray-700">
                  Total
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-gray-800 dark:text-gray-200">
              {groupedLines.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length + 2}
                    className="px-5 py-10 text-center text-xs text-gray-500"
                  >
                    No accounts selected for this budget. Click Edit to add accounts.
                  </td>
                </tr>
              ) : (
                groupedLines.map(([category, catLines]) => {
                  const categoryColTotals = {};
                  columns.forEach((col) => {
                    categoryColTotals[col] = catLines.reduce((sum, l) => {
                      const key = String(l.accountId ?? l.id);
                      const val = editedAmounts[key]?.[col] ?? l.amounts?.[col] ?? 0;
                      return sum + (Number(val) || 0);
                    }, 0);
                  });
                  const categoryGrandTotal = Object.values(categoryColTotals).reduce(
                    (a, b) => a + b,
                    0
                  );

                  return (
                    <React.Fragment key={category}>
                      <tr className="bg-gray-50/70 dark:bg-gray-700/30 font-semibold">
                        <td className="px-5 py-2 text-gray-900 dark:text-gray-100 sticky left-0 bg-gray-50 dark:bg-gray-800 z-10 border-r border-gray-200 dark:border-gray-700">
                          {category}
                        </td>
                        {columns.map((col) => (
                          <td
                            key={col}
                            className="px-3 py-2 border-r border-gray-200 dark:border-gray-700"
                          />
                        ))}
                        <td className="px-3 py-2 bg-gray-100 dark:bg-gray-700" />
                      </tr>

                      {catLines.map((line) => {
                        const key = String(line.accountId ?? line.id);
                        const rowAmounts = editedAmounts[key] || line.amounts || {};
                        const rowTotal = columns.reduce(
                          (sum, col) => sum + (Number(rowAmounts[col]) || 0),
                          0
                        );

                        return (
                          <tr
                            key={key}
                            className="hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors"
                          >
                            <td className="px-5 py-2 pl-8 text-gray-700 dark:text-gray-300 sticky left-0 bg-white dark:bg-gray-800 z-10 border-r border-gray-200 dark:border-gray-700">
                              {line.accountCode
                                ? `${line.accountCode} — ${line.accountName}`
                                : line.accountName}
                            </td>
                            {columns.map((col) => (
                              <td
                                key={col}
                                className="px-2 py-1 border-r border-gray-200 dark:border-gray-700"
                              >
                                <input
                                  type="number"
                                  step="0.01"
                                  value={rowAmounts[col] ?? 0}
                                  onChange={(e) => handleAmountChange(key, col, e.target.value)}
                                  className="w-full text-right px-2 py-1 text-xs bg-transparent border border-transparent hover:border-gray-200 dark:hover:border-gray-600 focus:border-green-400 focus:bg-white dark:focus:bg-gray-900 rounded tabular-nums focus:outline-none"
                                />
                              </td>
                            ))}
                            <td className="px-3 py-2 text-right bg-gray-100 dark:bg-gray-700 font-medium tabular-nums">
                              {rowTotal.toFixed(2)}
                            </td>
                          </tr>
                        );
                      })}

                      <tr className="font-semibold bg-gray-50/40 dark:bg-gray-700/20">
                        <td className="px-5 py-2 pl-8 text-gray-800 dark:text-gray-100 sticky left-0 bg-gray-50 dark:bg-gray-800 z-10 border-r border-gray-200 dark:border-gray-700">
                          Total for {category}
                        </td>
                        {columns.map((col) => (
                          <td
                            key={col}
                            className="px-3 py-2 text-right tabular-nums border-r border-gray-200 dark:border-gray-700"
                          >
                            {categoryColTotals[col].toFixed(2)}
                          </td>
                        ))}
                        <td className="px-3 py-2 text-right bg-gray-200 dark:bg-gray-600 tabular-nums">
                          {categoryGrandTotal.toFixed(2)}
                        </td>
                      </tr>
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-gray-200 dark:border-gray-700 flex items-center gap-1.5 text-[11.5px] text-gray-500">
          <span>Amounts are displayed in your base currency</span>
          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 text-[10px] font-semibold uppercase tracking-wider">
            {budget.currency || "INR"}
          </span>
        </div>
      </Card>

      {/* Autofill Modal */}
      {isAutofillOpen && (
        <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                Auto-fill Budget Amounts
              </h3>
              <button
                type="button"
                onClick={() => setIsAutofillOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-lg"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleAutofillSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
                  Auto-fill Mode
                </label>
                <SearchableSelect
                  value={autofillMode}
                  onChange={(val) => setAutofillMode(val || "fixed_amount")}
                  clearable={false}
                  options={[
                    { value: "fixed_amount", label: "Fixed Amount per Period" },
                    { value: "adjust_by_amount", label: "Adjust Existing by Amount" },
                    { value: "adjust_by_percentage", label: "Adjust Existing by Percentage (%)" },
                    { value: "previous_budget", label: "Copy from Previous Budget" },
                  ]}
                />
              </div>

              {autofillMode === "previous_budget" ? (
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
                    Source Budget
                  </label>
                  <SearchableSelect
                    value={autofillSourceId}
                    onChange={(val) => setAutofillSourceId(val)}
                    placeholder="Select budget"
                    options={budgets
                      .filter((b) => String(b.id) !== String(budget.id))
                      .map((b) => ({
                        value: String(b.id),
                        label: `${b.name} (${b.fiscalYear})`,
                      }))}
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
                    {autofillMode === "adjust_by_percentage" ? "Percentage (%)" : "Amount"}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={autofillValue}
                    onChange={(e) => setAutofillValue(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg"
                    required
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAutofillOpen(false)}
                  className="px-4 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-gray-700 rounded-full"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full disabled:opacity-50"
                >
                  {actionLoading ? "Applying…" : "Apply"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clone Modal */}
      {isCloneOpen && (
        <div className="fixed inset-0 bg-gray-900/40 backdrop-blur-[1px] z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                Clone Budget
              </h3>
              <button
                type="button"
                onClick={() => setIsCloneOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-lg"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCloneSubmit} className="p-5 space-y-4">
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
                    : [budget.fiscalYear].filter(Boolean)
                  ).map((fy) => ({ value: fy, label: fy }))}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCloneOpen(false)}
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
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete budget"
        message={`Are you sure you want to delete "${budget.name}"? This action cannot be undone.`}
        confirmText={actionLoading ? "Deleting…" : "Delete"}
        variant="danger"
        isLoading={actionLoading}
      />
    </div>
  );
};

export default BudgetView;
