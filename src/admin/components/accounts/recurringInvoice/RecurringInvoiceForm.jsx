// src/admin/pages/accounts/RecurringInvoiceForm.jsx
import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  createRecurringProfile,
  updateRecurringProfile,
  fetchRecurringProfileById,
  fetchRecurringFormOptions,
  clearSelectedProfile,
  clearError,
} from "../../../store/slices/accounts/recurringInvoicesSlice";
import {
  X,
  ChevronRight,
  Plus,
  Trash2,
  Settings,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { inputCls } from "../ui";
import SearchableSelect from "../../../../components/common/SearchableSelect";
import DateInput from "../../common/DateInput";
import { showToast } from "../../../components/common/Toast";

/* ---------- helpers ---------- */

const LIST_PATH = "/admin/accounts/sales/recurring";

const getTaxLabel = (currency) => {
  switch (currency) {
    case "INR":
      return "GST %";
    case "AED":
    case "SAR":
      return "VAT %";
    default:
      return "Tax %";
  }
};

const todayISO = () => new Date().toISOString().split("T")[0];
const num = (v) => Number(v) || 0;

const emptyItem = (currency = "INR") => ({
  id: `item-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  itemId: null,
  name: "",
  description: "",
  qty: 1,
  rate: 0,
  currency,
  tax: 0,
});

const numberInputCls =
  "w-full px-2 py-1.5 text-xs md:text-[12.5px] text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition tabular-nums";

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

/* ---------- page ---------- */

const RecurringInvoiceForm = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const isEdit = Boolean(id);

  const slice = useSelector((s) => s.recurringInvoices) || {};
  const formOptions = slice.formOptions || {};
  const selectedProfile = slice.selectedProfile;
  const submitting = slice.submitting;
  const loading = slice.loading;
  const error = slice.error;

  const initializedRef = useRef(false);

  /* ---- derived option lists (safe against empty / unloaded state) ---- */
  const customerOptions = useMemo(
    () => formOptions.customers || [],
    [formOptions.customers],
  );
  const itemOptions = useMemo(
    () => formOptions.items || [],
    [formOptions.items],
  );
  const paymentTermOptions = useMemo(
    () => formOptions.paymentTerms || [],
    [formOptions.paymentTerms],
  );
  const repeatOptions = useMemo(() => {
    const r = formOptions.repeatEveryOptions;
    return r && r.length
      ? r
      : [
          { value: "Week", label: "Week" },
          { value: "Month", label: "Month" },
          { value: "Year", label: "Year" },
        ];
  }, [formOptions.repeatEveryOptions]);

  // Backend stores the salesperson NAME (string), so use the label as the value
  const salespersonOptions = useMemo(
    () =>
      (formOptions.salespersons || []).map((s) => ({
        value: s.label,
        label: s.label,
      })),
    [formOptions.salespersons],
  );

  const currencies = useMemo(() => {
    const raw = formOptions.currencies;
    if (!Array.isArray(raw) || raw.length === 0)
      return [{ value: "INR", label: "INR" }];
    return raw.map((c) => (typeof c === "string" ? { value: c, label: c } : c));
  }, [formOptions.currencies]);

  const defaultCurrency = currencies[0]?.value || "INR";

  /* ---- form state ---- */
  const [formData, setFormData] = useState({
    profileName: "",
    customerId: null,
    customerName: "",
    customerEmail: "",
    orderNumber: "",
    repeatEvery: "Month",
    startDate: todayISO(),
    endDate: "",
    neverExpires: true,
    paymentTerms: "Due on Receipt",
    salesperson: "",
    subject: "",
    status: "Active",
    currency: "INR",
    notes: "",
    terms: "",
    discount: 0,
    discountType: "percentage",
    adjustment: 0,
    items: [emptyItem("INR")],
  });

  const setField = (key, value) =>
    setFormData((prev) => ({ ...prev, [key]: value }));

  /* ---- load form options once ---- */
  useEffect(() => {
    if (!formOptions.loaded) dispatch(fetchRecurringFormOptions());
  }, [dispatch, formOptions.loaded]);

  /* ---- load profile (edit) / reset (create) when the route changes ---- */
  useEffect(() => {
    dispatch(clearError());
    if (isEdit) dispatch(fetchRecurringProfileById(id));
    else dispatch(clearSelectedProfile());

    return () => {
      dispatch(clearSelectedProfile());
      dispatch(clearError());
    };
  }, [dispatch, id, isEdit]);

  /* ---- create mode: apply option defaults once options arrive ---- */
  useEffect(() => {
    if (isEdit || !formOptions.loaded) return;
    setFormData((prev) => {
      const termValid = paymentTermOptions.some(
        (t) => t.value === prev.paymentTerms,
      );
      return {
        ...prev,
        currency: defaultCurrency,
        paymentTerms: termValid
          ? prev.paymentTerms
          : paymentTermOptions[0]?.value || prev.paymentTerms,
        // only touch rows the user hasn't filled in yet
        items: prev.items.map((it) =>
          it.itemId || it.name ? it : { ...it, currency: defaultCurrency },
        ),
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEdit, formOptions.loaded]);

  /* ---- edit mode: hydrate form from the fetched profile ---- */
  /* ---- load profile (edit) / reset (create) when the route changes ---- */
  useEffect(() => {
    initializedRef.current = false;
    dispatch(clearError());
    if (isEdit) dispatch(fetchRecurringProfileById(id));
    else dispatch(clearSelectedProfile());

    return () => {
      dispatch(clearSelectedProfile());
      dispatch(clearError());
    };
  }, [dispatch, id, isEdit]);

  /* ---- edit mode: hydrate form from the fetched profile ---- */
  useEffect(() => {
    if (!isEdit) return;
    if (!selectedProfile) return;
    if (String(selectedProfile.id) !== String(id)) return;
    if (initializedRef.current) return;

    setFormData({
      profileName: selectedProfile.profileName || "",
      customerId: selectedProfile.customerId ?? null,
      customerName: selectedProfile.customerName || "",
      customerEmail: selectedProfile.customerEmail || "",
      orderNumber: selectedProfile.orderNumber || "",
      repeatEvery: selectedProfile.repeatEvery || "Month",
      startDate: selectedProfile.startDate || todayISO(),
      endDate: selectedProfile.endDate || "",
      neverExpires: selectedProfile.neverExpires ?? true,
      paymentTerms: selectedProfile.paymentTerms || "Due on Receipt",
      salesperson: selectedProfile.salesperson || "",
      subject: selectedProfile.subject || "",
      status: selectedProfile.status || "Active",
      currency: selectedProfile.currency || defaultCurrency,
      notes: selectedProfile.notes || "",
      terms: selectedProfile.terms || "",
      discount: selectedProfile.discount || 0,
      discountType: selectedProfile.discountType || "percentage",
      adjustment: selectedProfile.adjustment || 0,
      items:
        selectedProfile.items?.length > 0
          ? selectedProfile.items.map((it, idx) => ({
              id: it.id || `item-${idx}-${Date.now()}`,
              itemId: it.itemId ?? null,
              name: it.name || "",
              description: it.description || "",
              qty: Number(it.qty) || 1,
              rate: Number(it.rate) || 0,
              currency:
                it.currency || selectedProfile.currency || defaultCurrency,
              tax: Number(it.tax) || 0,
            }))
          : [emptyItem(defaultCurrency)],
    });
    initializedRef.current = true;
  }, [isEdit, selectedProfile, id, defaultCurrency]);

  /* ---- calculations ---- */
  const subtotal = formData.items.reduce(
    (a, i) => a + num(i.qty) * num(i.rate),
    0,
  );
  const taxTotal = formData.items.reduce(
    (a, i) => a + num(i.qty) * num(i.rate) * (num(i.tax) / 100),
    0,
  );
  const discountAmount =
    formData.discountType === "percentage"
      ? subtotal * (num(formData.discount) / 100)
      : num(formData.discount);
  const finalTotal =
    subtotal + taxTotal - discountAmount + num(formData.adjustment);

  const primaryCurrency =
    formData.items[0]?.currency || formData.currency || defaultCurrency;
  const taxLabel = getTaxLabel(primaryCurrency);

  /* ---- handlers ---- */
  const handleItemChange = (index, field, value) => {
  setFormData((prev) => {
    const items = [...prev.items];
    items[index] = { ...items[index], [field]: value };
    return { ...prev, items };
  });
};

  // Picking (or typing) an item name: auto-fill from the catalogue when matched
  const handleItemSelect = (index, val) => {
  const match = (itemOptions || []).find(
    (it) => String(it.value) === String(val)
  );
  setFormData((prev) => {
    const items = [...prev.items];
    const current = items[index];
    items[index] = match
      ? {
          ...current,
          itemId: match.value,
          name: match.label,
          rate: Number(match.rate) || 0,       // ← auto-fill
          description: match.description || current.description || "",
          currency: match.currency || prev.currency,
          tax: Number(match.tax) || 0,
        }
      : { ...current, itemId: null, name: val ?? "" };
    return { ...prev, items };
  });
};

  const addItem = () =>
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, emptyItem(prev.currency || defaultCurrency)],
    }));

  const removeItem = (index) =>
    setFormData((prev) => ({
      ...prev,
      items:
        prev.items.length > 1
          ? prev.items.filter((_, i) => i !== index)
          : prev.items,
    }));

  const handleCustomerChange = (val) => {
    const found = customerOptions.find((c) => String(c.value) === String(val));
    setFormData((prev) => ({
      ...prev,
      customerId: found?.value ?? null,
      customerName: found?.label ?? "",
      customerEmail: found?.email ?? "",
      paymentTerms: found?.paymentTerms || prev.paymentTerms,
    }));
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (submitting) return;

    if (!formData.customerId) {
      showToast("Please select a customer", "error");
      return;
    }
    if (!formData.profileName.trim()) {
      showToast("Profile name is required", "error");
      return;
    }
    if (!formData.neverExpires && !formData.endDate) {
      showToast('Choose an end date or tick "Never"', "error");
      return;
    }
    if (!formData.items.some((it) => (it.name || "").trim())) {
      showToast("Add at least one line item", "error");
      return;
    }

    const payload = {
      ...formData,
      profileName: formData.profileName.trim(),
      currency: primaryCurrency,
      endDate: formData.neverExpires ? "" : formData.endDate,
      // drop completely empty rows
      items: formData.items.filter((it) => (it.name || "").trim()),
      subtotal,
      taxTotal,
      total: finalTotal,
    };

    try {
      if (isEdit) {
        await dispatch(updateRecurringProfile({ id, ...payload })).unwrap();
        showToast("Recurring profile updated", "success");
      } else {
        await dispatch(createRecurringProfile(payload)).unwrap();
        showToast("Recurring profile created", "success");
      }
      navigate(LIST_PATH);
    } catch (err) {
      showToast(typeof err === "string" ? err : "Save failed", "error");
    }
  };

  /* ---- loading state while the profile loads (edit) ---- */
  if (isEdit && !initializedRef.current && !error) {
    return (
      <div className="w-full px-4 py-16 flex flex-col items-center gap-3 text-gray-500">
        <Loader2 size={22} className="animate-spin text-green-500" />
        <span className="text-sm">Loading profile…</span>
      </div>
    );
  }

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
              to={LIST_PATH}
              className="hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
            >
              Recurring invoices
            </Link>
            <ChevronRight size={11} className="text-gray-400" />
            <span className="text-gray-700 dark:text-gray-300 font-medium truncate">
              {isEdit ? formData.profileName || "Edit" : "New"}
            </span>
          </nav>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            {isEdit ? "Edit recurring profile" : "New recurring profile"}
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {isEdit
              ? "Update schedule, items, and terms"
              : "Set a schedule to auto-generate invoices"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate(LIST_PATH)}
          className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>

      {/* ---- Error banner ---- */}
      {error && (
        <div className="mb-4 flex items-start gap-2 px-4 py-2.5 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs md:text-sm text-red-700 dark:text-red-300">
          <AlertCircle size={16} className="shrink-0 mt-0.5" />
          <span>
            {typeof error === "string"
              ? error
              : error?.message || "Something went wrong"}
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* ---- Customer & schedule ---- */}
        <Card
          title="Customer & schedule"
          description="Who is billed and how often"
        >
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-6 gap-y-5">
            <div className="lg:col-span-2 space-y-4">
              <Field label="Customer" required>
                <SearchableSelect
                  value={formData.customerId ?? ""}
                  onChange={handleCustomerChange}
                  options={customerOptions}
                  placeholder={
                    formOptions.loaded
                      ? "Select customer…"
                      : "Loading customers…"
                  }
                  searchPlaceholder="Search customers..."
                />
              </Field>

              <Field label="Profile name" required>
                <input
                  type="text"
                  className={inputCls}
                  value={formData.profileName}
                  onChange={(e) => setField("profileName", e.target.value)}
                />
              </Field>

              <Field label="Order #">
                <input
                  type="text"
                  className={inputCls}
                  value={formData.orderNumber}
                  onChange={(e) => setField("orderNumber", e.target.value)}
                />
              </Field>
            </div>

            <div className="space-y-4">
              <Field label="Repeat every" required>
                <SearchableSelect
                  value={formData.repeatEvery}
                  onChange={(val) => setField("repeatEvery", val)}
                  options={repeatOptions}
                  clearable={false}
                />
              </Field>
              <Field label="Start on">
                <DateInput
                  value={formData.startDate}
                  onChange={(val) => setField("startDate", val)}
                  placeholder="dd/mm/yyyy"
                />
              </Field>
              <Field label="Ends on">
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <DateInput
                      value={formData.endDate}
                      onChange={(val) => setField("endDate", val)}
                      placeholder="dd/mm/yyyy"
                      disabled={formData.neverExpires}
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
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-5 mt-5 pt-5 border-t border-gray-200 dark:border-gray-700">
            <Field label="Payment terms">
              <SearchableSelect
                value={formData.paymentTerms}
                onChange={(val) => setField("paymentTerms", val)}
                options={paymentTermOptions}
                clearable={false}
              />
            </Field>
            <Field label="Accounts receivable">
              <SearchableSelect
                value="Accounts Receivable"
                onChange={() => {}}
                options={[
                  {
                    value: "Accounts Receivable",
                    label: "Accounts Receivable",
                  },
                ]}
                clearable={false}
              />
            </Field>
            <Field label="Salesperson">
              <SearchableSelect
                value={formData.salesperson}
                onChange={(val) => setField("salesperson", val)}
                options={salespersonOptions}
                placeholder="Select salesperson"
                clearable
              />
            </Field>
          </div>

          <div className="mt-5 pt-5 border-t border-gray-200 dark:border-gray-700">
            <Field label="Subject">
              <textarea
                rows={2}
                className={inputCls}
                placeholder="Let your customer know what this recurring invoice is for"
                value={formData.subject}
                onChange={(e) => setField("subject", e.target.value)}
              />
            </Field>
          </div>
        </Card>

        {/* ---- Line items ---- */}
        <Card
          title="Line items"
          description="What each generated invoice will contain"
          className="!py-0"
        >
          <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
            <table className="w-full min-w-[850px] border-collapse text-xs md:text-[12.5px]">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
                  <th className="text-center text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 w-10">
                    #
                  </th>
                  <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3">
                    Item
                  </th>
                  <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3 w-24">
                    Qty
                  </th>
                  <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3 w-32">
                    Rate
                  </th>
                  <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3 w-28">
                    Currency
                  </th>
                  <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3 w-24">
                    {taxLabel}
                  </th>
                  <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3 w-32">
                    Amount
                  </th>
                  <th className="w-10 py-2.5" />
                </tr>
              </thead>

              <tbody>
                {formData.items.map((item, index) => (
                  <tr
                    key={item.id}
                    className="align-top group border-b border-gray-200 dark:border-gray-700"
                  >
                    <td className="text-center py-3 text-gray-400 tabular-nums">
                      {index + 1}
                    </td>
                    <td className="py-3 px-3">
                      <SearchableSelect
                        value={item.itemId ?? ""}
                        onChange={(val) => handleItemSelect(index, val)}
                        options={formOptions.items}
                        placeholder="Select item…"
                      />
                      <input
                        type="text"
                        placeholder="Description (optional)"
                        className="w-full mt-1 px-2 py-1 text-[11.5px] bg-transparent border border-transparent hover:border-gray-200 dark:hover:border-gray-600 focus:border-green-400 focus:bg-white dark:focus:bg-gray-900 rounded-md text-gray-600 dark:text-gray-300 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 transition"
                        value={item.description}
                        onChange={(e) =>
                          handleItemChange(index, "description", e.target.value)
                        }
                      />
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="number"
                        min="0"
                        className={numberInputCls}
                        value={item.qty}
                        onChange={(e) =>
                          handleItemChange(index, "qty", Number(e.target.value))
                        }
                      />
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="number"
                        min="0"
                        className={numberInputCls}
                        value={item.rate}
                        onChange={(e) =>
                          handleItemChange(
                            index,
                            "rate",
                            Number(e.target.value),
                          )
                        }
                      />
                    </td>
                    <td className="py-3 px-3">
                      <SearchableSelect
                        value={item.currency}
                        onChange={(val) =>
                          handleItemChange(index, "currency", val)
                        }
                        options={currencies}
                        clearable={false}
                      />
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="number"
                        min="0"
                        className={numberInputCls}
                        value={item.tax}
                        onChange={(e) =>
                          handleItemChange(index, "tax", Number(e.target.value))
                        }
                      />
                    </td>
                    <td className="text-right py-3 px-3 font-medium text-gray-800 dark:text-gray-100 tabular-nums">
                      {(
                        (Number(item.qty) || 0) * (Number(item.rate) || 0)
                      ).toFixed(2)}
                    </td>
                    <td className="py-3 text-center">
                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        disabled={formData.items.length === 1}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-0"
                        title="Remove line"
                        aria-label="Remove line"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pt-3 pb-5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
            >
              <Plus size={13} /> Add row
            </button>
          </div>
        </Card>

        {/* ---- Notes & totals ---- */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title="Notes & terms">
            <div className="space-y-4">
              <Field label="Customer notes">
                <textarea
                  rows={3}
                  className={inputCls}
                  placeholder="Thanks for your business."
                  value={formData.notes}
                  onChange={(e) => setField("notes", e.target.value)}
                />
              </Field>
              <Field label="Terms & conditions">
                <textarea
                  rows={3}
                  className={inputCls}
                  placeholder="Enter the terms and conditions of your business"
                  value={formData.terms}
                  onChange={(e) => setField("terms", e.target.value)}
                />
              </Field>
            </div>
          </Card>

          <Card title="Summary" className="h-fit">
            <div className="space-y-3 text-xs md:text-[12.5px]">
              <SummaryRow label="Subtotal" value={subtotal.toFixed(2)} />

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-1">
                  <span className="text-gray-600 dark:text-gray-300 whitespace-nowrap">
                    Discount
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    className="w-16 px-1.5 py-1 text-[11.5px] text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 tabular-nums"
                    value={formData.discount}
                    onChange={(e) => setField("discount", e.target.value)}
                  />
                  <div className="w-24">
                    <SearchableSelect
                      value={formData.discountType}
                      onChange={(val) => setField("discountType", val)}
                      options={[
                        { value: "percentage", label: "%" },
                        { value: "amount", label: primaryCurrency },
                      ]}
                      clearable={false}
                    />
                  </div>
                </div>
                <span className="font-medium text-red-600 dark:text-red-400 tabular-nums">
                  -{discountAmount.toFixed(2)}
                </span>
              </div>

              <SummaryRow
                label={taxLabel.replace(" %", "")}
                value={taxTotal.toFixed(2)}
              />

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-gray-600 dark:text-gray-300">
                    Adjustment
                  </span>
                  <input
                    type="number"
                    step="any"
                    className="w-20 px-1.5 py-1 text-[11.5px] text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 tabular-nums"
                    value={formData.adjustment}
                    onChange={(e) => setField("adjustment", e.target.value)}
                  />
                </div>
                <span className="font-medium text-gray-700 dark:text-gray-300 tabular-nums">
                  {num(formData.adjustment).toFixed(2)}
                </span>
              </div>

              <div className="border-t border-gray-200 dark:border-gray-700 pt-3 mt-1 flex items-baseline justify-between">
                <span className="text-xs font-semibold text-gray-800 dark:text-gray-100">
                  Total ({primaryCurrency})
                </span>
                <span className="text-lg font-bold text-gray-800 dark:text-gray-50 tabular-nums">
                  {finalTotal.toFixed(2)}
                </span>
              </div>
            </div>
          </Card>
        </div>

        {/* ---- Preferences note ---- */}
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200/80 dark:border-green-800/60 text-xs text-gray-600 dark:text-gray-300">
          <Settings
            size={13}
            className="text-green-600 dark:text-green-400 shrink-0"
          />
          <p>
            Invoices are created as{" "}
            <span className="font-medium text-gray-800 dark:text-gray-100">
              drafts
            </span>{" "}
            per your recurring invoice preferences.
          </p>
        </div>

        {/* ---- Footer ---- */}
        <div className="sticky bottom-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-gradient-to-t from-gray-50 dark:from-gray-900 via-gray-50/95 dark:via-gray-900/95 to-transparent">
          <div className="flex items-center justify-end gap-2 pt-2 flex-wrap">
            <button
              type="button"
              onClick={() => navigate(LIST_PATH)}
              className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {submitting && <Loader2 size={14} className="animate-spin" />}
              {isEdit ? "Save changes" : "Create profile"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default RecurringInvoiceForm;
