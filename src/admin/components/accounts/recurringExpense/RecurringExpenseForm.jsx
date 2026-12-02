// src/admin/pages/accounts/RecurringExpenseForm.jsx
import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  addRecurringProfile,
  updateRecurringProfile,
  fetchRecurringProfileById,
  fetchRecurringFormOptions,
  clearError,
} from "../../../store/slices/accounts/recurringExpensesSlice";
import { X, Search, Settings, Info, Loader2 } from "lucide-react";
import { inputCls } from "../ui";
import SearchableSelect from "../../../../components/common/SearchableSelect";
import DateInput from "../../../components/common/DateInput";

/* ---------- primitives ---------- */

const Field = ({ label, required, hint, children, className = "" }) => (
  <div className={`flex flex-col gap-1.5 ${className}`}>
    <label className="flex items-center gap-1 text-xs font-medium text-gray-600 dark:text-gray-300">
      {label}
      {required && <span className="text-red-500">*</span>}
    </label>
    {children}
    {hint}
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
        {description && (
          <p className="text-xs text-gray-500 mt-0.5">{description}</p>
        )}
      </div>
    )}
    <div className="px-5 sm:px-6 py-5">{children}</div>
  </section>
);

const CurrencyInput = ({ value, onChange, currency = "INR", readOnly }) => (
  <div className="flex">
    <span className="inline-flex items-center px-3 text-xs font-medium text-gray-500 bg-gray-50 dark:bg-gray-700/50 border border-r-0 border-gray-200 dark:border-gray-700 rounded-l-lg">
      {currency}
    </span>
    <input
      type="number"
      step="0.01"
      value={value}
      onChange={onChange}
      readOnly={readOnly}
      placeholder="0.00"
      className="flex-1 min-w-0 px-3 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-r-lg text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition tabular-nums"
    />
  </div>
);

/* Convert plain string arrays → [{value,label}] for SearchableSelect */
const toOptions = (arr = []) =>
  (arr || []).map((v) =>
    typeof v === "string" ? { value: v, label: v } : v
  );

/* ---------- page ---------- */

