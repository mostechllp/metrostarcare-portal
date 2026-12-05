// src/admin/pages/accounts/CreditNoteForm.jsx
import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  createCreditNote,
  updateCreditNote,
  fetchCreditNoteById,
  fetchCreditNoteFormOptions,
  fetchCustomerDetails,
  fetchNumberPreferences,
  updateNumberPreferences,
  clearCustomerDetails,
} from "../../../store/slices/accounts/creditNotesSlice";
import { X, Plus, Trash2, Settings, Loader2 } from "lucide-react";
import { inputCls } from "../ui";
import SearchableSelect from "../../../../components/common/SearchableSelect";
import DateInput from "../../common/DateInput";
import TransactionNumberSettingsModal from "../common/TransactionNumberSettingsModal";
import { showToast } from "../../../components/common/Toast";

/* ---------- helpers ---------- */

const getTaxLabel = (currency) => {
  switch (currency) {
    case "INR":
      return "GST %";
    case "AED":
    case "SAR":
      return "VAT %";
    case "USD":
    case "EUR":
    case "GBP":
      return "Tax %";
    default:
      return "Tax %";
  }
};

const emptyItem = (currency = "INR", account = "") => ({
  id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  itemId: null,
  name: "",
  description: "",
  account,
  qty: 1,
  rate: 0,
  currency,
  tax: 0,
});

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

