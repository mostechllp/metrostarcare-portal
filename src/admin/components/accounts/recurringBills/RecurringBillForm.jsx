// src/admin/pages/accounts/RecurringBillForm.jsx
import { useState, useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  addRecurringBill,
  updateRecurringBill,
  fetchRecurringBillById,
  fetchRecurringBillFormOptions,
  clearError,
  clearSelectedBill,
} from "../../../store/slices/accounts/recurringBillsSlice";
import { X, Plus, Trash2, Search, GripVertical, Info, Loader2 } from "lucide-react";
import { inputCls } from "../ui";
import SearchableSelect from "../../../../components/common/SearchableSelect";

const toOptions = (arr = []) =>
  (arr || []).map((v) =>
    typeof v === "string" ? { value: v, label: v } : v
  );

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
        {description && (
          <p className="text-xs text-gray-500 mt-0.5">{description}</p>
        )}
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

const RecurringBillForm = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const isEdit = Boolean(id);

  const formOptions = useSelector((state) => state.recurringBills.formOptions);
  const storeSelected = useSelector((state) => state.recurringBills.selectedBill);
  const listBill = useSelector((state) =>
    state.recurringBills.recurringBills?.find((b) => String(b.id) === String(id))
  );
  const existingBill =
    isEdit && storeSelected && String(storeSelected.id) === String(id)
      ? storeSelected
      : listBill;

  const detailLoading = useSelector((state) => state.recurringBills.detailLoading);
  const submitting = useSelector((state) => state.recurringBills.submitting);
  const sliceError = useSelector((state) => state.recurringBills.error);

  const {
    vendors = [],
    items: itemCatalog = [],
    accounts = [],
    accountsPayable = [],
    repeatEvery = ["Day", "Week", "Month", "Year"],
    paymentTerms = [],
    defaultCurrency = "INR",
    defaultAccountsPayable = "Accounts Payable",
    defaultPaymentTerms = "Due on Receipt",
    loaded: optionsLoaded = false,
  } = formOptions || {};

  const [localError, setLocalError] = useState(null);
  const today = new Date().toISOString().split("T")[0];

  const [formData, setFormData] = useState(() => ({
    profileName: "",
    vendor: "",
    vendorId: null,
    repeatEvery: "Week",
    startOn: today,
    endsOn: "",
    neverExpires: true,
    accountsPayable: defaultAccountsPayable || "Accounts Payable",
    paymentTerms: defaultPaymentTerms || "Due on Receipt",
    status: "Active",
    currency: defaultCurrency || "INR",
    items: [
      { id: "item-0", name: "", account: "", quantity: 1, rate: 0, amount: 0 },
    ],
    subTotal: 0,
    total: 0,
    notes: "",
  }));

  useEffect(() => {
    if (!optionsLoaded) {
      dispatch(fetchRecurringBillFormOptions());
    }
  }, [dispatch, optionsLoaded]);

  useEffect(() => {
    if (isEdit) {
      dispatch(fetchRecurringBillById(id));
    }
    return () => {
      dispatch(clearSelectedBill());
    };
  }, [dispatch, id, isEdit]);

  useEffect(() => {
    if (!isEdit && optionsLoaded) {
      setFormData((prev) => ({
        ...prev,
        currency: prev.currency || defaultCurrency || "INR",
        accountsPayable: prev.accountsPayable || defaultAccountsPayable || "Accounts Payable",
        paymentTerms: prev.paymentTerms || defaultPaymentTerms || "Due on Receipt",
      }));
    }
  }, [isEdit, optionsLoaded, defaultCurrency, defaultAccountsPayable, defaultPaymentTerms]);

  useEffect(() => {
    if (!isEdit || !existingBill) return;
    const hydratedItems = existingBill.items?.length
      ? existingBill.items.map((it, idx) => ({
          id: it.id ?? `item-${idx}`,
          name: it.name || "",
          account: it.account || "",
          quantity: Number(it.quantity) || 0,
          rate: Number(it.rate) || 0,
          amount: Number(it.amount) || 0,
        }))
      : [
          { id: Date.now().toString(), name: "", account: "", quantity: 1, rate: 0, amount: 0 },
        ];
    const calcTotal = hydratedItems.reduce((s, i) => s + (Number(i.amount) || 0), 0);

    setFormData({
      profileName: existingBill.profileName || "",
      vendor: existingBill.vendor || "",
      vendorId: existingBill.vendorId ?? null,
      repeatEvery: existingBill.repeatEvery || "Week",
      startOn: existingBill.startOn || today,
      endsOn: existingBill.endsOn || "",
      neverExpires: existingBill.neverExpires ?? true,
      accountsPayable: existingBill.accountsPayable || defaultAccountsPayable || "Accounts Payable",
      paymentTerms: existingBill.paymentTerms || defaultPaymentTerms || "Due on Receipt",
      status: existingBill.status || "Active",
      currency: existingBill.currency || defaultCurrency || "INR",
      items: hydratedItems,
      subTotal: existingBill.subTotal ?? calcTotal,
      total: existingBill.total ?? calcTotal,
      notes: existingBill.notes || "",
    });
  }, [isEdit, existingBill, today, defaultCurrency, defaultAccountsPayable, defaultPaymentTerms]);

  useEffect(() => {
    if (!sliceError) return;
    const t = setTimeout(() => dispatch(clearError()), 5000);
    return () => clearTimeout(t);
  }, [sliceError, dispatch]);

  const vendorOptions = useMemo(() => toOptions(vendors), [vendors]);
  const accountOptions = useMemo(() => toOptions(accounts), [accounts]);
  const accountsPayableOptions = useMemo(() => {
    const opts = toOptions(accountsPayable);
    return opts.length ? opts : [{ value: "Accounts Payable", label: "Accounts Payable" }];
  }, [accountsPayable]);
  const paymentTermOptions = useMemo(() => {
    const opts = toOptions(paymentTerms);
    return opts.length ? opts : [
      { value: "Due on Receipt", label: "Due on receipt" },
      { value: "Net 15", label: "Net 15" },
      { value: "Net 30", label: "Net 30" },
    ];
  }, [paymentTerms]);
  const repeatOptions = useMemo(() => {
    const opts = toOptions(repeatEvery);
    return opts.length ? opts : [
      { value: "Day", label: "Day" },
      { value: "Week", label: "Week" },
      { value: "Month", label: "Month" },
      { value: "Year", label: "Year" },
    ];
  }, [repeatEvery]);

  const selectedVendorValue = useMemo(() => {
    if (formData.vendorId != null) return formData.vendorId;
    const byLabel = vendorOptions.find((v) => v.label === formData.vendor);
    return byLabel ? byLabel.value : formData.vendor;
  }, [formData.vendorId, formData.vendor, vendorOptions]);

  const handleVendorSelect = (val) => {
    const match = vendorOptions.find((v) => String(v.value) === String(val));
    setFormData((prev) => ({
      ...prev,
      vendorId: match ? match.value : null,
      vendor: match ? match.label : val || "",
    }));
  };

  const setField = (key, value) =>
    setFormData((prev) => ({ ...prev, [key]: value }));

  const handleItemChange = (index, field, value) => {
    const next = formData.items.map((item, i) => (i === index ? { ...item } : item));
    next[index][field] = value;

    if (field === "name") {
      const catalogMatch = itemCatalog.find(
        (it) => String(it.label).toLowerCase() === String(value).toLowerCase()
      );
      if (catalogMatch) {
        if (!next[index].rate && catalogMatch.rate) next[index].rate = catalogMatch.rate;
        if (!next[index].account && catalogMatch.account) next[index].account = catalogMatch.account;
      }
    }

    if (["quantity", "rate", "name"].includes(field)) {
      const qty = Number(next[index].quantity) || 0;
      const rate = Number(next[index].rate) || 0;
      next[index].amount = qty * rate;
    }

    const newTotal = next.reduce((s, i) => s + (Number(i.amount) || 0), 0);
    setFormData((prev) => ({
      ...prev,
      items: next,
      subTotal: newTotal,
      total: newTotal,
    }));
  };

  const addItemRow = () =>
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { id: Date.now().toString(), name: "", account: "", quantity: 1, rate: 0, amount: 0 },
      ],
    }));

  const removeItemRow = (index) => {
    const next = formData.items.filter((_, i) => i !== index);
    const newTotal = next.reduce((s, i) => s + (Number(i.amount) || 0), 0);
    setFormData((prev) => ({
      ...prev,
      items: next,
      subTotal: newTotal,
      total: newTotal,
    }));
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setLocalError(null);

    if (!formData.vendor.trim()) {
      setLocalError("Vendor is required.");
      return;
    }
    if (!formData.profileName.trim()) {
      setLocalError("Profile name is required.");
      return;
    }

    const payload = {
      ...formData,
      endsOn: formData.neverExpires ? "" : formData.endsOn,
    };

    try {
      if (isEdit) await dispatch(updateRecurringBill({ id, ...payload })).unwrap();
      else await dispatch(addRecurringBill(payload)).unwrap();
      navigate("/admin/accounts/purchases/recurring-bills");
    } catch (err) {
      setLocalError(typeof err === "string" ? err : err?.message || "Something went wrong.");
    }
  };

  const title = isEdit ? "Edit recurring bill" : "New recurring bill";
  const displayError = localError || sliceError;

  return (
    <div className="w-full overflow-x-hidden pb-24">
      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-start mb-4 md:mb-6 gap-3">
        <div className="min-w-0">
          <p className="text-[11px] text-gray-500 uppercase tracking-wider mb-1">
            Purchases · Recurring bills
          </p>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            {title}
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {id
              ? "Update schedule, vendor, and line items"
              : "Set a schedule to auto-generate bills for a vendor"}
          </p>
        </div>

        <button
          onClick={() => navigate("/admin/accounts/purchases/recurring-bills")}
          className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>

      {detailLoading && isEdit && !existingBill ? (
        <Card className="py-16 px-6 flex items-center justify-center">
          <Loader2 size={26} className="animate-spin text-green-500" />
        </Card>
      ) : (
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* ---- Error banner ---- */}
        {displayError && (
          <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/60 text-xs md:text-[12.5px] text-red-700 dark:text-red-300">
            <Info size={14} className="mt-0.5 shrink-0" />
            <span className="flex-1">{String(displayError)}</span>
            <button
              type="button"
              onClick={() => {
                setLocalError(null);
                dispatch(clearError());
              }}
              aria-label="Dismiss"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {/* ---- Vendor & schedule ---- */}
        <Card title="Vendor & schedule" description="Who is billed and how often">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-6 gap-y-5">
            <div className="lg:col-span-3">
              <Field label="Vendor" required>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <SearchableSelect
                      options={vendorOptions}
                      value={selectedVendorValue}
                      onChange={handleVendorSelect}
                      placeholder="Select a vendor…"
                    />
                  </div>
                  <button
                    type="button"
                    className="px-3 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                  >
                    <Search size={14} />
                  </button>
                </div>
              </Field>
            </div>

            <Field label="Profile name" required>
              <input
                type="text"
                className={inputCls}
                value={formData.profileName}
                onChange={(e) => setField("profileName", e.target.value)}
                placeholder="e.g. Weekly maintenance"
              />
            </Field>

            <Field label="Repeat every" required>
              <select
                className={inputCls}
                value={formData.repeatEvery}
                onChange={(e) => setField("repeatEvery", e.target.value)}
              >
                {repeatOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Start on" required>
              <input
                type="date"
                className={inputCls}
                value={formData.startOn}
                onChange={(e) => setField("startOn", e.target.value)}
              />
            </Field>

            <Field label="Ends on">
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  className={`${inputCls} flex-1`}
                  value={formData.endsOn}
                  onChange={(e) => setField("endsOn", e.target.value)}
                  disabled={formData.neverExpires}
                />
                <label className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300 cursor-pointer whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={formData.neverExpires}
                    onChange={(e) => setField("neverExpires", e.target.checked)}
                    className="rounded border-gray-300 dark:border-gray-600 text-green-500 focus:ring-green-400"
                  />
                  Never
                </label>
              </div>
            </Field>

            <Field label="Accounts payable">
              <select
                className={inputCls}
                value={formData.accountsPayable}
                onChange={(e) => setField("accountsPayable", e.target.value)}
              >
                {accountsPayableOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Payment terms">
              <select
                className={inputCls}
                value={formData.paymentTerms}
                onChange={(e) => setField("paymentTerms", e.target.value)}
              >
                {paymentTermOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </Card>

        {/* ---- Line items ---- */}
        <Card
          title="Line items"
          description="What each generated bill will contain"
          className="!py-0"
        >
          <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
            <table className="w-full min-w-[800px] border-collapse text-xs md:text-[12.5px]">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
                  <th className="w-8 py-2.5" />
                  <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3">
                    Item
                  </th>
                  <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3 w-36">
                    Account
                  </th>
                  <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3 w-24">
                    Qty
                  </th>
                  <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3 w-28">
                    Rate
                  </th>
                  <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3 w-28">
                    Amount
                  </th>
                  <th className="w-8 py-2.5" />
                </tr>
              </thead>

              <tbody>
                {formData.items.map((item, index) => (
                  <tr
                    key={item.id}
                    className="align-top group border-b border-gray-200 dark:border-gray-700"
                  >
                    <td className="py-3 text-gray-300 dark:text-gray-600">
                      <GripVertical size={12} className="mx-auto" />
                    </td>

                    <td className="py-3 px-3">
                      <input
                        type="text"
                        list="recurring-bill-item-catalog"
                        placeholder="Item name"
                        className="w-full px-2 py-1.5 text-xs md:text-[12.5px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition font-medium"
                        value={item.name}
                        onChange={(e) =>
                          handleItemChange(index, "name", e.target.value)
                        }
                      />
                    </td>

                    <td className="py-3 px-3">
                      <select
                        className="w-full px-2 py-1.5 text-xs md:text-[12.5px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition"
                        value={item.account}
                        onChange={(e) =>
                          handleItemChange(index, "account", e.target.value)
                        }
                      >
                        <option value="">Select</option>
                        {accountOptions.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>

                    {["quantity", "rate"].map((key) => (
                      <td key={key} className="py-3 px-3">
                        <input
                          type="number"
                          className="w-full px-2 py-1.5 text-xs md:text-[12.5px] text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition tabular-nums"
                          value={item[key]}
                          onChange={(e) =>
                            handleItemChange(index, key, e.target.value)
                          }
                        />
                      </td>
                    ))}

                    <td className="text-right py-3 px-3 font-medium text-gray-800 dark:text-gray-100 tabular-nums">
                      {Number(item.amount).toFixed(2)}
                    </td>

                    <td className="py-3 text-center">
                      <button
                        type="button"
                        onClick={() => removeItemRow(index)}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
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

          <div className="pt-3 pb-5">
            <button
              type="button"
              onClick={addItemRow}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
            >
              <Plus size={13} /> Add row
            </button>
          </div>
        </Card>

        {/* ---- Notes & summary ---- */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title="Notes">
            <Field label="Internal notes">
              <textarea
                rows={4}
                className={inputCls}
                placeholder="Will not be shown in the PDF"
                value={formData.notes}
                onChange={(e) => setField("notes", e.target.value)}
              />
            </Field>
          </Card>

          <Card title="Summary" className="h-fit">
            <div className="space-y-3 text-xs md:text-[12.5px]">
              <SummaryRow label="Subtotal" value={formData.subTotal.toFixed(2)} />
              <div className="border-t border-gray-200 dark:border-gray-700 pt-3 mt-1 flex items-baseline justify-between">
                <span className="text-xs font-semibold text-gray-800 dark:text-gray-100">
                  Total
                </span>
                <span className="text-lg font-bold text-gray-800 dark:text-gray-50 tabular-nums">
                  {formData.currency || "INR"} {formData.total.toFixed(2)}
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
              disabled={submitting}
              onClick={() => navigate("/admin/accounts/purchases/recurring-bills")}
              className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50"
            >
              {submitting ? "Saving…" : isEdit ? "Save changes" : "Create profile"}
            </button>
          </div>
        </div>

        {itemCatalog.length > 0 && (
          <datalist id="recurring-bill-item-catalog">
            {itemCatalog.map((it) => (
              <option key={it.value ?? it.label} value={it.label} />
            ))}
          </datalist>
        )}
      </form>
      )}
    </div>
  );
};

export default RecurringBillForm;