const RecurringExpenseForm = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const isEdit = Boolean(id);

  // ---- Redux state ----
  const formOptions = useSelector((s) => s.recurringExpenses.formOptions);
  const selectedProfile = useSelector(
    (s) => s.recurringExpenses.selectedProfile
  );
  const detailLoading = useSelector(
    (s) => s.recurringExpenses.detailLoading
  );
  const submitting = useSelector((s) => s.recurringExpenses.submitting);
  const error = useSelector((s) => s.recurringExpenses.error);

  const {
    expenseAccounts,
    paidThroughAccounts,
    vendors,
    customers,
    repeatEvery,
    statuses,
    currencies,
    defaultCurrency,
    loaded: optionsLoaded,
  } = formOptions;

  const currency = defaultCurrency || "INR";

  // ---- Form state ----
  const [formData, setFormData] = useState({
    profileName: "",
    repeatEvery: "Month",
    startDate: new Date().toISOString().split("T")[0],
    endDate: "",
    neverExpires: true,
    expenseAccount: "",
    amount: "",
    paidThrough: "",
    vendor: "",
    vendorId: null,
    customerName: "",
    customerId: null,
    status: "Active",
    currency,
    notes: "",
  });
  const [localError, setLocalError] = useState(null);

  const setField = (key, value) =>
    setFormData((prev) => ({ ...prev, [key]: value }));

  // ---- Load options + detail ----
  useEffect(() => {
    if (!optionsLoaded) dispatch(fetchRecurringFormOptions());
  }, [dispatch, optionsLoaded]);

  useEffect(() => {
    if (isEdit) dispatch(fetchRecurringProfileById(id));
  }, [dispatch, id, isEdit]);

  // ---- Hydrate form in edit mode ----
  useEffect(() => {
    if (!isEdit || !selectedProfile) return;
    const p = selectedProfile;
    setFormData({
      profileName: p.profileName || "",
      repeatEvery: p.repeatEvery || "Month",
      startDate: p.startDate || new Date().toISOString().split("T")[0],
      endDate: p.endDate || "",
      neverExpires: p.neverExpires ?? true,
      expenseAccount: p.expenseAccount || "",
      amount: p.amount ? String(p.amount) : "",
      paidThrough: p.paidThrough || "",
      vendor: p.vendor || "",
      vendorId: p.vendorId || null,
      customerName: p.customerName || "",
      customerId: p.customerId || null,
      status: p.status || "Active",
      currency: p.currency || currency,
      notes: p.notes || "",
    });
  }, [isEdit, selectedProfile, currency]);

  // ---- Apply default currency when options arrive ----
  useEffect(() => {
    if (!isEdit && defaultCurrency) {
      setFormData((prev) => ({ ...prev, currency: defaultCurrency }));
    }
  }, [defaultCurrency, isEdit]);

  // ---- Auto-clear slice errors ----
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => dispatch(clearError()), 5000);
    return () => clearTimeout(t);
  }, [error, dispatch]);

  // ---- Vendor / customer select handlers (id ↔ label) ----
  const handleVendorSelect = (val) => {
    const match = vendors.find((v) => v.value === val);
    setFormData((prev) => ({
      ...prev,
      vendorId: val ?? null,
      vendor: match?.label || "",
    }));
  };
  const handleCustomerSelect = (val) => {
    const match = customers.find((c) => c.value === val);
    setFormData((prev) => ({
      ...prev,
      customerId: val ?? null,
      customerName: match?.label || "",
    }));
  };

  // ---- Option lists (memoized) ----
  const expenseAccountOptions = useMemo(
    () => toOptions(expenseAccounts),
    [expenseAccounts]
  );
  const paidThroughOptions = useMemo(
    () => toOptions(paidThroughAccounts),
    [paidThroughAccounts]
  );
  const repeatOptions = useMemo(
    () => toOptions(repeatEvery),
    [repeatEvery]
  );
  const statusOptions = useMemo(() => toOptions(statuses), [statuses]);
  const currencyOptions = useMemo(() => toOptions(currencies), [currencies]);

  // ---- Submit ----
  const handleSubmit = async (e) => {
    e?.preventDefault();
    setLocalError(null);

    if (!formData.profileName.trim()) {
      setLocalError("Profile name is required.");
      return;
    }
    if (!formData.expenseAccount) {
      setLocalError("Expense account is required.");
      return;
    }
    if (!formData.amount) {
      setLocalError("Amount is required.");
      return;
    }

    const payload = {
      ...formData,
      amount: Number(formData.amount) || 0,
      neverExpires: Boolean(formData.neverExpires),
      endDate: formData.neverExpires ? "" : formData.endDate,
      isBillable: Boolean(formData.customerName || formData.customerId),
    };

    try {
      if (isEdit) {
        await dispatch(updateRecurringProfile({ id, ...payload })).unwrap();
      } else {
        await dispatch(addRecurringProfile(payload)).unwrap();
      }
      navigate("/admin/accounts/purchases/recurring-expenses");
    } catch {
      /* slice stores error */
    }
  };

  const title = isEdit ? "Edit recurring expense" : "New recurring expense";

  return (
    <div className="w-full overflow-x-hidden pb-24">
      {/* Error banner */}
      {(localError || error) && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <span className="flex-1">{String(localError || error)}</span>
          <button
            onClick={() => {
              setLocalError(null);
              dispatch(clearError());
            }}
            aria-label="Dismiss"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-start mb-4 md:mb-6 gap-3">
        <div className="min-w-0">
          <p className="text-[11px] text-gray-500 uppercase tracking-wider mb-1">
            Purchases · Recurring expenses
          </p>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            {title}
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {isEdit
              ? "Update schedule, amount, and details"
              : "Set a schedule to auto-generate expenses"}
          </p>
        </div>

        <button
          onClick={() =>
            navigate("/admin/accounts/purchases/recurring-expenses")
          }
          className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>

      {detailLoading && isEdit && !selectedProfile ? (
        <Card className="py-16 px-6 flex items-center justify-center">
          <Loader2 size={26} className="animate-spin text-green-500" />
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* ---- Schedule ---- */}
          <Card title="Schedule" description="When this recurring expense runs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
              <Field label="Profile name" required>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.profileName}
                  onChange={(e) => setField("profileName", e.target.value)}
                  placeholder="e.g. Monthly office rent"
                />
              </Field>

              <Field label="Repeat every" required>
                <SearchableSelect
                  options={repeatOptions}
                  value={formData.repeatEvery}
                  onChange={(val) => setField("repeatEvery", val)}
                  placeholder="Select frequency"
                  searchPlaceholder="Search frequency…"
                />
              </Field>

              <Field
                label="Start date"
                required
                hint={
                  formData.startDate && (
                    <p className="mt-1 text-[11.5px] text-gray-500 flex items-center gap-1">
                      <Info size={11} /> The first expense will be created on{" "}
                      {formData.startDate}
                    </p>
                  )
                }
              >
                <DateInput
                  value={formData.startDate}
                  onChange={(val) => setField("startDate", val)}
                  placeholder="dd/mm/yyyy"
                  className="!py-2 !text-sm"
                />
              </Field>

              <Field label="Ends on">
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <DateInput
                      value={formData.endDate}
                      onChange={(val) => setField("endDate", val)}
                      placeholder="dd/mm/yyyy"
                      className="!py-2 !text-sm"
                      disabled={formData.neverExpires}
                      minDate={
                        formData.startDate
                          ? new Date(formData.startDate)
                          : undefined
                      }
                    />
                  </div>
                  <label className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300 cursor-pointer whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={formData.neverExpires}
                      onChange={(e) =>
                        setField("neverExpires", e.target.checked)
                      }
                      className="rounded border-gray-300 dark:border-gray-600 text-green-500 focus:ring-green-400"
                    />
                    Never
                  </label>
                </div>
              </Field>

              <Field label="Status">
                <SearchableSelect
                  options={statusOptions}
                  value={formData.status}
                  onChange={(val) => setField("status", val)}
                  placeholder="Select status"
                  searchPlaceholder="Search status…"
                />
              </Field>

              <Field label="Currency">
                <SearchableSelect
                  options={currencyOptions}
                  value={formData.currency}
                  onChange={(val) => setField("currency", val)}
                  placeholder="Select currency"
                  searchPlaceholder="Search currency…"
                />
              </Field>
            </div>
          </Card>

          {/* ---- Expense ---- */}
          <Card title="Expense" description="What is being paid and from where">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
              <Field label="Expense account" required>
                <SearchableSelect
                  options={expenseAccountOptions}
                  value={formData.expenseAccount}
                  onChange={(val) => setField("expenseAccount", val)}
                  placeholder="Select an account"
                  searchPlaceholder="Search accounts…"
                />
              </Field>

              <Field label="Amount" required>
                <CurrencyInput
                  value={formData.amount}
                  onChange={(e) => setField("amount", e.target.value)}
                  currency={formData.currency}
                />
              </Field>

              <Field label="Paid through" required>
                <SearchableSelect
                  options={paidThroughOptions}
                  value={formData.paidThrough}
                  onChange={(val) => setField("paidThrough", val)}
                  placeholder="Select an account"
                  searchPlaceholder="Search accounts…"
                />
              </Field>

              <Field label="Vendor">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <SearchableSelect
                      options={vendors || []}
                      value={formData.vendorId}
                      onChange={handleVendorSelect}
                      placeholder="Select vendor"
                      searchPlaceholder="Search vendors…"
                    />
                  </div>
                  <button
                    type="button"
                    className="px-3 py-2 text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                  >
                    <Search size={14} />
                  </button>
                </div>
              </Field>
            </div>
          </Card>

          {/* ---- Additional ---- */}
          <Card
            title="Additional information"
            description="Optional context for this profile"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
              <Field label="Customer (for billable expenses)">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <SearchableSelect
                      options={customers || []}
                      value={formData.customerId}
                      onChange={handleCustomerSelect}
                      placeholder="Select customer"
                      searchPlaceholder="Search customers…"
                    />
                  </div>
                  <button
                    type="button"
                    className="px-3 py-2 text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                  >
                    <Search size={14} />
                  </button>
                </div>
              </Field>

              <Field label="Notes" className="md:col-span-2">
                <textarea
                  rows={4}
                  className={inputCls}
                  placeholder="Max. 500 characters"
                  maxLength={500}
                  value={formData.notes}
                  onChange={(e) => setField("notes", e.target.value)}
                />
              </Field>
            </div>
          </Card>

          {/* ---- Footer ---- */}
          <div className="sticky bottom-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-gradient-to-t from-gray-50 dark:from-gray-900 via-gray-50/95 dark:via-gray-900/95 to-transparent">
            <div className="flex items-center justify-end gap-2 pt-2 flex-wrap">
              <button
                type="button"
                onClick={() =>
                  navigate("/admin/accounts/purchases/recurring-expenses")
                }
                disabled={submitting}
                className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-60"
              >
                {submitting && (
                  <Loader2 size={13} className="animate-spin" />
                )}
                {isEdit ? "Save changes" : "Create profile"}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};

export default RecurringExpenseForm;