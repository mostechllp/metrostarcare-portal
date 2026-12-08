// src/admin/components/accounts/budget/BudgetForm.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  createBudget,
  updateBudget,
  fetchBudgetById,
  fetchBudgetFormOptions,
  clearBudgetErrors,
} from "../../../store/slices/accounts/budgetsSlice";
import {
  X,
  ChevronRight,
  Sparkles,
  AlertCircle,
  Loader2,
  Check,
} from "lucide-react";
import SearchableSelect from "../../../../components/common/SearchableSelect";

const inputCls =
  "w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-400 transition";

/* ---------- primitives ---------- */

const Field = ({ label, required, children, className = "" }) => (
  <div className={`flex flex-col gap-1.5 ${className}`}>
    <label className="flex items-center gap-1 text-xs font-medium text-gray-600 dark:text-gray-300">
      {label}
      {required && <span className="text-red-500">*</span>}
    </label>
    {children}
  </div>
);

const Card = ({ title, description, children, className = "" }) => (
  <section
    className={`bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-soft ${className}`}
  >
    {(title || description) && (
      <div className="px-5 sm:px-6 pt-5 pb-1">
        {title && (
          <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
            {title}
          </h2>
        )}
        {description && <p className="text-xs text-gray-500 mt-0.5">{description}</p>}
      </div>
    )}
    <div className="px-5 sm:px-6 py-5">{children}</div>
  </section>
);

const isBalanceSheetCategory = (category = "") => {
  const lower = category.toLowerCase();
  return (
    lower.includes("asset") ||
    lower.includes("liability") ||
    lower.includes("equity") ||
    lower.includes("bank") ||
    lower.includes("cash")
  );
};

/* ---------- page ---------- */

