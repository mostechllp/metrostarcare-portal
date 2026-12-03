// src/admin/components/accounts/paymentsMade/PaymentForm.jsx
import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  addPayment,
  updatePayment,
  fetchPaymentFormOptions,
  fetchPaymentById,
  fetchVendorUnpaidBills,
  clearUnpaidBills,
  clearSelectedPayment,
  deletePaymentAttachment,
  fetchPaymentNumberSettings,
  updatePaymentNumberSettings,
} from "../../../store/slices/accounts/paymentsMadeSlice";
import {
  X,
  Info,
  Upload,
  Settings,
  Trash2,
  Loader2,
  Paperclip,
} from "lucide-react";
import { inputCls } from "../ui";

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

const SummaryRow = ({ label, value }) => (
  <div className="flex items-center justify-between">
    <span className="text-gray-600 dark:text-gray-300">{label}</span>
    <span className="font-medium text-gray-800 dark:text-gray-100 tabular-nums">
      {value}
    </span>
  </div>
);

const CurrencyInput = ({
  currency = "INR",
  currencies = ["INR"],
  onCurrencyChange,
  value,
  onChange,
}) => (
  <div className="flex">
    {currencies.length > 1 && onCurrencyChange ? (
      <select
        value={currency}
        onChange={(e) => onCurrencyChange(e.target.value)}
        aria-label="Currency"
        className="px-2.5 text-xs font-medium text-gray-600 dark:text-gray-200 bg-gray-50 dark:bg-gray-700/50 border border-r-0 border-gray-200 dark:border-gray-700 rounded-l-lg focus:outline-none"
      >
        {currencies.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
    ) : (
      <span className="inline-flex items-center px-3 text-xs font-medium text-gray-500 bg-gray-50 dark:bg-gray-700/50 border border-r-0 border-gray-200 dark:border-gray-700 rounded-l-lg">
        {currency}
      </span>
    )}
    <input
      type="number"
      step="0.01"
      min="0"
      value={value}
      onChange={onChange}
      className="flex-1 min-w-0 px-3 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-r-lg text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition tabular-nums"
    />
  </div>
);

const FALLBACK_PAYMENT_MODES = [
  { value: "Cash", label: "Cash" },
  { value: "Bank Transfer", label: "Bank Transfer" },
  { value: "Check", label: "Check" },
];

const FALLBACK_PAID_THROUGH = [
  { value: "Petty Cash", label: "Petty Cash" },
  { value: "Undeposited Funds", label: "Undeposited Funds" },
];

const FALLBACK_DEPOSIT_TO = [
  { value: "Prepaid Expenses", label: "Prepaid Expenses" },
];

/* ---------- page ---------- */

const PaymentForm = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const fileInputRef = useRef(null);

  const {
    payments,
    selectedPayment,
    formOptions,
    unpaidBills,
    unpaidBillsTotal,
    detailLoading,
    optionsLoading,
    billsLoading,
    numberSettings,
  } = useSelector((state) => state.paymentsMade);

  const existingPayment = useMemo(() => {
    if (!id) return null;
    if (selectedPayment && String(selectedPayment.id) === String(id)) {
      return selectedPayment;
    }
    return payments.find((p) => String(p.id) === String(id)) || null;
  }, [id, selectedPayment, payments]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [activeTab, setActiveTab] = useState("Bill Payment");
  const [payFullAmount, setPayFullAmount] = useState(false);
  const [newAttachments, setNewAttachments] = useState([]);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsForm, setSettingsForm] = useState({
    prefix: "PM-",
    next_number: "0001",
    auto_generate: true,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const [formData, setFormData] = useState({
    paymentNumber: "",
    vendorId: "",
    vendor: "",
    amount: 0,
    currency: "INR",
    date: new Date().toISOString().split("T")[0],
    paymentMode: "Cash",
    paidThrough: "Petty Cash",
    depositTo: "Prepaid Expenses",
    tdsId: "",
    tdsAmount: 0,
    reference: "",
    notes: "",
    status: "Draft",
    appliedBills: [],
    attachments: [],
  });

  // Load form options on mount
  useEffect(() => {
    if (!formOptions.loaded) {
      dispatch(fetchPaymentFormOptions());
    }
  }, [dispatch, formOptions.loaded]);

  // Load full payment details in edit mode & clean up on unmount
  useEffect(() => {
    if (id) {
      dispatch(fetchPaymentById(id));
    } else {
      dispatch(clearUnpaidBills());
    }
    return () => {
      dispatch(clearSelectedPayment());
      dispatch(clearUnpaidBills());
    };
  }, [dispatch, id]);

  // Apply defaults from formOptions when creating a new payment
  useEffect(() => {
    if (id || !formOptions.loaded) return;
    setFormData((prev) => ({
      ...prev,
      paymentNumber: prev.paymentNumber || formOptions.nextPaymentNumber || "",
      currency: prev.currency || formOptions.defaultCurrency || "INR",
      paymentMode:
        prev.paymentMode || formOptions.paymentModes?.[0]?.value || "Cash",
      paidThrough:
        prev.paidThrough ||
        formOptions.paidThroughAccounts?.[0]?.value ||
        "Petty Cash",
      depositTo:
        prev.depositTo ||
        formOptions.depositToAccounts?.[0]?.value ||
        "Prepaid Expenses",
    }));
  }, [id, formOptions]);

  // Populate form from existingPayment in edit mode
  useEffect(() => {
    if (!existingPayment) return;
    setFormData({
      paymentNumber: existingPayment.paymentNumber || "",
      vendorId: existingPayment.vendorId ?? "",
      vendor: existingPayment.vendor || "",
      amount: existingPayment.amount ?? 0,
      currency: existingPayment.currency || "INR",
      date: existingPayment.date || new Date().toISOString().split("T")[0],
      paymentMode: existingPayment.paymentMode || "Cash",
      paidThrough: existingPayment.paidThrough || "Petty Cash",
      depositTo: existingPayment.depositTo || "Prepaid Expenses",
      tdsId: existingPayment.tdsId ?? "",
      tdsAmount: existingPayment.tdsAmount ?? 0,
      reference: existingPayment.reference || "",
      notes: existingPayment.notes || "",
      status: existingPayment.status || "Draft",
      appliedBills: (existingPayment.appliedBills || []).map((b) => ({
        ...b,
        paymentMadeOn: b.paymentMadeOn || existingPayment.date || "",
      })),
      attachments: existingPayment.attachments || [],
    });
    setActiveTab(
      existingPayment.paymentType === "vendor_advance"
        ? "Vendor Advance"
        : "Bill Payment"
    );
    if (existingPayment.vendorId) {
      dispatch(fetchVendorUnpaidBills(existingPayment.vendorId));
    }
  }, [existingPayment, dispatch]);

  // Merge unpaid bills fetched for the selected vendor
  useEffect(() => {
    if (activeTab !== "Bill Payment" || !formData.vendorId) return;
    setFormData((prev) => {
      const existingByBillId = new Map(
        (prev.appliedBills || []).map((b) => [String(b.billId), b])
      );
      const merged = unpaidBills.map((ub) => {
        const existing = existingByBillId.get(String(ub.billId));
        return {
          id: ub.id,
          billId: ub.billId,
          billNumber: ub.billNumber,
          billDate: ub.billDate,
          dueDate: ub.dueDate,
          poNumber: ub.poNumber,
          billAmount: ub.billAmount,
          balanceDue: ub.balanceDue,
          paymentMadeOn: existing?.paymentMadeOn || prev.date,
          paymentAmount: existing ? Number(existing.paymentAmount) || 0 : 0,
        };
      });
      // Keep any bills already applied on this payment that may now have 0 balance
      for (const b of prev.appliedBills || []) {
        if (!merged.some((m) => String(m.billId) === String(b.billId))) {
          merged.push(b);
        }
      }
      return { ...prev, appliedBills: merged };
    });
  }, [unpaidBills, activeTab, formData.vendorId]);

  const setField = (key, value) =>
    setFormData((prev) => ({ ...prev, [key]: value }));

  const handleVendorChange = (vendorId) => {
    const selected = formOptions.vendors.find(
      (v) => String(v.value) === String(vendorId)
    );
    setPayFullAmount(false);
    dispatch(clearUnpaidBills());
    setFormData((prev) => ({
      ...prev,
      vendorId: vendorId || "",
      vendor: selected?.label || "",
      appliedBills: [],
    }));
    if (vendorId && activeTab === "Bill Payment") {
      dispatch(fetchVendorUnpaidBills(vendorId));
    }
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === "Bill Payment" && formData.vendorId) {
      dispatch(fetchVendorUnpaidBills(formData.vendorId));
    }
  };

  const updateBillRow = (idx, patch) => {
    setFormData((prev) => {
      const nextBills = prev.appliedBills.map((b, i) =>
        i === idx ? { ...b, ...patch } : b
      );
      const totalApplied = nextBills.reduce(
        (sum, b) => sum + (Number(b.paymentAmount) || 0),
        0
      );
      const currentAmount = Number(prev.amount) || 0;
      return {
        ...prev,
        appliedBills: nextBills,
        amount: totalApplied > currentAmount || currentAmount === 0 ? totalApplied : currentAmount,
      };
    });
  };

  const handleClearApplied = () => {
    setPayFullAmount(false);
    setFormData((prev) => ({
      ...prev,
      appliedBills: prev.appliedBills.map((b) => ({ ...b, paymentAmount: 0 })),
      amount: 0,
    }));
  };

  const handleTogglePayFull = (checked) => {
    setPayFullAmount(checked);
    if (checked) {
      setFormData((prev) => {
        const nextBills = prev.appliedBills.map((b) => ({
          ...b,
          paymentAmount: Number(b.balanceDue ?? b.billAmount) || 0,
        }));
        const sum = nextBills.reduce(
          (acc, b) => acc + (Number(b.paymentAmount) || 0),
          0
        );
        return {
          ...prev,
          appliedBills: nextBills,
          amount: sum || unpaidBillsTotal || 0,
        };
      });
    } else {
      handleClearApplied();
    }
  };

  const handleFilesSelected = (e) => {
    const picked = Array.from(e.target.files || []);
    if (!picked.length) return;
    const valid = picked.filter((f) => f.size <= 10 * 1024 * 1024);
    if (valid.length < picked.length) {
      setSubmitError("Some files exceeded the 10 MB limit and were skipped.");
    }
    const remainingSlots = Math.max(0, 5 - formData.attachments.length);
    setNewAttachments((prev) => [...prev, ...valid].slice(0, remainingSlots));
    e.target.value = "";
  };

  const handleDeleteExistingAttachment = async (attachmentId) => {
    if (!id) return;
    try {
      await dispatch(
        deletePaymentAttachment({ paymentId: id, attachmentId })
      ).unwrap();
      setFormData((prev) => ({
        ...prev,
        attachments: prev.attachments.filter((a) => a.id !== attachmentId),
      }));
    } catch (err) {
      setSubmitError(
        typeof err === "string" ? err : err?.message || "Failed to delete attachment."
      );
    }
  };

  const openNumberSettings = async () => {
    setIsSettingsOpen(true);
    try {
      const res = await dispatch(fetchPaymentNumberSettings()).unwrap();
      if (res) {
        setSettingsForm({
          prefix: res.prefix ?? "PM-",
          next_number: res.next_number ?? "0001",
          auto_generate: res.auto_generate ?? true,
        });
      }
    } catch {
      if (numberSettings) {
        setSettingsForm({
          prefix: numberSettings.prefix ?? "PM-",
          next_number: numberSettings.next_number ?? "0001",
          auto_generate: numberSettings.auto_generate ?? true,
        });
      }
    }
  };

  const handleSaveNumberSettings = async () => {
    setSavingSettings(true);
    try {
      await dispatch(updatePaymentNumberSettings(settingsForm)).unwrap();
      dispatch(fetchPaymentFormOptions());
      setIsSettingsOpen(false);
    } catch (err) {
      setSubmitError(
        typeof err === "string" ? err : err?.message || "Failed to update number settings."
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTdsChange = (tdsId) => {
    const tax = formOptions.tdsTaxes.find(
      (t) => String(t.value) === String(tdsId)
    );
    const rate = Number(tax?.rate) || 0;
    const amt = Number(formData.amount) || 0;
    setFormData((prev) => ({
      ...prev,
      tdsId,
      tdsAmount: rate > 0 ? Number(((amt * rate) / 100).toFixed(2)) : 0,
    }));
  };

  const handleSubmit = async (e, overrideStatus = null) => {
    e?.preventDefault();
    if (!formData.vendorId) {
      setSubmitError("Please select a vendor.");
      return;
    }
    const amt = Number(formData.amount) || 0;
    if (amt <= 0) {
      setSubmitError("Amount paid must be greater than 0.");
      return;
    }
    if (activeTab === "Bill Payment" && amountUsedForPayments > amt) {
      setSubmitError(
        "Total applied bill payments cannot exceed Amount paid."
      );
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    const finalData = {
      ...formData,
      status: overrideStatus || formData.status,
      paymentType:
        activeTab === "Vendor Advance" ? "vendor_advance" : "bill_payment",
      attachments: newAttachments,
    };

    try {
      if (id) {
        await dispatch(updatePayment({ id, ...finalData })).unwrap();
      } else {
        await dispatch(addPayment(finalData)).unwrap();
      }
      navigate("/admin/accounts/purchases/payments-made");
    } catch (err) {
      setSubmitError(
        typeof err === "string"
          ? err
          : err?.message || "Something went wrong."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const paymentModes = formOptions.paymentModes?.length
    ? formOptions.paymentModes
    : FALLBACK_PAYMENT_MODES;
  const paidThroughAccounts = formOptions.paidThroughAccounts?.length
    ? formOptions.paidThroughAccounts
    : FALLBACK_PAID_THROUGH;
  const depositToAccounts = formOptions.depositToAccounts?.length
    ? formOptions.depositToAccounts
    : FALLBACK_DEPOSIT_TO;

  const totalDue = useMemo(
    () =>
      formData.appliedBills.reduce(
        (sum, b) => sum + (Number(b.balanceDue ?? b.billAmount) || 0),
        0
      ) || unpaidBillsTotal,
    [formData.appliedBills, unpaidBillsTotal]
  );

  const amountUsedForPayments = useMemo(
    () =>
      formData.appliedBills.reduce(
        (sum, b) => sum + (Number(b.paymentAmount) || 0),
        0
      ),
    [formData.appliedBills]
  );

  const amountInExcess = Math.max(
    0,
    (Number(formData.amount) || 0) - amountUsedForPayments
  );

  const title = id ? "Edit payment" : "Record payment";

  return (
    <div className="w-full overflow-x-hidden pb-24">
      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-start mb-4 md:mb-6 gap-3">
        <div className="min-w-0">
          <p className="text-[11px] text-gray-500 uppercase tracking-wider mb-1">
            Purchases · Payments made
          </p>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            {title}
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {id
              ? "Update vendor, amount, and applied bills"
              : "Record a payment against a bill or record a vendor advance"}
          </p>
        </div>

        <button
          onClick={() => navigate("/admin/accounts/purchases/payments-made")}
          className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>

      {/* ---- Tabs ---- */}
      <Card className="mb-4 !py-0">
        <div className="px-5 sm:px-6">
          <div className="flex gap-1 -mb-px overflow-x-auto">
            {["Bill Payment", "Vendor Advance"].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => handleTabChange(tab)}
                className={`whitespace-nowrap px-3 py-2.5 text-xs md:text-[12.5px] font-medium transition-colors border-b-2 -mb-px ${
                  activeTab === tab
                    ? "border-green-500 text-green-600 dark:text-green-400"
                    : "border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-300"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {detailLoading && id && !existingPayment ? (
        <div className="flex items-center justify-center py-16 text-sm text-gray-500 gap-2">
          <Loader2 size={16} className="animate-spin" /> Loading payment details…
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* ---- Error banner ---- */}
          {submitError && (
            <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/60 text-xs md:text-[12.5px] text-red-700 dark:text-red-300">
              <Info size={14} className="mt-0.5 shrink-0" />
              <span className="flex-1">{submitError}</span>
              <button
                type="button"
                onClick={() => setSubmitError(null)}
                aria-label="Dismiss error"
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* ---- Vendor & payment ---- */}
          <Card
            title="Vendor & payment"
            description="Who you're paying and how much"
          >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-6 gap-y-5">
              <Field label="Vendor" required className="lg:col-span-3">
                <select
                  className={inputCls}
                  value={formData.vendorId}
                  onChange={(e) => handleVendorChange(e.target.value)}
                  disabled={optionsLoading}
                >
                  <option value="">
                    {optionsLoading ? "Loading vendors…" : "Select a vendor…"}
                  </option>
                  {formOptions.vendors.map((v) => (
                    <option key={v.value} value={v.value}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Payment #" required>
                <div className="relative">
                  <input
                    type="text"
                    className={`${inputCls} pr-9`}
                    value={formData.paymentNumber}
                    onChange={(e) => setField("paymentNumber", e.target.value)}
                    placeholder="Auto-generated"
                  />
                  <button
                    type="button"
                    onClick={openNumberSettings}
                    title="Configure Payment # settings"
                    aria-label="Configure Payment # settings"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                  >
                    <Settings size={14} />
                  </button>
                </div>
              </Field>

              <Field label="Payment date" required>
                <input
                  type="date"
                  className={inputCls}
                  value={formData.date}
                  onChange={(e) => setField("date", e.target.value)}
                />
              </Field>

              <Field label="Reference #">
                <input
                  type="text"
                  className={inputCls}
                  value={formData.reference}
                  onChange={(e) => setField("reference", e.target.value)}
                />
              </Field>

              <Field label="Amount paid" required className="lg:col-span-3">
                <div className="space-y-2 max-w-md">
                  <CurrencyInput
                    currency={formData.currency}
                    currencies={formOptions.currencies}
                    onCurrencyChange={(c) => setField("currency", c)}
                    value={formData.amount}
                    onChange={(e) => {
                      const nextAmt = e.target.value;
                      setField("amount", nextAmt);
                      if (activeTab === "Vendor Advance" && formData.tdsId) {
                        const tax = formOptions.tdsTaxes.find(
                          (t) => String(t.value) === String(formData.tdsId)
                        );
                        const rate = Number(tax?.rate) || 0;
                        if (rate > 0) {
                          setField(
                            "tdsAmount",
                            Number((((Number(nextAmt) || 0) * rate) / 100).toFixed(2))
                          );
                        }
                      }
                    }}
                  />
                  {activeTab === "Bill Payment" && totalDue > 0 && (
                    <label className="inline-flex items-center gap-2 text-xs md:text-[12px] text-gray-600 dark:text-gray-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={payFullAmount}
                        onChange={(e) => handleTogglePayFull(e.target.checked)}
                        className="rounded border-gray-300 dark:border-gray-600 text-green-500 focus:ring-green-400"
                      />
                      Pay full amount (₹{Number(totalDue).toFixed(2)})
                    </label>
                  )}
                </div>
              </Field>
            </div>

            {activeTab === "Vendor Advance" && (
              <div className="mt-5 pt-5 border-t border-gray-200 dark:border-gray-700 grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-5">
                <Field label="TDS">
                  <select
                    className={inputCls}
                    value={formData.tdsId}
                    onChange={(e) => handleTdsChange(e.target.value)}
                  >
                    <option value="">Select a tax</option>
                    {formOptions.tdsTaxes.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="TDS amount">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className={inputCls}
                    value={formData.tdsAmount}
                    onChange={(e) => setField("tdsAmount", e.target.value)}
                  />
                </Field>
                <Field label="Deposit to">
                  <select
                    className={inputCls}
                    value={formData.depositTo}
                    onChange={(e) => setField("depositTo", e.target.value)}
                  >
                    {depositToAccounts.map((acc) => (
                      <option key={acc.value} value={acc.value}>
                        {acc.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            )}

            <div className="mt-5 pt-5 border-t border-gray-200 dark:border-gray-700 grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
              <Field label="Payment mode">
                <select
                  className={inputCls}
                  value={formData.paymentMode}
                  onChange={(e) => setField("paymentMode", e.target.value)}
                >
                  {paymentModes.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Paid through" required>
                <select
                  className={inputCls}
                  value={formData.paidThrough}
                  onChange={(e) => setField("paidThrough", e.target.value)}
                >
                  {paidThroughAccounts.map((acc) => (
                    <option key={acc.value} value={acc.value}>
                      {acc.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </Card>

          {/* ---- Applied bills (Bill Payment only) ---- */}
          {activeTab === "Bill Payment" && (
            <Card
              title="Applied bills"
              description="Which bills this payment covers"
              action={
                <button
                  type="button"
                  onClick={handleClearApplied}
                  className="text-xs md:text-[12px] font-medium text-gray-600 dark:text-gray-300 hover:text-green-600 dark:hover:text-green-400 transition-colors"
                >
                  Clear applied amount
                </button>
              }
              className="!py-0"
            >
              <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
                <table className="w-full min-w-[900px] border-collapse text-xs md:text-[12.5px]">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
                      <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3">
                        Date
                      </th>
                      <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3">
                        Bill #
                      </th>
                      <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3">
                        PO #
                      </th>
                      <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3">
                        Bill amount
                      </th>
                      <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3">
                        Amount due
                      </th>
                      <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3">
                        Payment made on
                      </th>
                      <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3">
                        Payment
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {billsLoading ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-10 text-center text-gray-500 dark:text-gray-400"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Loader2 size={14} className="animate-spin" /> Loading
                            unpaid bills…
                          </span>
                        </td>
                      </tr>
                    ) : formData.appliedBills.length ? (
                      formData.appliedBills.map((bill, idx) => {
                        const due = Number(bill.balanceDue ?? bill.billAmount) || 0;
                        return (
                          <tr
                            key={bill.billId ?? idx}
                            className="align-top border-b border-gray-200 dark:border-gray-700"
                          >
                            <td className="py-3 px-3">
                              <p className="text-gray-800 dark:text-gray-200">
                                {bill.billDate}
                              </p>
                              {bill.dueDate && (
                                <p className="text-[11px] text-gray-500 mt-0.5">
                                  Due {bill.dueDate}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-3 text-gray-800 dark:text-gray-200 font-medium">
                              {bill.billNumber}
                            </td>
                            <td className="py-3 px-3 text-gray-500">
                              {bill.poNumber || "—"}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-gray-800 dark:text-gray-200">
                              {Number(bill.billAmount).toFixed(2)}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-gray-800 dark:text-gray-200">
                              {due.toFixed(2)}
                            </td>
                            <td className="py-3 px-3">
                              <input
                                type="date"
                                className="w-full px-2 py-1.5 text-[12px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400"
                                value={bill.paymentMadeOn || formData.date}
                                onChange={(e) =>
                                  updateBillRow(idx, {
                                    paymentMadeOn: e.target.value,
                                  })
                                }
                              />
                            </td>
                            <td className="py-3 px-3 text-right">
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                max={due || undefined}
                                className="w-full px-2 py-1.5 text-[12px] text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 tabular-nums"
                                value={bill.paymentAmount}
                                onChange={(e) =>
                                  updateBillRow(idx, {
                                    paymentAmount: e.target.value,
                                  })
                                }
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  updateBillRow(idx, { paymentAmount: due })
                                }
                                className="mt-1 text-[11px] font-medium text-green-600 dark:text-green-400 hover:underline"
                              >
                                Pay in full
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-10 text-center text-gray-500 dark:text-gray-400"
                        >
                          {formData.vendorId
                            ? "No unpaid bills found for this vendor."
                            : "Select a vendor to view unpaid bills."}
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-gray-200 dark:border-gray-700">
                      <td
                        colSpan={6}
                        className="py-2.5 px-3 text-right text-[11.5px] font-medium text-gray-500"
                      >
                        Total
                      </td>
                      <td className="py-2.5 px-3 text-right text-xs md:text-[12.5px] font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                        ₹{Number(amountUsedForPayments).toFixed(2)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Card>
          )}

          {/* ---- Notes & summary ---- */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Notes & attachments">
              <div className="space-y-4">
                <Field label="Internal notes">
                  <textarea
                    rows={3}
                    className={inputCls}
                    placeholder="Internal use. Not visible to the vendor."
                    value={formData.notes}
                    onChange={(e) => setField("notes", e.target.value)}
                  />
                </Field>
                <Field label="Attachments">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={handleFilesSelected}
                  />
                  <div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 border border-dashed border-gray-300 dark:border-gray-600 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                    >
                      <Upload size={13} /> Upload file
                    </button>
                    <p className="text-[11px] text-gray-500 mt-2">
                      Up to 5 files, 10 MB each.
                    </p>
                  </div>

                  {(formData.attachments.length > 0 ||
                    newAttachments.length > 0) && (
                    <ul className="mt-2 space-y-1.5">
                      {formData.attachments.map((att) => (
                        <li
                          key={att.id}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-700/40 text-xs text-gray-700 dark:text-gray-200"
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Paperclip size={12} className="shrink-0" />
                            <span className="truncate">
                              {att.name || att.filename || "Attachment"}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleDeleteExistingAttachment(att.id)
                            }
                            className="text-red-500 hover:text-red-700 p-1"
                            aria-label="Delete attachment"
                          >
                            <Trash2 size={13} />
                          </button>
                        </li>
                      ))}
                      {newAttachments.map((file, idx) => (
                        <li
                          key={`${file.name}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-green-50 dark:bg-green-900/20 text-xs text-gray-700 dark:text-gray-200"
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Paperclip size={12} className="shrink-0" />
                            <span className="truncate">{file.name}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setNewAttachments((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="text-gray-400 hover:text-red-600 p-1"
                            aria-label="Remove file"
                          >
                            <X size={13} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </Field>
              </div>
            </Card>

            {activeTab === "Bill Payment" && (
              <Card title="Summary" className="h-fit">
                <div className="space-y-3 text-xs md:text-[12.5px]">
                  <SummaryRow
                    label="Amount paid"
                    value={Number(formData.amount || 0).toFixed(2)}
                  />
                  <SummaryRow
                    label="Amount used for payments"
                    value={amountUsedForPayments.toFixed(2)}
                  />
                  <SummaryRow label="Amount refunded" value="0.00" />
                  <div className="border-t border-gray-200 dark:border-gray-700 pt-3 mt-1">
                    <SummaryRow
                      label="Amount in excess"
                      value={`₹ ${amountInExcess.toFixed(2)}`}
                    />
                  </div>
                </div>
              </Card>
            )}
          </div>

          {/* ---- Footer ---- */}
          <div className="sticky bottom-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-gradient-to-t from-gray-50 dark:from-gray-900 via-gray-50/95 dark:via-gray-900/95 to-transparent">
            <div className="flex items-center justify-end gap-2 pt-2 flex-wrap">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  navigate("/admin/accounts/purchases/payments-made")
                }
                className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50"
              >
                {isSubmitting ? "Saving…" : id ? "Save changes" : "Save as draft"}
              </button>
              {!id && (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={(e) => handleSubmit(e, "Paid")}
                  className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50"
                >
                  {isSubmitting ? "Saving…" : "Save & mark as paid"}
                </button>
              )}
            </div>
          </div>
        </form>
      )}

      {/* ---- Payment # Settings Modal ---- */}
      {isSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                Payment # Auto-Number Settings
              </h3>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X size={16} />
              </button>
            </div>
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-xs text-gray-700 dark:text-gray-200">
                <input
                  type="checkbox"
                  checked={Boolean(settingsForm.auto_generate)}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      auto_generate: e.target.checked,
                    }))
                  }
                />
                Auto-generate Payment #
              </label>
              <Field label="Prefix">
                <input
                  type="text"
                  className={inputCls}
                  value={settingsForm.prefix}
                  onChange={(e) =>
                    setSettingsForm((s) => ({ ...s, prefix: e.target.value }))
                  }
                />
              </Field>
              <Field label="Next number">
                <input
                  type="text"
                  className={inputCls}
                  value={settingsForm.next_number}
                  onChange={(e) =>
                    setSettingsForm((s) => ({
                      ...s,
                      next_number: e.target.value,
                    }))
                  }
                />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="px-4 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingSettings}
                onClick={handleSaveNumberSettings}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full disabled:opacity-50"
              >
                {savingSettings ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentForm;
