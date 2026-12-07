// src/admin/pages/accounts/CurrencyAdjustmentsPage.jsx
import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchCurrencyAdjustments,
  fetchCurrencyAdjustmentFormOptions,
  addAdjustment,
  deleteAdjustment,
  clearError,
} from "../../store/slices/accounts/currencyAdjustmentsSlice";
import {
  Plus,
  ChevronDown,
  X,
  Trash2,
  UserPlus,
  TrendingUp,
  Coins,
  Loader2,
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import DateInput from "../../components/common/DateInput";
import SearchableSelect from "../../../components/common/SearchableSelect";
import { showToast } from "../../../components/common/Toast";

const PERIOD_OPTIONS = [
  { value: "all", label: "All periods" },
  { value: "today", label: "Today" },
  { value: "this_week", label: "This week" },
  { value: "this_month", label: "This month" },
  { value: "this_quarter", label: "This quarter" },
  { value: "this_year", label: "This year" },
];

const inputCls =
  "w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-400 transition";

/* ---------- primitives ---------- */

const GhostBtn = ({ children, className = "", ...props }) => (
  <button
    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs md:text-sm font-medium text-gray-600 dark:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors ${className}`}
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

const Field = ({ label, required, children, className = "" }) => (
  <div className={`flex flex-col gap-1.5 ${className}`}>
    <label className="flex items-center gap-1 text-xs font-medium text-gray-600 dark:text-gray-300">
      {label}
      {required && <span className="text-red-500">*</span>}
    </label>
    {children}
  </div>
);

const IconAction = ({ icon: Icon, label, onClick, tone = "default" }) => {
  const tones = {
    default:
      "text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700",
    danger:
      "text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20",
  };
  return (
    <button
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

const CurrencyAdjustmentsPage = () => {
  const dispatch = useDispatch();
  const {
    adjustments,
    formOptions,
    pagination,
    summary,
    loading: isLoading,
    optionsLoading,
    submitting,
    deleting: isDeleting,
    error,
  } = useSelector((state) => state.currencyAdjustments);

  const [period, setPeriod] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [formError, setFormError] = useState(null);

  const [formData, setFormData] = useState({
    currencyCode: "",
    currencyName: "",
    date: new Date().toISOString().split("T")[0],
    exchangeRate: "",
    notes: "",
  });

  useEffect(() => {
    if (!formOptions.loaded) {
      dispatch(fetchCurrencyAdjustmentFormOptions());
    }
  }, [dispatch, formOptions.loaded]);

  useEffect(() => {
    dispatch(
      fetchCurrencyAdjustments({ period, page: currentPage, per_page: 15 }),
    );
  }, [dispatch, period, currentPage]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => dispatch(clearError()), 5000);
    return () => clearTimeout(t);
  }, [error, dispatch]);

  const baseCurrency = formOptions.baseCurrency || "INR";

  const openNewModal = () => {
    const first = formOptions.currencies?.[0];

    setFormError(null);
    setFormData({
      currencyCode: first?.code || "",
      currencyName: first?.label || "",
      date: new Date().toISOString().split("T")[0],
      exchangeRate: first?.exchange_rate || "",
      notes: "",
    });

    setIsModalOpen(true);
  };

  const setField = (key, value) =>
    setFormData((prev) => ({ ...prev, [key]: value }));

  const handleCurrencyChange = (val) => {
    const match = (formOptions.currencies || []).find((c) => c.code === val);

    setFormData((prev) => ({
      ...prev,
      currencyCode: match?.code || val || "",
      currencyName: match?.label || "",
      exchangeRate: match?.exchange_rate || prev.exchangeRate,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);

    if (!formData.currencyCode || !formData.currencyName) {
      setFormError("Please select a foreign currency.");
      return;
    }
    if (formData.currencyCode.toUpperCase() === baseCurrency.toUpperCase()) {
      setFormError(`Currency cannot be the base currency (${baseCurrency}).`);
      return;
    }
    if (!formData.date) {
      setFormError("Please select an adjustment date.");
      return;
    }
    const rateNum = Number(formData.exchangeRate);
    if (!Number.isFinite(rateNum) || rateNum <= 0) {
      setFormError("Exchange rate must be greater than 0.");
      return;
    }
    if (!formData.notes.trim()) {
      setFormError("Please enter notes.");
      return;
    }
    if (formData.notes.length > 500) {
      setFormError("Notes cannot exceed 500 characters.");
      return;
    }

    try {
      await dispatch(addAdjustment(formData)).unwrap();
      setIsModalOpen(false);
      showToast("Currency adjustment recorded", "success");
      dispatch(
        fetchCurrencyAdjustments({ period, page: currentPage, per_page: 15 }),
      );
    } catch (err) {
      setFormError(
        typeof err === "string"
          ? err
          : err?.message || "Failed to record adjustment.",
      );
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await dispatch(deleteAdjustment(deleteTarget.id)).unwrap();
      setDeleteTarget(null);
      showToast("Currency adjustment deleted", "success");
      dispatch(
        fetchCurrencyAdjustments({ period, page: currentPage, per_page: 15 }),
      );
    } catch (err) {
      showToast(
        typeof err === "string"
          ? err
          : err?.message || "Failed to delete adjustment.",
        "error",
      );
    }
  };

  const currencyCode = formData.currencyCode || "FCY";

  const totalAdjustments =
    summary?.total_count ?? pagination.total ?? adjustments.length;
  const gainCount =
    summary?.gain_count ?? adjustments.filter((a) => a.gainLoss >= 0).length;
  const lossCount =
    summary?.loss_count ?? adjustments.filter((a) => a.gainLoss < 0).length;
  const netGainLoss =
    summary?.net_gain_loss ??
    adjustments.reduce((s, a) => s + (Number(a.gainLoss) || 0), 0);

  return (
    <div className="w-full overflow-x-hidden">
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <span className="flex-1">{String(error)}</span>
          <button onClick={() => dispatch(clearError())} aria-label="Dismiss">
            <X size={16} />
          </button>
        </div>
      )}

      {/* ---- Stats Cards ---- */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat
          label="Total Adjustments"
          value={totalAdjustments}
          icon="fas fa-coins"
          color="green"
        />
        <MiniStat
          label="Gains"
          value={gainCount}
          icon="fas fa-arrow-trend-up"
          color="blue"
        />
        <MiniStat
          label="Losses"
          value={lossCount}
          icon="fas fa-arrow-trend-down"
          color="violet"
        />
        <MiniStat
          label="Net Gain / Loss"
          value={`${netGainLoss >= 0 ? "+" : ""}${netGainLoss.toFixed(2)}`}
          icon="fas fa-scale-balanced"
          color={netGainLoss >= 0 ? "amber" : "red"}
          isMoney
        />
      </div>

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Base currency adjustments
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {totalAdjustments === 0
              ? "No adjustments recorded yet"
              : `${totalAdjustments} ${totalAdjustments === 1 ? "adjustment" : "adjustments"} recorded`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={14} /> New Adjustment
          </button>
        </div>
      </div>

      {/* ---- Empty / Loading / Table ---- */}
      {isLoading && adjustments.length === 0 ? (
        <Card className="py-16 px-6 flex items-center justify-center">
          <Loader2 size={28} className="animate-spin text-green-500" />
        </Card>
      ) : totalAdjustments === 0 && period === "all" ? (
        <Card className="py-16 px-6">
          <div className="max-w-md mx-auto text-center">
            <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
              <Coins size={22} className="text-gray-400" />
            </div>
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
              Record your first adjustment
            </h2>
            <p className="text-sm text-gray-500 mt-1.5 mb-6">
              Record a base currency adjustment to correct fluctuations in
              exchange rates across your foreign-currency accounts.
            </p>
            <button
              onClick={openNewModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
            >
              <Plus size={14} /> New adjustment
            </button>
          </div>

          <div className="mt-12 max-w-md mx-auto space-y-2">
            {[
              "Align foreign balances with the latest exchange rate",
              "Book unrealized gains and losses automatically",
              "Keep an audit trail of every revaluation",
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
          <div className="flex items-center gap-3 px-4 sm:px-5 py-3 border-b border-gray-200 dark:border-gray-700">
            <div className="w-44">
              <SearchableSelect
                value={period}
                onChange={(val) => {
                  setPeriod(val || "all");
                  setCurrentPage(1);
                }}
                options={PERIOD_OPTIONS}
                clearable={false}
              />
            </div>
            <div className="h-4 w-px bg-gray-200 dark:bg-gray-700" />
            <input
              type="checkbox"
              className="rounded border-gray-300 dark:border-gray-600 text-green-500 focus:ring-green-400"
              aria-label="Select all"
            />
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[900px] lg:min-w-0">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                    <th className="w-10 px-4 sm:px-5 py-2 md:py-3"></th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      <span className="inline-flex items-center gap-1">
                        Date <ChevronDown size={11} className="text-gray-400" />
                      </span>
                    </th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Currency
                    </th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Exchange rate
                    </th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Gain / loss
                    </th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Notes
                    </th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {adjustments.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-xs md:text-sm text-gray-500 dark:text-gray-400"
                      >
                        No currency adjustments found for this period.
                      </td>
                    </tr>
                  ) : (
                    adjustments.map((adj) => (
                      <tr
                        key={adj.id}
                        className="group cursor-pointer border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                      >
                        <td
                          className="px-3 md:px-4 py-2 md:py-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            className="rounded border-gray-300 dark:border-gray-600 text-green-500 focus:ring-green-400"
                            aria-label={`Select adjustment ${adj.id}`}
                          />
                        </td>
                        <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 tabular-nums">
                          {adj.date}
                        </td>
                        <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-200">
                          {adj.currency}
                        </td>
                        <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-300 tabular-nums">
                          {adj.exchangeRate}
                        </td>
                        <td className="px-3 md:px-4 py-2 md:py-3 text-right">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold tabular-nums ${
                              adj.gainLoss >= 0
                                ? "text-green-600 dark:text-green-400"
                                : "text-red-600 dark:text-red-400"
                            }`}
                          >
                            <TrendingUp
                              size={12}
                              className={adj.gainLoss >= 0 ? "" : "rotate-180"}
                            />
                            {adj.gainLoss >= 0 ? "+" : ""}
                            {Number(adj.gainLoss).toFixed(2)}
                          </span>
                        </td>
                        <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-500 dark:text-gray-400 truncate max-w-[220px]">
                          {adj.notes || "—"}
                        </td>
                        <td className="px-3 md:px-4 py-2 md:py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <IconAction
                              icon={Trash2}
                              label="Delete adjustment"
                              tone="danger"
                              onClick={() => setDeleteTarget(adj)}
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

          {pagination.lastPage > 1 && (
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-t border-gray-200 dark:border-gray-700 text-xs text-gray-600 dark:text-gray-300">
              <span>
                Page {pagination.currentPage} of {pagination.lastPage} (
                {pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.currentPage <= 1 || isLoading}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded-full border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={
                    pagination.currentPage >= pagination.lastPage || isLoading
                  }
                  onClick={() =>
                    setCurrentPage((p) => Math.min(pagination.lastPage, p + 1))
                  }
                  className="px-3 py-1 rounded-full border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* ---- NEW ADJUSTMENT MODAL ---- */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-[1px] z-[60] flex items-start justify-center pt-8 sm:pt-16 px-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl w-full max-w-lg overflow-hidden animate-fade-in">
            {/* Header */}
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                  New entry
                </p>
                <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight mt-0.5">
                  Base currency adjustment
                </h2>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <form onSubmit={handleSubmit}>
              <div className="px-5 py-5 space-y-4 max-h-[65vh] overflow-y-auto">
                {formError && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-300">
                    {formError}
                  </div>
                )}

                <Field label="Currency" required>
                  <SearchableSelect
                    value={formData.currencyCode}
                    onChange={handleCurrencyChange}
                    options={formOptions.currencies.map((currency) => ({
                      value: currency.code,
                      label: currency.label.replace(
                        new RegExp(`^${currency.code}\\s*[-–—:]?\\s*`),
                        "",
                      ),
                      exchangeRate: currency.exchange_rate,
                    }))}
                    placeholder={
                      optionsLoading
                        ? "Loading currencies…"
                        : "Select a foreign currency…"
                    }
                    loading={optionsLoading}
                    clearable={false}
                  />
                </Field>

                <Field label="Date of adjustment" required>
                  <DateInput
                    value={formData.date}
                    onChange={(val) => setField("date", val)}
                  />
                </Field>

                <Field label="Exchange rate" required>
                  <div className="flex">
                    <span className="inline-flex items-center px-3 text-xs font-medium text-gray-500 bg-gray-50 dark:bg-gray-700/50 border border-r-0 border-gray-200 dark:border-gray-700 rounded-l-lg whitespace-nowrap">
                      1 {currencyCode} =
                    </span>
                    <input
                      type="number"
                      step="0.000001"
                      min="0.000001"
                      className="flex-1 min-w-0 px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-400 transition tabular-nums"
                      value={formData.exchangeRate}
                      onChange={(e) => setField("exchangeRate", e.target.value)}
                    />
                    <span className="inline-flex items-center px-3 text-xs font-medium text-gray-500 bg-gray-50 dark:bg-gray-700/50 border border-l-0 border-gray-200 dark:border-gray-700 rounded-r-lg">
                      {baseCurrency}
                    </span>
                  </div>
                </Field>

                <Field label="Notes" required>
                  <textarea
                    rows={3}
                    maxLength={500}
                    className={inputCls}
                    placeholder="Max. 500 characters"
                    value={formData.notes}
                    onChange={(e) => setField("notes", e.target.value)}
                  />
                  <span className="text-[11px] text-gray-400 text-right">
                    {formData.notes.length}/500
                  </span>
                </Field>
              </div>

              {/* Footer */}
              <div className="px-5 py-3 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-200 dark:border-gray-700 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !formData.notes.trim() ||
                    !formData.currencyCode
                  }
                  className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? "Saving…" : "Continue"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete adjustment"
        message="Are you sure you want to delete this currency adjustment? This action cannot be undone."
        confirmText={isDeleting ? "Deleting…" : "Delete"}
        variant="danger"
        isLoading={isDeleting}
      />

      <style>{`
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

const MiniStat = ({ label, value, icon, color, isMoney }) => {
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
        <div
          className={`w-8 h-8 md:w-10 md:h-10 ${bg} rounded-xl flex items-center justify-center`}
        >
          <i className={`${icon} ${fg} text-sm md:text-lg`}></i>
        </div>
      </div>
      <div
        className={`text-xl md:text-2xl font-bold ${fg} tabular-nums ${isMoney ? "truncate" : ""}`}
      >
        {value}
      </div>
      <div className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 font-medium">
        {label}
      </div>
    </div>
  );
};

export default CurrencyAdjustmentsPage;
