// src/admin/pages/accounts/ExpenseForm.jsx
import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  addExpense,
  addBulkExpenses,
  updateExpense,
  fetchExpenseById,
  fetchExpenseFormOptions,
  uploadExpenseReceipts,
  deleteExpenseReceipt,
  clearError,
} from "../../../store/slices/accounts/expensesSlice";
import {
  X, Search, UploadCloud, ChevronDown, ListTree, Plus, Trash2,
  MoreHorizontal, Tag, Loader2, Paperclip,
} from "lucide-react";
import { inputCls } from "../ui";
import SearchableSelect from "../../../../components/common/SearchableSelect";

/* ---------- helpers ---------- */

const todayISO = () => new Date().toISOString().split("T")[0];

const createEmptyRow = () => ({
  id: Date.now().toString() + Math.random().toString(36).slice(2, 7),
  date: todayISO(),
  expenseAccount: "",
  amount: "",
  paidThrough: "",
  vendor: "",
  customerName: "",
  project: "",
  billable: false,
});

const toNumber = (v) => Number(v) || 0;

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

const Card = ({ title, description, action, children, className = "" }) => (
  <section
    className={`bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-soft ${className}`}
  >
    {(title || description || action) && (
      <div className="px-5 sm:px-6 pt-5 pb-1 flex items-start justify-between gap-3">
        <div>
          {title && (
            <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
              {title}
            </h2>
          )}
          {description && (
            <p className="text-xs text-gray-500 mt-0.5">{description}</p>
          )}
        </div>
        {action}
      </div>
    )}
    <div className="px-5 sm:px-6 py-5">{children}</div>
  </section>
);

const CurrencyInput = ({ value, onChange, readOnly, currency = "INR" }) => (
  <div className="flex">
    <span className="inline-flex items-center px-3 text-xs font-medium text-gray-500 bg-gray-50 dark:bg-gray-700/50 border border-r-0 border-gray-200 dark:border-gray-700 rounded-l-lg">
      {currency}
    </span>
    <input
      type="number"
      value={value}
      onChange={onChange}
      readOnly={readOnly}
      step="0.01"
      className="flex-1 min-w-0 px-3 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-r-lg text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition tabular-nums"
    />
  </div>
);