const CreditNoteForm = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();

  const selectedNote = useSelector((s) => s.creditNotes.selectedNote);
  const formOptions = useSelector((s) => s.creditNotes.formOptions);
  const customerDetails = useSelector((s) => s.creditNotes.customerDetails);
  const numberPreferences = useSelector((s) => s.creditNotes.numberPreferences);
  const submitting = useSelector((s) => s.creditNotes.submitting);
  const optionsLoading = useSelector((s) => s.creditNotes.optionsLoading);
  const error = useSelector((s) => s.creditNotes.error);

  const [isNumberSettingsOpen, setIsNumberSettingsOpen] = useState(false);

  const [formData, setFormData] = useState({
    creditNoteNumber: "",
    customerId: "",
    customerName: "",
    date: new Date().toISOString().split("T")[0],
    reference: "",
    status: "Draft",
    currency: "INR",
    subject: "",
    salesperson: "",
    notes: "",
    terms: "",
    discount: 0,
    discountType: "percentage",
    adjustment: 0,
    items: [emptyItem("INR", "")],
  });

  /* ---- load options, customers, number prefs ---- */
  useEffect(() => {
    dispatch(fetchCreditNoteFormOptions());
    dispatch(fetchNumberPreferences());
    return () => dispatch(clearCustomerDetails());
  }, [dispatch]);

  /* ---- fetch existing note on edit ---- */
  useEffect(() => {
    if (id) dispatch(fetchCreditNoteById(id));
  }, [dispatch, id]);

  /* ---- hydrate from existing note ---- */
  useEffect(() => {
  if (id && selectedNote && String(selectedNote.id) === String(id)) {
      setFormData({
        creditNoteNumber: selectedNote.creditNoteNumber || "",
        customerId: selectedNote.customerId ?? "",
        customerName: selectedNote.customerName || "",
        date: selectedNote.date || new Date().toISOString().split("T")[0],
        reference: selectedNote.reference || "",
        status: selectedNote.status || "Draft",
        currency: selectedNote.currency || "INR",
        subject: selectedNote.subject || "",
        salesperson: selectedNote.salesperson || "",
        notes: selectedNote.notes || "",
        terms: selectedNote.terms || "",
        discount: Number(selectedNote.discount) || 0,
        discountType: selectedNote.discountType || "percentage",
        adjustment: Number(selectedNote.adjustment) || 0,
        items:
          selectedNote.items && selectedNote.items.length
            ? selectedNote.items.map((it) => ({
                id: it.id || emptyItem().id,
                itemId: it.itemId ?? it.item_id ?? null,
                name: it.name || "",
                description: it.description || "",
                account: it.account || "",
                qty: Number(it.qty) || 1,
                rate: Number(it.rate) || 0,
                currency: it.currency || "INR",
                tax: Number(it.tax) || 0,
              }))
            : [emptyItem()],
      });
    }
  }, [id, selectedNote]);

  /* ---- hydrate defaults for new form ---- */
 useEffect(() => {
  if (id || !formOptions.loaded) return;
  const d = formOptions.defaults || {};
  const defaultAccount =
    d.item_account ??
    formOptions.accounts?.[0]?.value ??
    formOptions.accounts?.[0] ??
    "";
  const defaultCurrency =
    d.currency ?? formOptions.default_currency ?? "INR";

  setFormData((prev) => ({
    ...prev,
    creditNoteNumber:
      prev.creditNoteNumber || formOptions.next_credit_note_number || "",
    currency: prev.currency || defaultCurrency,
    notes: prev.notes || d.customer_notes || formOptions.default_notes || "",
    terms:
      prev.terms ||
      d.terms_and_conditions ||
      formOptions.default_terms ||
      "",
    discountType:
      d.discount_type === "percent"
        ? "percentage"
        : d.discount_type || prev.discountType,
    items:
      prev.items.length === 1 && !prev.items[0].account
        ? [
            {
              ...prev.items[0],
              account: defaultAccount,
              currency: defaultCurrency,
            },
          ]
        : prev.items,
  }));
}, [formOptions.loaded, id]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- fetch customer details when customerId changes ---- */
  useEffect(() => {
    if (formData.customerId)
      dispatch(fetchCustomerDetails(formData.customerId));
  }, [dispatch, formData.customerId]);

  /* ---- sync customer name + base currency from customerDetails ---- */
  useEffect(() => {
    if (!customerDetails) return;
    setFormData((prev) => ({
      ...prev,
      customerName: prev.customerName || customerDetails.name || "",
      currency: prev.currency || customerDetails.baseCurrency || "INR",
    }));
  }, [customerDetails]);

  const setField = (key, value) =>
    setFormData((prev) => ({ ...prev, [key]: value }));

  /* ---- option lists from API ---- */
  const customerOptions = useMemo(
    () =>
      (formOptions.customers || []).map((c) => ({
        value: c.value,
        label: c.label,
      })),
    [formOptions.customers],
  );
  const currencyOptions = useMemo(
    () =>
      (formOptions.currencies || ["INR"]).map((c) => ({ value: c, label: c })),
    [formOptions.currencies],
  );
  const accountOptions = useMemo(
    () =>
      (formOptions.accounts || []).map((a) =>
        typeof a === "string"
          ? { value: a, label: a }
          : { value: a.value ?? a.id, label: a.label ?? a.name ?? a.value },
      ),
    [formOptions.accounts],
  );
  const salespersonOptions = useMemo(
    () =>
      (formOptions.salespersons || []).map((s) =>
        typeof s === "string"
          ? { value: s, label: s }
          : { value: s.value ?? s.id, label: s.label ?? s.name ?? s.value },
      ),
    [formOptions.salespersons],
  );
  const discountTypeOptions = useMemo(
    () => [
      { value: "percentage", label: "%" },
      { value: "amount", label: formData.currency || "INR" },
    ],
    [formData.currency],
  );

  const itemOptions = useMemo(
  () =>
    (formOptions.items || []).map((it) =>
      typeof it === "string"
        ? { value: it, label: it }
        : {
            value: it.value ?? it.id,
            label: it.label ?? it.name ?? "",
            rate: Number(it.rate ?? it.selling_price ?? 0),
            description: it.description ?? it.sales_description ?? "",
            currency: it.currency ?? it.selling_currency ?? "INR",
            account: it.account ?? it.sales_account ?? "",
            tax: Number(it.tax ?? 0),
          }
    ),
  [formOptions.items]
);

  /* ---- customer change ---- */
  const handleCustomerChange = (customerId) => {
    const match = (formOptions.customers || []).find(
      (c) => String(c.value) === String(customerId),
    );
    setFormData((prev) => ({
      ...prev,
      customerId,
      customerName: match?.label || prev.customerName,
      currency: match?.baseCurrency || prev.currency,
    }));
  };

  /* ---- line item handlers ---- */
  const handleItemChange = (index, field, value) => {
    const next = [...formData.items];
    next[index] = { ...next[index], [field]: value };
    setFormData((prev) => ({ ...prev, items: next }));
  };
  const handleItemSelect = (index, val) => {
  const match = itemOptions.find((it) => String(it.value) === String(val));
  setFormData((prev) => {
    const items = [...prev.items];
    items[index] = match
      ? {
          ...items[index],
          itemId: match.value,
          name: match.label,
          rate: Number(match.rate) || 0,
          description: match.description || items[index].description || "",
          currency: match.currency || items[index].currency || prev.currency,
          account: match.account || items[index].account,
          tax: Number(match.tax) || 0,
        }
      : { ...items[index], itemId: null, name: "" };
    return { ...prev, items };
  });
};
  const addItem = () => {
    const account = accountOptions[0]?.value || "";
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, emptyItem(prev.currency, account)],
    }));
  };
  const removeItem = (index) =>
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));

  /* ---- totals ---- */
  const subtotal = formData.items.reduce(
    (a, i) => a + (Number(i.qty) || 0) * (Number(i.rate) || 0),
    0,
  );
  const taxTotal = formData.items.reduce(
    (a, i) =>
      a +
      (Number(i.qty) || 0) *
        (Number(i.rate) || 0) *
        ((Number(i.tax) || 0) / 100),
    0,
  );
  const discountAmount =
    formData.discountType === "percentage"
      ? subtotal * ((Number(formData.discount) || 0) / 100)
      : Number(formData.discount) || 0;
  const finalTotal =
    subtotal + taxTotal - discountAmount + (Number(formData.adjustment) || 0);

  const primaryCurrency =
    formData.items[0]?.currency || formData.currency || "INR";
  const taxLabel = getTaxLabel(primaryCurrency);

  /* ---- submit ---- */
  const handleSubmit = async (e, overrideStatus) => {
    e?.preventDefault();
    const status = overrideStatus || formData.status || "Draft";
    const payload = {
      ...formData,
      status,
      subtotal,
      taxTotal,
      total: finalTotal,
      creditsRemaining: finalTotal,
    };
    const action = id
      ? updateCreditNote({ id, ...payload })
      : createCreditNote(payload);
    const res = await dispatch(action);
    if ((id ? updateCreditNote : createCreditNote).fulfilled.match(res)) {
      showToast(id ? "Credit note updated" : "Credit note created", "success");
      navigate("/admin/accounts/sales/credit-notes");
    } else {
      showToast(res.payload || "Save failed", "error");
    }
  };

  const title = id ? "Edit credit note" : "New credit note";

  return (
    <div className="w-full overflow-x-hidden pb-24">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-start mb-4 md:mb-6 gap-3">
        <div className="min-w-0">
          <p className="text-[11px] text-gray-500 uppercase tracking-wider mb-1">
            Sales · Credit notes
          </p>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            {title}
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {id
              ? "Update credit note details"
              : "Issue a credit note for a return, refund, or adjustment"}
          </p>
        </div>
        <button
          onClick={() => navigate("/admin/accounts/sales/credit-notes")}
          className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>

      {error && (
        <div className="mb-4 px-4 py-2 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {optionsLoading ? (
        <div className="py-16 text-center">
          <Loader2 size={22} className="animate-spin mx-auto text-gray-400" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Customer & meta */}
          <Card
            title="Customer & details"
            description="Who the credit note is for"
          >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-6 gap-y-5">
              <div className="lg:col-span-2 space-y-4">
                <Field label="Customer" required>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <SearchableSelect
                        value={formData.customerId}
                        onChange={handleCustomerChange}
                        options={customerOptions}
                        placeholder="Select or add a customer…"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigate("/admin/accounts/sales/customers/new")
                      }
                      className="px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors whitespace-nowrap"
                    >
                      + New
                    </button>
                  </div>
                  {customerDetails && (
                    <p className="text-[11px] text-gray-500 mt-1">
                      Unused credits:{" "}
                      <span className="font-medium text-gray-700 dark:text-gray-300">
                        {customerDetails.baseCurrency}{" "}
                        {Number(customerDetails.unusedCredits || 0).toFixed(2)}
                      </span>
                    </p>
                  )}
                </Field>

                <Field label="Subject">
                  <textarea
                    rows={2}
                    className={inputCls}
                    placeholder="Let your customer know what this credit note is for"
                    value={formData.subject}
                    onChange={(e) => setField("subject", e.target.value)}
                  />
                </Field>
              </div>

              <div className="space-y-4">
                <Field label="Credit note #" required>
                  <div className="relative">
                    <input
                      type="text"
                      className={`${inputCls} pr-10`}
                      value={formData.creditNoteNumber}
                      onChange={(e) =>
                        setField("creditNoteNumber", e.target.value)
                      }
                    />
                    <button
                      type="button"
                      onClick={() => setIsNumberSettingsOpen(true)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500 hover:text-green-700 transition-colors"
                      title="Configure Credit Note Number"
                    >
                      <Settings size={16} />
                    </button>
                  </div>
                </Field>
                <Field label="Reference #">
                  <input
                    type="text"
                    className={inputCls}
                    value={formData.reference}
                    onChange={(e) => setField("reference", e.target.value)}
                  />
                </Field>
                <Field label="Credit note date" required>
                  <DateInput
                    value={formData.date}
                    onChange={(val) => setField("date", val)}
                    placeholder="dd/mm/yyyy"
                  />
                </Field>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-5 mt-5 pt-5 border-t border-gray-200 dark:border-gray-700">
              <Field label="Currency">
                <SearchableSelect
                  value={formData.currency}
                  onChange={(val) => setField("currency", val)}
                  options={currencyOptions}
                  clearable={false}
                />
              </Field>
              <Field label="Salesperson">
                <SearchableSelect
                  value={formData.salesperson}
                  onChange={(val) => setField("salesperson", val)}
                  options={salespersonOptions}
                  placeholder="Select salesperson"
                />
              </Field>
              <Field label="Status">
                <SearchableSelect
                  value={formData.status}
                  onChange={(val) => setField("status", val)}
                  options={[
                    { value: "Draft", label: "Draft" },
                    { value: "Open", label: "Open" },
                    { value: "Closed", label: "Closed" },
                    { value: "Void", label: "Void" },
                  ]}
                  clearable={false}
                />
              </Field>
            </div>
          </Card>

          {/* Line items */}
          <Card
            title="Line items"
            description="Items being credited"
            className="!py-0"
          >
            <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
              <table className="w-full min-w-[950px] border-collapse text-xs md:text-[12.5px]">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
                    <th className="text-center text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 w-10">
                      #
                    </th>
                    <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3">
                      Item
                    </th>
                    <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3 w-40">
                      Account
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
                          options={itemOptions}
                          placeholder="Select item…"
                        />
                        <input
                          type="text"
                          placeholder="Description (optional)"
                          className="w-full mt-1 px-2 py-1 text-[11.5px] bg-transparent border border-transparent hover:border-gray-200 dark:hover:border-gray-600 focus:border-green-400 focus:bg-white dark:focus:bg-gray-900 rounded-md text-gray-600 dark:text-gray-300 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 transition"
                          value={item.description}
                          onChange={(e) =>
                            handleItemChange(
                              index,
                              "description",
                              e.target.value,
                            )
                          }
                        />
                      </td>

                      <td className="py-3 px-3">
                        <SearchableSelect
                          value={item.account}
                          onChange={(val) =>
                            handleItemChange(index, "account", val)
                          }
                          options={accountOptions}
                          placeholder="Account"
                          clearable={false}
                        />
                      </td>

                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min="0"
                          className="w-full px-2 py-1.5 text-xs md:text-[12.5px] text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition tabular-nums"
                          value={item.qty}
                          onChange={(e) =>
                            handleItemChange(
                              index,
                              "qty",
                              Number(e.target.value),
                            )
                          }
                        />
                      </td>

                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min="0"
                          className="w-full px-2 py-1.5 text-xs md:text-[12.5px] text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition tabular-nums"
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
                          options={currencyOptions}
                          clearable={false}
                        />
                      </td>

                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min="0"
                          className="w-full px-2 py-1.5 text-xs md:text-[12.5px] text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition tabular-nums"
                          value={item.tax}
                          onChange={(e) =>
                            handleItemChange(
                              index,
                              "tax",
                              Number(e.target.value),
                            )
                          }
                        />
                      </td>

                      <td className="text-right py-3 px-3 font-medium text-gray-800 dark:text-gray-100 tabular-nums">
                        {(Number(item.qty) * Number(item.rate)).toFixed(2)}
                      </td>

                      <td className="py-3 text-center">
                        <button
                          type="button"
                          onClick={() => removeItem(index)}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                          title="Remove line"
                          aria-label="Remove line"
                          disabled={formData.items.length === 1}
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

          {/* Notes & totals */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Notes & terms">
              <div className="space-y-4">
                <Field label="Customer notes">
                  <textarea
                    rows={3}
                    className={inputCls}
                    placeholder="Will be displayed on the credit note"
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
                      className="w-16 px-1.5 py-1 text-[11.5px] text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 tabular-nums"
                      value={formData.discount}
                      onChange={(e) =>
                        setField("discount", Number(e.target.value))
                      }
                    />
                    <div className="w-24">
                      <SearchableSelect
                        value={formData.discountType}
                        onChange={(val) => setField("discountType", val)}
                        options={discountTypeOptions}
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
                      className="w-20 px-1.5 py-1 text-[11.5px] text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 tabular-nums"
                      value={formData.adjustment}
                      onChange={(e) =>
                        setField("adjustment", Number(e.target.value))
                      }
                    />
                  </div>
                  <span className="font-medium text-gray-700 dark:text-gray-300 tabular-nums">
                    {Number(formData.adjustment || 0).toFixed(2)}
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

          {/* Footer */}
          <div className="sticky bottom-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-gradient-to-t from-gray-50 dark:from-gray-900 via-gray-50/95 dark:via-gray-900/95 to-transparent">
            <div className="flex items-center justify-end gap-2 pt-2 flex-wrap">
              <button
                type="button"
                onClick={() => navigate("/admin/accounts/sales/credit-notes")}
                className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={(e) => handleSubmit(e, "Open")}
                disabled={submitting}
                className="inline-flex items-center gap-2 px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
              >
                {submitting && <Loader2 size={13} className="animate-spin" />}
                Save &amp; open
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-60"
              >
                {submitting && <Loader2 size={13} className="animate-spin" />}
                {id ? "Save changes" : "Save as draft"}
              </button>
            </div>
          </div>
        </form>
      )}

      <TransactionNumberSettingsModal
        isOpen={isNumberSettingsOpen}
        onClose={() => setIsNumberSettingsOpen(false)}
        title="Configure Credit Note Number Preferences"
        initialData={{
          autoGenerate: numberPreferences.autoGenerate ?? true,
          prefix: numberPreferences.prefix ?? "CN-",
          nextNumber: numberPreferences.nextNumber ?? "000001",
          restartFiscalYear: numberPreferences.restartFiscalYear ?? false,
        }}
        onSave={async (data) => {
          const res = await dispatch(updateNumberPreferences(data));
          if (updateNumberPreferences.fulfilled.match(res)) {
            showToast("Number preferences saved", "success");
            if (res.payload.nextNumber)
              setField("creditNoteNumber", res.payload.nextNumber);
            setIsNumberSettingsOpen(false);
          } else {
            showToast(res.payload || "Failed to save preferences", "error");
          }
        }}
      />
    </div>
  );
};

export default CreditNoteForm;
