// src/admin/pages/accounts/DeliveryChallanForm.jsx
import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  createChallan,
  updateChallan,
  fetchChallanById,
  fetchChallanFormOptions,
  clearSelectedChallan,
} from "../../../store/slices/accounts/deliveryChallansSlice";
import {
  X,
  ChevronRight,
  Plus,
  Trash2,
  Settings,
  Loader2,
} from "lucide-react";
import { inputCls } from "../ui";
import SearchableSelect from "../../../../components/common/SearchableSelect";
import DateInput from "../../common/DateInput";
import TransactionNumberSettingsModal from "../common/TransactionNumberSettingsModal";

/* ---------- helpers ---------- */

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

const numberInputCls =
  "w-full px-2 py-1.5 !text-[12.5px] !text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition tabular-nums " +
  "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

const emptyItem = (defaultCurrency = "INR") => ({
  id: `item-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  itemId: null,
  name: "",
  description: "",
  qty: 1,
  rate: 0,
  currency: defaultCurrency,
  tax: 0,
});

/**
 * Split a transaction number like "DC-5486" into prefix + numeric suffix.
 */
const splitTransactionNumber = (full, fallbackPrefix = "DC-") => {
  if (!full || typeof full !== "string") {
    return { prefix: fallbackPrefix, nextNumber: "" };
  }
  const match = full.match(/^(.*?)(\d+)$/);
  if (!match) return { prefix: full, nextNumber: "" };
  return { prefix: match[1] || fallbackPrefix, nextNumber: match[2] };
};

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

const DeliveryChallanForm = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const isEdit = Boolean(id);

  const formOptions = useSelector((s) => s.deliveryChallans.formOptions);
  const selectedChallan = useSelector(
    (s) => s.deliveryChallans.selectedChallan
  );
  const submitting = useSelector((s) => s.deliveryChallans.submitting);
  const loading = useSelector((s) => s.deliveryChallans.loading);

  const [isNumberSettingsOpen, setIsNumberSettingsOpen] = useState(false);
  const [initialized, setInitialized] = useState(false);

  /* --- number settings (mirrors the quote form) --- */
  const [numberSettings, setNumberSettings] = useState({
    autoGenerate: true,
    prefix: "DC-",
    nextNumber: "",
    restartFiscalYear: false,
  });

  // Currencies come from API; never a hardcoded mock list
  const currencies = useMemo(() => {
    const raw = formOptions.currencies;
    if (!Array.isArray(raw) || raw.length === 0) {
      return [{ value: "INR", label: "INR" }];
    }
    return raw.map((c) =>
      typeof c === "string" ? { value: c, label: c } : c
    );
  }, [formOptions.currencies]);

  const defaultCurrency = currencies[0]?.value || "INR";

  const [formData, setFormData] = useState({
    challanNumber: "",
    customerId: null,
    customerName: "",
    date: todayISO(),
    challanType: "Job work",
    status: "draft",
    currency: defaultCurrency,
    subject: "",
    notes: "",
    terms: "",
    items: [emptyItem(defaultCurrency)],
  });

  const setField = (key, value) =>
    setFormData((prev) => ({ ...prev, [key]: value }));

  /* ---- clear stale detail when entering "new" ---- */
  useEffect(() => {
    if (!isEdit) dispatch(clearSelectedChallan());
  }, [dispatch, isEdit]);

  /* ---- load form options ---- */
  useEffect(() => {
    if (!formOptions.loaded) dispatch(fetchChallanFormOptions());
  }, [dispatch, formOptions.loaded]);

  /* ---- load existing challan for edit ---- */
  useEffect(() => {
    setInitialized(false);
    if (isEdit) dispatch(fetchChallanById(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, id, isEdit]);

  /* ---- seed numberSettings from API next_challan_number (new mode) ---- */
  useEffect(() => {
    if (isEdit) return;
    if (!formOptions.loaded) return;
    const next = formOptions.next_challan_number;
    if (!next) return;
    const { prefix, nextNumber } = splitTransactionNumber(next, "DC-");
    setNumberSettings((prev) => ({
      ...prev,
      prefix: prefix || prev.prefix,
      nextNumber: nextNumber || prev.nextNumber,
    }));
  }, [isEdit, formOptions.loaded, formOptions.next_challan_number]);

  /* ---- derive the auto-generated number ---- */
  const computedChallanNumber = useMemo(() => {
    if (!numberSettings.autoGenerate) return "";
    return `${numberSettings.prefix || ""}${numberSettings.nextNumber || ""}`;
  }, [numberSettings]);

  /* ---- keep formData.challanNumber in sync while auto-generate is ON ---- */
  useEffect(() => {
    if (isEdit) return;
    if (numberSettings.autoGenerate && computedChallanNumber) {
      setFormData((prev) =>
        prev.challanNumber === computedChallanNumber
          ? prev
          : { ...prev, challanNumber: computedChallanNumber }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [computedChallanNumber, numberSettings.autoGenerate, isEdit]);

  /* ---- hydrate form once data is ready ---- */
  useEffect(() => {
    if (!formOptions.loaded) return;

    if (isEdit) {
      if (!selectedChallan || String(selectedChallan.id) !== String(id)) return;
      if (initialized) return;
      setFormData({
        challanNumber: selectedChallan.challanNumber || "",
        customerId: selectedChallan.customerId ?? null,
        customerName: selectedChallan.customerName || "",
        date: selectedChallan.date || todayISO(),
        challanType: selectedChallan.challanType || "Job work",
        status: (selectedChallan.status || "Draft").toLowerCase(),
        currency:
          selectedChallan.currency ||
          selectedChallan.items?.[0]?.currency ||
          defaultCurrency,
        subject: selectedChallan.subject || "",
        notes: selectedChallan.notes ?? formOptions.default_notes ?? "",
        terms: selectedChallan.terms ?? formOptions.default_terms ?? "",
        items:
          selectedChallan.items && selectedChallan.items.length > 0
            ? selectedChallan.items.map((it, i) => ({
                id: it.id ?? `item-${Date.now()}-${i}`,
                itemId: it.itemId ?? null,
                name: it.name || "",
                description: it.description || "",
                qty: Number(it.qty) || 0,
                rate: Number(it.rate) || 0,
                currency: it.currency || defaultCurrency,
                tax: Number(it.tax) || 0,
              }))
            : [emptyItem(defaultCurrency)],
      });
      const { prefix, nextNumber } = splitTransactionNumber(
        selectedChallan.challanNumber || "",
        "DC-"
      );
      setNumberSettings((prev) => ({
        ...prev,
        prefix: prefix || prev.prefix,
        nextNumber: nextNumber || prev.nextNumber,
      }));
      setInitialized(true);
    } else {
      setFormData((prev) => ({
        ...prev,
        challanType:
          prev.challanType || formOptions.challan_types?.[0] || "Job work",
        currency: prev.currency || defaultCurrency,
        notes: prev.notes || formOptions.default_notes || "",
        terms: prev.terms || formOptions.default_terms || "",
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formOptions.loaded, isEdit, id, selectedChallan, initialized, defaultCurrency]);

  /* ---- calculations ---- */
  const subtotal = useMemo(
    () =>
      formData.items.reduce(
        (a, i) => a + (Number(i.qty) || 0) * (Number(i.rate) || 0),
        0
      ),
    [formData.items]
  );
  const taxTotal = useMemo(
    () =>
      formData.items.reduce(
        (a, i) =>
          a +
          (Number(i.qty) || 0) *
            (Number(i.rate) || 0) *
            ((Number(i.tax) || 0) / 100),
        0
      ),
    [formData.items]
  );
  const finalTotal = subtotal + taxTotal;

  const primaryCurrency =
    formData.items[0]?.currency || formData.currency || defaultCurrency;
  const taxLabel = getTaxLabel(primaryCurrency);

  /* ---- item handlers ---- */

  // item select now works exactly like the quote form: takes option.value,
  // resolves against formOptions.items (which carry rate/description/currency/tax)
  const handleItemSelect = (index, val) => {
    const match = formOptions.items.find(
      (it) => String(it.value ?? it.id ?? it.name) === String(val)
    );
    setFormData((prev) => {
      const items = [...prev.items];
      items[index] = match
        ? {
            ...items[index],
            itemId: match.value ?? match.id ?? null,
            name: match.label ?? match.name ?? "",
            rate: Number(match.rate ?? match.selling_price) || 0,
            description:
              match.description ??
              match.sales_description ??
              items[index].description ??
              "",
            currency:
              match.currency ??
              match.selling_currency ??
              prev.currency ??
              defaultCurrency,
            tax: Number(match.tax ?? match.gst_rate) || 0,
          }
        : { ...items[index], itemId: null, name: "" };
      return { ...prev, items };
    });
  };

  const handleItemChange = (index, field, value) => {
    const next = [...formData.items];
    next[index] = { ...next[index], [field]: value };
    setField("items", next);
  };

  const addItem = () =>
    setField("items", [
      ...formData.items,
      emptyItem(formData.currency || defaultCurrency),
    ]);

  const removeItem = (index) =>
    setField(
      "items",
      formData.items.filter((_, i) => i !== index)
    );

  /* ---- submit ---- */
  const handleSubmit = async (e, statusOverride) => {
    e?.preventDefault();
    if (submitting) return;

    const cust = formOptions.customers.find(
      (c) =>
        c.display_name === formData.customerName ||
        c.company_name === formData.customerName ||
        String(c.id) === String(formData.customerId)
    );
    const customerId = formData.customerId ?? cust?.id ?? null;

    if (!customerId) {
      // eslint-disable-next-line no-alert
      alert("Please select a customer.");
      return;
    }

    const payload = {
      ...formData,
      customerId,
      status: statusOverride || formData.status || "draft",
      subtotal,
      taxTotal,
      total: finalTotal,
    };

    let res;
    if (isEdit) res = await dispatch(updateChallan({ id, ...payload }));
    else res = await dispatch(createChallan(payload));

    const ok =
      createChallan.fulfilled.match(res) ||
      updateChallan.fulfilled.match(res);
    if (ok) navigate("/admin/accounts/sales/challans");
  };

  const title = isEdit ? "Edit delivery challan" : "New delivery challan";

  /* ---- options ---- */
  const customerOptions = formOptions.customers.map((c) => ({
    value: c.display_name || c.company_name,
    label: c.display_name || c.company_name,
  }));

  const challanTypeOptions = (formOptions.challan_types || []).map((t) => ({
    value: t,
    label: t,
  }));

  // ✅ items mapped the same way the quote form does — value + label
  const itemOptions = useMemo(
    () =>
      (formOptions.items || []).map((it) =>
        typeof it === "string"
          ? { value: it, label: it }
          : {
              value: it.id ?? it.value ?? it.name,
              label: it.name ?? it.label,
            }
      ),
    [formOptions.items]
  );

  /* ---- loading state for edit ---- */
  const challanError = useSelector((s) => s.deliveryChallans.error);
  if (isEdit && !initialized) {
    return (
      <div className="w-full px-4 py-16 text-center text-gray-500">
        {challanError
          ? typeof challanError === "string"
            ? challanError
            : "Failed to load challan"
          : "Loading challan…"}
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
              to="/admin/accounts/sales/challans"
              className="hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
            >
              Delivery challans
            </Link>
            <ChevronRight size={11} className="text-gray-400" />
            <span className="text-gray-700 dark:text-gray-300 font-medium truncate">
              {isEdit ? formData.challanNumber || "Edit" : "New"}
            </span>
          </nav>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            {title}
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {isEdit
              ? "Update delivery details and items"
              : "Create a challan to accompany goods in transit"}
          </p>
        </div>

        <button
          onClick={() => navigate("/admin/accounts/sales/challans")}
          className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>

      <form onSubmit={(e) => handleSubmit(e)} className="space-y-4">
        {/* ---- Customer & meta ---- */}
        <Card
          title="Customer & details"
          description="Who the goods are being delivered to"
        >
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-6 gap-y-5">
            <div className="lg:col-span-2 space-y-4">
              <Field label="Customer" required>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <SearchableSelect
                      value={formData.customerName}
                      onChange={(val) => {
                        const cust = formOptions.customers.find(
                          (c) =>
                            c.display_name === val || c.company_name === val
                        );
                        setFormData((prev) => ({
                          ...prev,
                          customerName: val,
                          customerId: cust?.id ?? prev.customerId,
                          currency: cust?.base_currency ?? prev.currency,
                        }));
                      }}
                      options={customerOptions}
                      placeholder="Select customer…"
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
              </Field>

              <Field label="Subject">
                <textarea
                  rows={2}
                  className={inputCls}
                  placeholder="Let your customer know what this challan is for"
                  value={formData.subject}
                  onChange={(e) => setField("subject", e.target.value)}
                />
              </Field>
            </div>

            <div className="space-y-4">
              <Field label="Challan #" required>
                <div className="relative">
                  <input
                    type="text"
                    className={`${inputCls} pr-10`}
                    value={formData.challanNumber}
                    onChange={(e) =>
                      setField("challanNumber", e.target.value)
                    }
                    placeholder="DC-000001"
                  />
                  <button
                    type="button"
                    onClick={() => setIsNumberSettingsOpen(true)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500 hover:text-green-700 transition-colors"
                    title="Configure Challan Number"
                  >
                    <Settings size={16} />
                  </button>
                </div>
              </Field>
              <Field label="Challan date" required>
                <DateInput
                  value={formData.date}
                  onChange={(val) => setField("date", val)}
                  placeholder="dd/mm/yyyy"
                />
              </Field>
              <Field label="Challan type">
                <SearchableSelect
                  value={formData.challanType}
                  onChange={(val) => setField("challanType", val)}
                  options={challanTypeOptions}
                  clearable={false}
                />
              </Field>
            </div>
          </div>
        </Card>

        {/* ---- Line items (Quote-style) ---- */}
        <Card
          title="Line items"
          description="Goods moving under this challan"
          className="!py-0"
        >
          <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
            <table className="w-full min-w-[900px] border-collapse text-xs md:text-[12.5px]">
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

                    {/* Item + description — same pattern as Quote */}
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
                            e.target.value
                          )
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
                          handleItemChange(
                            index,
                            "qty",
                            Number(e.target.value)
                          )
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
                            Number(e.target.value)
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
                          handleItemChange(
                            index,
                            "tax",
                            Number(e.target.value)
                          )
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
              <Plus size={13} /> Add line item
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
                  placeholder="Enter the terms and conditions"
                  value={formData.terms}
                  onChange={(e) => setField("terms", e.target.value)}
                />
              </Field>
            </div>
          </Card>

          <Card title="Summary" className="h-fit">
            <div className="space-y-3 text-xs md:text-[12.5px]">
              <SummaryRow label="Subtotal" value={subtotal.toFixed(2)} />
              <SummaryRow
                label={taxLabel.replace(" %", "")}
                value={taxTotal.toFixed(2)}
              />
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

        {/* ---- Footer ---- */}
        <div className="sticky bottom-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-gradient-to-t from-gray-50 dark:from-gray-900 via-gray-50/95 dark:via-gray-900/95 to-transparent">
          <div className="flex items-center justify-end gap-2 pt-2 flex-wrap">
            <button
              type="button"
              onClick={() => navigate("/admin/accounts/sales/challans")}
              className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={(e) => handleSubmit(e, "open")}
              disabled={submitting}
              className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
            >
              Save &amp; send
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-60"
            >
              {submitting && <Loader2 size={13} className="animate-spin" />}
              {isEdit ? "Save changes" : "Save as draft"}
            </button>
          </div>
        </div>
      </form>

      {/* Number settings modal — same wiring as QuoteForm */}
      <TransactionNumberSettingsModal
        isOpen={isNumberSettingsOpen}
        onClose={() => setIsNumberSettingsOpen(false)}
        title="Configure Challan Number Preferences"
        initialData={numberSettings}
        onSave={(data) => {
          setNumberSettings(data);
          if (data.autoGenerate) {
            const generated = `${data.prefix || ""}${data.nextNumber || ""}`;
            setField("challanNumber", generated);
          } else {
            setField("challanNumber", "");
          }
        }}
      />
    </div>
  );
};

export default DeliveryChallanForm;