const ReceiptDropzone = ({
  existing = [],
  uploading = false,
  onUpload,
  onDelete,
  disabled,
}) => {
  const inputRef = useRef(null);
  return (
    <div className="border border-dashed border-gray-300 dark:border-gray-600 rounded-xl p-4 flex flex-col items-center justify-center text-center bg-white dark:bg-gray-800">
      <div className="w-10 h-10 rounded-xl bg-green-500 flex items-center justify-center mb-3">
        {uploading ? (
          <Loader2 size={18} className="text-white animate-spin" />
        ) : (
          <UploadCloud size={18} className="text-white" />
        )}
      </div>
      <p className="text-xs md:text-[12.5px] font-medium text-gray-800 dark:text-gray-200 mb-0.5">
        Drag or drop receipts
      </p>
      <p className="text-[11px] text-gray-500 mb-3">Max file size 10 MB</p>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled || uploading}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-medium text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
      >
        <UploadCloud size={12} /> Upload files <ChevronDown size={11} />
      </button>
      <input
        ref={inputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          onUpload?.(e.target.files);
          e.target.value = "";
        }}
      />

      {existing.length > 0 && (
        <ul className="mt-3 w-full space-y-1 text-left">
          {existing.map((a) => (
            <li
              key={a.id || a.url}
              className="flex items-center justify-between gap-2 text-[11px] text-gray-600 dark:text-gray-300"
            >
              <a
                href={a.url || a.path}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 truncate hover:underline"
              >
                <Paperclip size={11} /> {a.name || a.filename || "Attachment"}
              </a>
              <button
                type="button"
                onClick={() => onDelete?.(a.id)}
                className="text-red-500 hover:text-red-700"
                aria-label="Delete attachment"
              >
                <Trash2 size={11} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

/* ---------- page ---------- */

const ExpenseForm = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const isEdit = Boolean(id);

  // ---- Redux state ----
  const formOptions = useSelector((s) => s.expenses.formOptions);
  const selectedExpense = useSelector((s) => s.expenses.selectedExpense);
  const detailLoading = useSelector((s) => s.expenses.detailLoading);
  const submitting = useSelector((s) => s.expenses.submitting);
  const uploading = useSelector((s) => s.expenses.uploading);
  const error = useSelector((s) => s.expenses.error);

  const {
    expenseAccounts,
    paidThroughAccounts,
    vendors,
    customers,
    employees,
    currencies,
    mileageMethods,
    defaultCurrency,
    defaultRatePerKm,
    loaded: optionsLoaded,
  } = formOptions;

  const currency = formOptions.defaultCurrency || "INR";

  // ---- UI state ----
  const [activeTab, setActiveTab] = useState("Record expense");
  const [pendingFiles, setPendingFiles] = useState([]);
  const [localError, setLocalError] = useState(null);

  const [formData, setFormData] = useState({
    date: todayISO(),
    expenseAccount: "",
    amount: "",
    paidThrough: "",
    vendor: "",
    vendorId: null,
    invoiceNumber: "",
    notes: "",
    customerName: "",
    customerId: null,
    isBillable: false,
    currency,
    status: "Paid",
    expenseType: "standard",
  });

  const [mileageData, setMileageData] = useState({
    date: todayISO(),
    employee: "",
    calculateMileageUsing: "distance",
    distance: "",
    ratePerKm: defaultRatePerKm,
    amount: "0.00",
    paidThrough: "",
    vendor: "",
    vendorId: null,
    invoiceNumber: "",
    notes: "",
    customerName: "",
    customerId: null,
  });

  const [bulkRows, setBulkRows] = useState([
    createEmptyRow(),
    createEmptyRow(),
    createEmptyRow(),
  ]);

  // ---- Initial load ----
  useEffect(() => {
    if (!optionsLoaded) dispatch(fetchExpenseFormOptions());
  }, [dispatch, optionsLoaded]);

  useEffect(() => {
    if (isEdit) dispatch(fetchExpenseById(id));
  }, [dispatch, id, isEdit]);

  // Hydrate form once both detail + options are ready
  useEffect(() => {
    if (!isEdit || !selectedExpense) return;
    const e = selectedExpense;
    if (e.expenseType === "mileage") {
      setActiveTab("Record mileage");
      setMileageData({
        date: e.date || todayISO(),
        employee: e.employee || "",
        calculateMileageUsing: e.calculateMileageUsing || "distance",
        distance: e.distance ? String(e.distance) : "",
        ratePerKm: e.ratePerKm || defaultRatePerKm,
        amount: e.amount ? String(e.amount) : "0.00",
        paidThrough: e.paidThrough || "",
        vendor: e.vendor || "",
        vendorId: e.vendorId || null,
        invoiceNumber: e.invoiceNumber || "",
        notes: e.notes || "",
        customerName: e.customerName || "",
        customerId: e.customerId || null,
      });
    } else {
      setFormData({
        date: e.date || todayISO(),
        expenseAccount: e.expenseAccount || "",
        amount: e.amount ? String(e.amount) : "",
        paidThrough: e.paidThrough || "",
        vendor: e.vendor || "",
        vendorId: e.vendorId || null,
        invoiceNumber: e.invoiceNumber || "",
        notes: e.notes || "",
        customerName: e.customerName || "",
        customerId: e.customerId || null,
        isBillable: Boolean(e.isBillable),
        currency: e.currency || currency,
        status: e.status || "Paid",
        expenseType: e.expenseType || "standard",
      });
    }
  }, [isEdit, selectedExpense, defaultRatePerKm, currency]);

  // Update default mileage rate when options load
  useEffect(() => {
    if (defaultRatePerKm) {
      setMileageData((prev) => ({ ...prev, ratePerKm: defaultRatePerKm }));
    }
  }, [defaultRatePerKm]);

  // Auto-calc mileage amount
  useEffect(() => {
    if (
      mileageData.calculateMileageUsing === "distance" &&
      mileageData.distance
    ) {
      const amt = toNumber(mileageData.distance) * toNumber(mileageData.ratePerKm);
      setMileageData((prev) => ({ ...prev, amount: amt.toFixed(2) }));
    }
  }, [
    mileageData.distance,
    mileageData.ratePerKm,
    mileageData.calculateMileageUsing,
  ]);

  // Clear errors after 5s
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => dispatch(clearError()), 5000);
    return () => clearTimeout(t);
  }, [error, dispatch]);

  // ---- Setters ----
  const setField = (key, value) =>
    setFormData((prev) => ({ ...prev, [key]: value }));
  const setMileageField = (key, value) =>
    setMileageData((prev) => ({ ...prev, [key]: value }));

  const handleBulkRowChange = (rowId, field, value) =>
    setBulkRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, [field]: value } : r))
    );
  const addBulkRow = () => setBulkRows([...bulkRows, createEmptyRow()]);
  const removeBulkRow = (rowId) =>
    setBulkRows(bulkRows.filter((r) => r.id !== rowId));

  // Lookup helpers (options are {value,label} arrays)
  const findVendorLabel = (id) => vendors.find((v) => v.value === id)?.label || "";
  const findCustomerLabel = (id) =>
    customers.find((c) => c.value === id)?.label || "";

  const handleVendorSelect = (setter, value) => {
    // SearchableSelect returns the selected `value` — map back to label + id
    const match = vendors.find((v) => v.value === value);
    setter("vendorId", value ?? null);
    setter("vendor", match?.label || "");
  };
  const handleCustomerSelect = (setter, value) => {
    const match = customers.find((c) => c.value === value);
    setter("customerId", value ?? null);
    setter("customerName", match?.label || "");
  };

  // ---- Receipt handlers ----
  const handleUpload = async (files) => {
    const arr = Array.from(files || []);
    if (!arr.length) return;
    if (!isEdit) {
      setPendingFiles((prev) => [...prev, ...arr]);
      return;
    }
    try {
      await dispatch(uploadExpenseReceipts({ id, files: arr })).unwrap();
    } catch {
      /* stored in slice */
    }
  };
  const handleDeleteReceipt = async (attachmentId) => {
    if (!isEdit) return;
    try {
      await dispatch(deleteExpenseReceipt({ expenseId: id, attachmentId })).unwrap();
    } catch {
      /* stored in slice */
    }
  };

  // ---- Submit ----
  const handleSubmit = async (e, { saveAndNew = false } = {}) => {
    e?.preventDefault();
    setLocalError(null);

    try {
      if (activeTab === "Record expense") {
        if (!formData.expenseAccount || !formData.amount) {
          setLocalError("Expense account and amount are required.");
          return;
        }
        const payload = {
          ...formData,
          amount: toNumber(formData.amount),
          isBillable: Boolean(formData.customerName || formData.isBillable),
          expenseType: "standard",
          status: formData.status || "Paid",
          attachments: pendingFiles,
        };
        if (isEdit) await dispatch(updateExpense({ id, ...payload })).unwrap();
        else await dispatch(addExpense(payload)).unwrap();
      } else if (activeTab === "Record mileage") {
        if (!mileageData.paidThrough || !mileageData.amount) {
          setLocalError("Paid through and amount are required.");
          return;
        }
        const payload = {
          ...mileageData,
          expenseAccount: "Automobile Expense",
          amount: toNumber(mileageData.amount),
          expenseType: "mileage",
          isBillable: Boolean(mileageData.customerName),
          status: "Paid",
          attachments: pendingFiles,
        };
        if (isEdit) await dispatch(updateExpense({ id, ...payload })).unwrap();
        else await dispatch(addExpense(payload)).unwrap();
      } else {
        const valid = bulkRows.filter((r) => r.expenseAccount && r.amount);
        if (!valid.length) {
          setLocalError("Add at least one valid row (account + amount).");
          return;
        }
        await dispatch(
          addBulkExpenses(
            valid.map((r) => ({
              ...r,
              amount: toNumber(r.amount),
              isBillable: Boolean(r.customerName || r.billable),
              status: "Paid",
            }))
          )
        ).unwrap();
      }

      if (saveAndNew && !isEdit) {
        // reset the active tab
        if (activeTab === "Record expense") {
          setFormData({
            date: todayISO(),
            expenseAccount: "",
            amount: "",
            paidThrough: "",
            vendor: "",
            vendorId: null,
            invoiceNumber: "",
            notes: "",
            customerName: "",
            customerId: null,
            isBillable: false,
            currency,
            status: "Paid",
            expenseType: "standard",
          });
          setPendingFiles([]);
        } else if (activeTab === "Record mileage") {
          setMileageData({
            date: todayISO(),
            employee: "",
            calculateMileageUsing: "distance",
            distance: "",
            ratePerKm: defaultRatePerKm,
            amount: "0.00",
            paidThrough: "",
            vendor: "",
            vendorId: null,
            invoiceNumber: "",
            notes: "",
            customerName: "",
            customerId: null,
          });
          setPendingFiles([]);
        } else {
          setBulkRows([createEmptyRow(), createEmptyRow(), createEmptyRow()]);
        }
        return;
      }

      navigate("/admin/accounts/purchases/expenses");
    } catch {
      /* slice already stores error */
    }
  };

  // ---- Option lists (memoized) ----
  const expenseAccountOptions = useMemo(
    () => expenseAccounts || [],
    [expenseAccounts]
  );
  const paidThroughOptions = useMemo(
    () => paidThroughAccounts || [],
    [paidThroughAccounts]
  );
  const vendorOptions = useMemo(
    () => (vendors || []).map((v) => ({ value: v.value, label: v.label })),
    [vendors]
  );
  const customerOptions = useMemo(
    () => (customers || []).map((c) => ({ value: c.value, label: c.label })),
    [customers]
  );

  const attachments = isEdit ? selectedExpense?.attachments || [] : [];

  return (
    <div className="w-full overflow-x-hidden pb-24">
      {/* Error banner */}
      {(error || localError) && (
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
            Purchases · Expenses
          </p>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            {isEdit ? "Edit expense" : "Record expense"}
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {isEdit
              ? "Update expense details"
              : "Log a single expense, mileage, or several at once"}
          </p>
        </div>

        <button
          onClick={() => navigate("/admin/accounts/purchases/expenses")}
          className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>

      {/* ---- Tabs (hidden in edit mode when type is fixed) ---- */}
      {!isEdit && (
        <Card className="mb-4 !py-0">
          <div className="px-5 sm:px-6">
            <div className="flex gap-1 -mb-px overflow-x-auto">
              {["Record expense", "Record mileage", "Bulk add expenses"].map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`whitespace-nowrap px-3 py-2.5 text-xs md:text-[12.5px] font-medium transition-colors border-b-2 -mb-px ${
                      activeTab === tab
                        ? "border-green-500 text-green-600 dark:text-green-400"
                        : "border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-300"
                    }`}
                  >
                    {tab}
                  </button>
                )
              )}
            </div>
          </div>
        </Card>
      )}

      {detailLoading && isEdit && !selectedExpense ? (
        <Card className="py-16 px-6 flex items-center justify-center">
          <Loader2 size={26} className="animate-spin text-green-500" />
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* ==== Record expense ==== */}
          {activeTab === "Record expense" && (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4">
              <Card
                title="Expense details"
                description="What was spent, on what, and how it was paid"
              >
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
                    <Field label="Date" required>
                      <input
                        type="date"
                        className={inputCls}
                        value={formData.date}
                        onChange={(e) => setField("date", e.target.value)}
                      />
                    </Field>
                    <Field label="Amount" required>
                      <CurrencyInput
                        value={formData.amount}
                        onChange={(e) => setField("amount", e.target.value)}
                        currency={formData.currency}
                      />
                    </Field>

                    <Field label="Expense account" required>
                      <SearchableSelect
                        value={formData.expenseAccount}
                        onChange={(v) => setField("expenseAccount", v)}
                        options={expenseAccountOptions}
                        placeholder="Select an account"
                      />
                    </Field>

                    <Field label="Paid through" required>
                      <SearchableSelect
                        value={formData.paidThrough}
                        onChange={(v) => setField("paidThrough", v)}
                        options={paidThroughOptions}
                        placeholder="Select an account"
                      />
                    </Field>

                    <Field label="Vendor">
                      <div className="flex gap-2">
                        <div className="flex-1">
                          <SearchableSelect
                            value={formData.vendorId}
                            onChange={(v) => handleVendorSelect(setField, v)}
                            options={vendorOptions}
                            placeholder="Select vendor"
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

                    <Field label="Invoice #">
                      <input
                        type="text"
                        className={inputCls}
                        value={formData.invoiceNumber}
                        onChange={(e) =>
                          setField("invoiceNumber", e.target.value)
                        }
                      />
                    </Field>
                  </div>

                  <Field label="Notes">
                    <textarea
                      rows={3}
                      className={inputCls}
                      placeholder="Max. 500 characters"
                      maxLength={500}
                      value={formData.notes}
                      onChange={(e) => setField("notes", e.target.value)}
                    />
                  </Field>

                  <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                    <Field label="Customer (for billable expenses)">
                      <div className="flex gap-2">
                        <div className="flex-1">
                          <SearchableSelect
                            value={formData.customerId}
                            onChange={(v) => handleCustomerSelect(setField, v)}
                            options={customerOptions}
                            placeholder="Select or add a customer"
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
                </div>
              </Card>

              <div className="space-y-4">
                <Card title="Receipt">
                  <ReceiptDropzone
                    existing={attachments}
                    uploading={uploading}
                    onUpload={handleUpload}
                    onDelete={handleDeleteReceipt}
                    disabled={submitting}
                  />
                  {!isEdit && pendingFiles.length > 0 && (
                    <ul className="mt-3 space-y-1 text-[11px] text-gray-600 dark:text-gray-300">
                      {pendingFiles.map((f, i) => (
                        <li key={i} className="flex items-center gap-1 truncate">
                          <Paperclip size={11} /> {f.name}
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            </div>
          )}

          {/* ==== Record mileage ==== */}
          {activeTab === "Record mileage" && (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4">
              <Card
                title="Mileage details"
                description="Track mileage with automatic rate calculation"
              >
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
                    <Field label="Date" required>
                      <input
                        type="date"
                        className={inputCls}
                        value={mileageData.date}
                        onChange={(e) =>
                          setMileageField("date", e.target.value)
                        }
                      />
                    </Field>
                    <Field label="Employee">
                      <select
                        className={inputCls}
                        value={mileageData.employee}
                        onChange={(e) =>
                          setMileageField("employee", e.target.value)
                        }
                      >
                        <option value="">Select employee</option>
                        {(employees || []).map((emp) => (
                          <option key={emp.value} value={emp.value}>
                            {emp.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <Field label="Calculate mileage using" required>
                    <div className="flex items-center gap-5 h-9">
                      {(mileageMethods || ["distance", "odometer"]).map((m) => (
                        <label
                          key={m}
                          className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer capitalize"
                        >
                          <input
                            type="radio"
                            checked={mileageData.calculateMileageUsing === m}
                            onChange={() =>
                              setMileageField("calculateMileageUsing", m)
                            }
                            className="text-green-500 focus:ring-green-400 border-gray-300"
                          />
                          {m === "distance"
                            ? "Distance travelled"
                            : "Odometer reading"}
                        </label>
                      ))}
                    </div>
                  </Field>

                  {mileageData.calculateMileageUsing === "distance" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
                      <Field label="Distance" required>
                        <div className="flex">
                          <input
                            type="number"
                            className="flex-1 min-w-0 px-3 py-2 text-sm bg-white dark:bg-gray-800 border border-r-0 border-gray-200 dark:border-gray-700 rounded-l-lg text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 tabular-nums"
                            value={mileageData.distance}
                            onChange={(e) =>
                              setMileageField("distance", e.target.value)
                            }
                          />
                          <span className="inline-flex items-center px-3 text-xs font-medium text-gray-500 bg-gray-50 dark:bg-gray-700/50 border border-l-0 border-gray-200 dark:border-gray-700 rounded-r-lg">
                            km
                          </span>
                        </div>
                      </Field>
                      <Field label="Rate">
                        <div className="flex items-center h-9 text-xs md:text-[12.5px] text-gray-600 dark:text-gray-300">
                          ₹ {mileageData.ratePerKm} / km
                          <input
                            type="number"
                            step="0.01"
                            className="ml-2 w-20 px-2 py-1 text-[12px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500/30 tabular-nums"
                            value={mileageData.ratePerKm}
                            onChange={(e) =>
                              setMileageField("ratePerKm", e.target.value)
                            }
                          />
                        </div>
                      </Field>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
                    <Field label="Amount" required>
                      <CurrencyInput
                        value={mileageData.amount}
                        onChange={(e) =>
                          setMileageField("amount", e.target.value)
                        }
                        readOnly={
                          mileageData.calculateMileageUsing === "distance"
                        }
                        currency={currency}
                      />
                    </Field>
                    <Field label="Paid through" required>
                      <SearchableSelect
                        value={mileageData.paidThrough}
                        onChange={(v) => setMileageField("paidThrough", v)}
                        options={paidThroughOptions}
                        placeholder="Select an account"
                      />
                    </Field>
                    <Field label="Vendor">
                      <div className="flex gap-2">
                        <div className="flex-1">
                          <SearchableSelect
                            value={mileageData.vendorId}
                            onChange={(v) =>
                              handleVendorSelect(setMileageField, v)
                            }
                            options={vendorOptions}
                            placeholder="Select vendor"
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
                    <Field label="Invoice #">
                      <input
                        type="text"
                        className={inputCls}
                        value={mileageData.invoiceNumber}
                        onChange={(e) =>
                          setMileageField("invoiceNumber", e.target.value)
                        }
                      />
                    </Field>
                  </div>

                  <Field label="Notes">
                    <textarea
                      rows={3}
                      className={inputCls}
                      placeholder="Max. 500 characters"
                      maxLength={500}
                      value={mileageData.notes}
                      onChange={(e) =>
                        setMileageField("notes", e.target.value)
                      }
                    />
                  </Field>

                  <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                    <Field label="Customer (for billable expenses)">
                      <div className="flex gap-2">
                        <div className="flex-1">
                          <SearchableSelect
                            value={mileageData.customerId}
                            onChange={(v) =>
                              handleCustomerSelect(setMileageField, v)
                            }
                            options={customerOptions}
                            placeholder="Select or add a customer"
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
                </div>
              </Card>

              <Card title="Receipt">
                <ReceiptDropzone
                  existing={attachments}
                  uploading={uploading}
                  onUpload={handleUpload}
                  onDelete={handleDeleteReceipt}
                  disabled={submitting}
                />
                {!isEdit && pendingFiles.length > 0 && (
                  <ul className="mt-3 space-y-1 text-[11px] text-gray-600 dark:text-gray-300">
                    {pendingFiles.map((f, i) => (
                      <li key={i} className="flex items-center gap-1 truncate">
                        <Paperclip size={11} /> {f.name}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          )}

          {/* ==== Bulk add expenses ==== */}
          {activeTab === "Bulk add expenses" && !isEdit && (
            <Card
              title="Bulk expenses"
              description="Add multiple expenses at once"
              className="!py-0"
            >
              <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
                <table className="w-full min-w-[1100px] border-collapse text-xs md:text-[12.5px]">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
                      <th className="py-2.5 w-8" />
                      <th className="text-left text-[10px] md:text-xs font-semibold text-red-500 py-2.5 px-2">
                        Date *
                      </th>
                      <th className="text-left text-[10px] md:text-xs font-semibold text-red-500 py-2.5 px-2">
                        Account *
                      </th>
                      <th className="text-left text-[10px] md:text-xs font-semibold text-red-500 py-2.5 px-2">
                        Amount *
                      </th>
                      <th className="text-left text-[10px] md:text-xs font-semibold text-red-500 py-2.5 px-2">
                        Paid through *
                      </th>
                      <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-2">
                        Vendor
                      </th>
                      <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-2">
                        Customer
                      </th>
                      <th className="text-center text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-2">
                        Billable
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {bulkRows.map((row) => (
                      <tr
                        key={row.id}
                        className="align-top group border-b border-gray-200 dark:border-gray-700"
                      >
                        <td className="py-2 text-center">
                          <button
                            type="button"
                            onClick={() => removeBulkRow(row.id)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                            title="Remove row"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                        <td className="py-2 px-2">
                          <input
                            type="date"
                            className="w-full px-2 py-1.5 text-[12px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500/30"
                            value={row.date}
                            onChange={(e) =>
                              handleBulkRowChange(row.id, "date", e.target.value)
                            }
                          />
                        </td>
                        <td className="py-2 px-2">
                          <select
                            className="w-full px-2 py-1.5 text-[12px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500/30"
                            value={row.expenseAccount}
                            onChange={(e) =>
                              handleBulkRowChange(
                                row.id,
                                "expenseAccount",
                                e.target.value
                              )
                            }
                          >
                            <option value="">Select</option>
                            {expenseAccountOptions.map((a) => (
                              <option key={a.value} value={a.value}>
                                {a.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex">
                            <span className="inline-flex items-center px-2 text-[11px] font-medium text-gray-500 bg-gray-50 dark:bg-gray-700/50 border border-r-0 border-gray-200 dark:border-gray-700 rounded-l-md">
                              {currency}
                            </span>
                            <input
                              type="number"
                              className="flex-1 min-w-0 px-2 py-1.5 text-[12px] text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-r-md focus:outline-none focus:ring-2 focus:ring-green-500/30 tabular-nums"
                              value={row.amount}
                              onChange={(e) =>
                                handleBulkRowChange(
                                  row.id,
                                  "amount",
                                  e.target.value
                                )
                              }
                            />
                          </div>
                        </td>
                        <td className="py-2 px-2">
                          <select
                            className="w-full px-2 py-1.5 text-[12px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500/30"
                            value={row.paidThrough}
                            onChange={(e) =>
                              handleBulkRowChange(
                                row.id,
                                "paidThrough",
                                e.target.value
                              )
                            }
                          >
                            <option value="">Select</option>
                            {paidThroughOptions.map((a) => (
                              <option key={a.value} value={a.value}>
                                {a.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-2">
                          <select
                            className="w-full px-2 py-1.5 text-[12px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500/30"
                            value={row.vendor}
                            onChange={(e) => {
                              const v = e.target.value;
                              handleBulkRowChange(row.id, "vendor", v);
                            }}
                          >
                            <option value="">Select</option>
                            {vendorOptions.map((v) => (
                              <option key={v.value} value={v.label}>
                                {v.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-2">
                          <select
                            className="w-full px-2 py-1.5 text-[12px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500/30"
                            value={row.customerName}
                            onChange={(e) =>
                              handleBulkRowChange(
                                row.id,
                                "customerName",
                                e.target.value
                              )
                            }
                          >
                            <option value="">Select</option>
                            {customerOptions.map((c) => (
                              <option key={c.value} value={c.label}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-2 text-center">
                          <input
                            type="checkbox"
                            checked={row.billable}
                            onChange={(e) =>
                              handleBulkRowChange(
                                row.id,
                                "billable",
                                e.target.checked
                              )
                            }
                            className="rounded border-gray-300 dark:border-gray-600 text-green-500 focus:ring-green-400"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pt-3 pb-5">
                <button
                  type="button"
                  onClick={addBulkRow}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
                >
                  <Plus size={13} /> Add row
                </button>
              </div>
            </Card>
          )}

          {/* ---- Footer ---- */}
          <div className="sticky bottom-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-gradient-to-t from-gray-50 dark:from-gray-900 via-gray-50/95 dark:via-gray-900/95 to-transparent">
            <div className="flex items-center justify-end gap-2 pt-2 flex-wrap">
              <button
                type="button"
                onClick={() => navigate("/admin/accounts/purchases/expenses")}
                disabled={submitting}
                className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
              >
                Cancel
              </button>
              {activeTab !== "Bulk add expenses" && !isEdit && (
                <button
                  type="button"
                  onClick={(e) => handleSubmit(e, { saveAndNew: true })}
                  disabled={submitting}
                  className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
                >
                  Save &amp; new
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-60"
              >
                {submitting && <Loader2 size={13} className="animate-spin" />}
                {isEdit ? "Save changes" : "Save"}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};

export default ExpenseForm;