const BudgetForm = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const {
    formOptions,
    selectedBudget,
    loadingOptions,
    loadingDetail,
    submitting,
    error,
  } = useSelector((state) => state.budgets);

  const [validationError, setValidationError] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    fiscalYear: "",
    period: "Monthly",
    includeBalanceSheet: false,
    accountIds: [],
  });

  useEffect(() => {
    dispatch(clearBudgetErrors());
    dispatch(fetchBudgetFormOptions());
    if (isEdit && id) {
      dispatch(fetchBudgetById(id));
    }
  }, [dispatch, isEdit, id]);

  useEffect(() => {
    if (!isEdit && formOptions.fiscalYears?.length && !formData.fiscalYear) {
      setFormData((prev) => ({ ...prev, fiscalYear: formOptions.fiscalYears[0] }));
    }
  }, [isEdit, formOptions.fiscalYears, formData.fiscalYear]);

  useEffect(() => {
    if (isEdit && selectedBudget && String(selectedBudget.id) === String(id)) {
      setFormData({
        name: selectedBudget.name || "",
        fiscalYear: selectedBudget.fiscalYear || "",
        period: selectedBudget.period || "Monthly",
        includeBalanceSheet: Boolean(selectedBudget.includeBalanceSheet),
        accountIds: selectedBudget.accountIds || [],
      });
    }
  }, [isEdit, id, selectedBudget]);

  const setField = (key, value) => setFormData((prev) => ({ ...prev, [key]: value }));

  const visibleGroups = useMemo(() => {
    const groups = formOptions.groupedAccounts || [];
    if (formData.includeBalanceSheet) return groups;
    return groups.filter((g) => !isBalanceSheetCategory(g.category));
  }, [formOptions.groupedAccounts, formData.includeBalanceSheet]);

  const toggleAccount = (accountId) => {
    const numId = Number(accountId);
    setFormData((prev) => {
      const exists = prev.accountIds.includes(numId);
      return {
        ...prev,
        accountIds: exists
          ? prev.accountIds.filter((x) => x !== numId)
          : [...prev.accountIds, numId],
      };
    });
  };

  const toggleCategory = (accounts) => {
    const ids = accounts.map((a) => Number(a.id));
    const allSelected = ids.every((aid) => formData.accountIds.includes(aid));
    setFormData((prev) => ({
      ...prev,
      accountIds: allSelected
        ? prev.accountIds.filter((x) => !ids.includes(x))
        : Array.from(new Set([...prev.accountIds, ...ids])),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError(null);
    if (!formData.name.trim()) {
      setValidationError("Budget name is required.");
      return;
    }
    if (!formData.fiscalYear) {
      setValidationError("Fiscal year is required.");
      return;
    }

    try {
      let saved;
      if (isEdit) {
        saved = await dispatch(updateBudget({ id, formData })).unwrap();
      } else {
        saved = await dispatch(createBudget(formData)).unwrap();
      }
      if (saved?.id) {
        navigate(`/admin/accounts/accountant/budgets/${saved.id}`);
      } else {
        navigate("/admin/accounts/accountant/budgets");
      }
    } catch (err) {
      setValidationError(
        typeof err === "string" ? err : err?.message || "Failed to save budget."
      );
    }
  };

  const fiscalYears =
    formOptions.fiscalYears?.length > 0
      ? formOptions.fiscalYears
      : ["Apr 2026 - Mar 2027", "Apr 2025 - Mar 2026"];

  const periods =
    formOptions.periods?.length > 0
      ? formOptions.periods
      : ["Monthly", "Quarterly", "Half-Yearly", "Yearly"];

  return (
    <div className="w-full overflow-x-hidden pb-24">
      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-start mb-4 md:mb-6 gap-3">
        <div className="min-w-0">
          <nav className="flex items-center gap-1.5 text-[11px] text-gray-500 mb-1.5 flex-wrap">
            <Link
              to="/admin/dashboard"
              className="hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
            >
              Home
            </Link>
            <ChevronRight size={11} className="text-gray-400" />
            <Link
              to="/admin/accounts/accountant/budgets"
              className="hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
            >
              Budgets
            </Link>
            <ChevronRight size={11} className="text-gray-400" />
            <span className="text-gray-700 dark:text-gray-300 font-medium">
              {isEdit ? "Edit" : "New"}
            </span>
          </nav>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            {isEdit ? "Edit budget" : "New budget"}
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            Define the fiscal year and period, then pick the accounts to track
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/admin/accounts/accountant/budgets")}
          className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>

      {/* ---- Info banner ---- */}
      <div className="mb-4 flex items-start gap-2.5 px-4 py-2.5 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200/80 dark:border-green-800/60 text-xs md:text-[12.5px] text-gray-700 dark:text-gray-300">
        <Sparkles size={14} className="text-green-600 dark:text-green-400 mt-0.5 shrink-0" />
        <p className="leading-relaxed">
          Budgets help you forecast income and expenses, and auto-fill amounts across
          periods.
        </p>
      </div>

      {(validationError || error) && (
        <div className="mb-4 flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs md:text-sm text-red-700 dark:text-red-300">
          <AlertCircle size={15} className="shrink-0" />
          <span>{validationError || (typeof error === "string" ? error : "Error saving budget.")}</span>
        </div>
      )}

      {isEdit && loadingDetail ? (
        <Card>
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-gray-500">
            <Loader2 size={16} className="animate-spin" /> Loading budget…
          </div>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Budget details */}
          <Card
            title="Budget details"
            description="Name, fiscal year, and reporting frequency"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
              <Field label="Name" required className="md:col-span-2">
                <input
                  type="text"
                  className={`${inputCls} max-w-md`}
                  value={formData.name}
                  onChange={(e) => setField("name", e.target.value)}
                  required
                  autoFocus
                />
              </Field>

              <Field label="Fiscal year" required>
                <SearchableSelect
                  value={formData.fiscalYear}
                  onChange={(val) => setField("fiscalYear", val)}
                  clearable={false}
                  options={fiscalYears.map((fy) => ({ value: fy, label: fy }))}
                />
              </Field>

              <Field label="Budget period" required>
                <SearchableSelect
                  value={formData.period}
                  onChange={(val) => setField("period", val)}
                  clearable={false}
                  options={periods.map((p) => ({ value: p, label: p }))}
                />
              </Field>
            </div>
          </Card>

          {/* Accounts selection */}
          <Card
            title="Accounts"
            description={`Select the accounts to forecast in this budget (${formData.accountIds.length} selected)`}
          >
            <div className="mb-4 pb-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between flex-wrap gap-2">
              <label className="inline-flex items-center gap-2 text-xs md:text-[12.5px] font-medium text-gray-700 dark:text-gray-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.includeBalanceSheet}
                  onChange={(e) => setField("includeBalanceSheet", e.target.checked)}
                  className="rounded border-gray-300 dark:border-gray-600 text-green-500 focus:ring-green-400"
                />
                Include asset, liability, and equity accounts
              </label>
            </div>

            {loadingOptions ? (
              <div className="py-8 text-center text-xs text-gray-500">
                <span className="inline-flex items-center gap-2">
                  <Loader2 size={14} className="animate-spin" /> Loading accounts…
                </span>
              </div>
            ) : visibleGroups.length === 0 ? (
              <p className="text-xs text-gray-500">No active accounts available.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleGroups.map((group) => {
                  const accounts = group.accounts || [];
                  const allSelected =
                    accounts.length > 0 &&
                    accounts.every((a) => formData.accountIds.includes(Number(a.id)));
                  return (
                    <div
                      key={group.category}
                      className="border border-gray-200 dark:border-gray-700 rounded-xl p-3.5"
                    >
                      <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-gray-100 dark:border-gray-700/60">
                        <span className="text-xs font-semibold text-gray-800 dark:text-gray-100">
                          {group.category}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleCategory(accounts)}
                          className="text-[11px] font-medium text-green-600 dark:text-green-400 hover:underline"
                        >
                          {allSelected ? "Deselect all" : "Select all"}
                        </button>
                      </div>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                        {accounts.map((acc) => {
                          const checked = formData.accountIds.includes(Number(acc.id));
                          return (
                            <label
                              key={acc.id}
                              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                                checked
                                  ? "bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-200"
                                  : "hover:bg-gray-50 dark:hover:bg-gray-700/40 text-gray-700 dark:text-gray-300"
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleAccount(acc.id)}
                                  className="rounded border-gray-300 dark:border-gray-600 text-green-500 focus:ring-green-400"
                                />
                                <span className="truncate">
                                  {acc.code ? `${acc.code} — ${acc.name}` : acc.name}
                                </span>
                              </span>
                              {checked && <Check size={12} className="text-green-500 shrink-0" />}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Footer actions */}
          <div className="sticky bottom-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-gradient-to-t from-gray-50 dark:from-gray-900 via-gray-50/95 dark:via-gray-900/95 to-transparent">
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => navigate("/admin/accounts/accountant/budgets")}
                className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting
                  ? "Saving…"
                  : isEdit
                    ? "Save changes"
                    : "Create budget"}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};

export default BudgetForm;
