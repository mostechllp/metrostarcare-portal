// src/admin/pages/accounts/PurchaseOrderForm.jsx
import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useParams, Link, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  addPurchaseOrder,
  updatePurchaseOrder,
  fetchPurchaseOrderById,
  fetchPurchaseOrderFormOptions,
  uploadPurchaseOrderAttachments,
  deletePurchaseOrderAttachment,
  fetchPurchaseOrderNumberSettings,
  updatePurchaseOrderNumberSettings,
  clearError,
  clearSelectedOrder,
} from "../../../store/slices/accounts/purchaseOrdersSlice";
import {
  X,
  Plus,
  Trash2,
  Search,
  Upload,
  Settings,
  ChevronRight,
  Loader2,
  Paperclip,
  Info,
  FileText,
} from "lucide-react";
import { inputCls } from "../ui";
import SearchableSelect from "../../../../components/common/SearchableSelect";
import DateInput from "../../../components/common/DateInput";
import TransactionNumberSettingsModal from "../common/TransactionNumberSettingsModal";

const toOptions = (arr = []) =>
  (arr || []).map((v) => (typeof v === "string" ? { value: v, label: v } : v));

const computeTotals = (
  items = [],
  discount = 0,
  discountType = "percentage",
  taxType = "TDS",
  taxRate = 0,
  adjustment = 0
) => {
  const subTotal = items.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const discVal = Number(discount) || 0;
  const discountAmount =
    discountType === "percentage" ? subTotal * (discVal / 100) : discVal;
  const afterDiscount = Math.max(0, subTotal - discountAmount);
  const rate = Number(taxRate) || 0;
  const taxAmount = afterDiscount * (rate / 100);
  const signedTax = taxType === "TCS" ? taxAmount : -taxAmount;
  const total = afterDiscount + signedTax + (Number(adjustment) || 0);
  return { subTotal, discountAmount, taxAmount, total };
};

const numberInputCls =
  "w-full px-2 py-1.5 !text-[12.5px] !text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition tabular-nums " +
  "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";

const emptyItem = (defaultCurrency = "INR") => ({
  id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  itemId: null,
  name: "",
  description: "",
  account: "",
  quantity: 1,
  rate: 0,
  discount: 0,
  amount: 0,
  currency: defaultCurrency,
  customer: "",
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

const PurchaseOrderForm = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const fileInputRef = useRef(null);

  const location = useLocation();
  const sourceDocument = location.state?.sourceDocument || null;

  const [attachmentId, setAttachmentId] = useState(sourceDocument?.id || null);
  const [attachmentMeta, setAttachmentMeta] = useState(sourceDocument);

  const clearAttachment = () => {
    setAttachmentId(null);
    setAttachmentMeta(null);
  };

  const formOptions = useSelector((state) => state.purchaseOrders.formOptions);
  const storeSelected = useSelector(
    (state) => state.purchaseOrders.selectedOrder
  );
  const listOrder = useSelector((state) =>
    state.purchaseOrders.orders?.find((o) => String(o.id) === String(id))
  );
  const existingOrder =
    isEdit && storeSelected && String(storeSelected.id) === String(id)
      ? storeSelected
      : listOrder;

  const numberSettings = useSelector(
    (state) => state.purchaseOrders.numberSettings
  );
  const detailLoading = useSelector(
    (state) => state.purchaseOrders.detailLoading
  );
  const submitting = useSelector((state) => state.purchaseOrders.submitting);
  const sliceError = useSelector((state) => state.purchaseOrders.error);

  const {
    vendors = [],
    items: itemCatalog = [],
    accounts = [],
    paymentTerms = [],
    shipmentPreferences = [],
    taxTypes = ["TDS", "TCS"],
    currencies = ["INR"],
    nextPoNumber = "",
    defaultCurrency = "INR",
    defaultPaymentTerms = "Due on receipt",
    loaded: optionsLoaded = false,
  } = formOptions || {};

  const [isNumberSettingsOpen, setIsNumberSettingsOpen] = useState(false);
  const [localError, setLocalError] = useState(null);
  const [newAttachments, setNewAttachments] = useState([]);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState(null);

  const today = new Date().toISOString().split("T")[0];

  const [formData, setFormData] = useState(() => ({
    orderNumber: "",
    vendor: "",
    vendorId: null,
    referenceNumber: "",
    date: today,
    deliveryDate: "",
    paymentTerms: defaultPaymentTerms || "Due on receipt",
    deliveryAddress: "",
    shipmentPreference: "",
    notes: "",
    termsAndConditions: "Payment is due immediately upon receipt.",
    items: [emptyItem(defaultCurrency || "INR")],
    discount: 0,
    discountType: "percentage",
    taxType: "TDS",
    taxName: "",
    taxRate: 0,
    adjustment: 0,
    status: "Draft",
    currency: defaultCurrency || "INR",
  }));

  useEffect(() => {
    if (!optionsLoaded) {
      dispatch(fetchPurchaseOrderFormOptions());
    }
    dispatch(fetchPurchaseOrderNumberSettings());
  }, [dispatch, optionsLoaded]);

  useEffect(() => {
    if (isEdit) {
      dispatch(fetchPurchaseOrderById(id));
    }
    return () => {
      dispatch(clearSelectedOrder());
    };
  }, [dispatch, id, isEdit]);

  useEffect(() => {
    if (!isEdit && optionsLoaded) {
      setFormData((prev) => ({
        ...prev,
        orderNumber: prev.orderNumber || nextPoNumber || "",
        currency: prev.currency || defaultCurrency || "INR",
        paymentTerms:
          prev.paymentTerms || defaultPaymentTerms || "Due on receipt",
      }));
    }
  }, [isEdit, optionsLoaded, nextPoNumber, defaultCurrency, defaultPaymentTerms]);

  useEffect(() => {
    if (!isEdit || !existingOrder) return;
    const hydratedItems = existingOrder.items?.length
      ? existingOrder.items.map((it, idx) => {
          const matchedCatalogItem = itemCatalog.find(
            (c) => c.label === it.name || c.name === it.name
          );
          return {
            id: it.id ?? `item-${idx}`,
            itemId: it.itemId || matchedCatalogItem?.value || null,
            name: it.name || "",
            description: it.description || "",
            account: it.account || "",
            quantity: Number(it.quantity) || 0,
            rate: Number(it.rate) || 0,
            discount: Number(it.discount) || 0,
            amount: Number(it.amount) || 0,
            currency: it.currency || existingOrder.currency || defaultCurrency,
            customer: it.customer || "",
          };
        })
      : [emptyItem(defaultCurrency)];

    setFormData({
      orderNumber: existingOrder.orderNumber || "",
      vendor: existingOrder.vendor || "",
      vendorId: existingOrder.vendorId ?? null,
      referenceNumber: existingOrder.referenceNumber || "",
      date: existingOrder.date || today,
      deliveryDate: existingOrder.deliveryDate || "",
      paymentTerms:
        existingOrder.paymentTerms || defaultPaymentTerms || "Due on receipt",
      deliveryAddress: existingOrder.deliveryAddress || "",
      shipmentPreference: existingOrder.shipmentPreference || "",
      notes: existingOrder.notes || "",
      termsAndConditions:
        existingOrder.termsAndConditions ||
        "Payment is due immediately upon receipt.",
      items: hydratedItems,
      discount: Number(existingOrder.discount) || 0,
      discountType: existingOrder.discountType || "percentage",
      taxType: existingOrder.taxType || "TDS",
      taxName: existingOrder.taxName || "",
      taxRate: Number(existingOrder.taxRate) || 0,
      adjustment: Number(existingOrder.adjustment) || 0,
      status: existingOrder.status || "Draft",
      currency: existingOrder.currency || defaultCurrency || "INR",
    });
  }, [isEdit, existingOrder, today, defaultCurrency, defaultPaymentTerms, itemCatalog]);

  useEffect(() => {
    if (!sliceError) return;
    const t = setTimeout(() => dispatch(clearError()), 5000);
    return () => clearTimeout(t);
  }, [sliceError, dispatch]);

  const vendorOptions = useMemo(() => toOptions(vendors), [vendors]);
  const accountOptions = useMemo(() => {
    const opts = toOptions(accounts);
    return opts.length
      ? opts
      : [
          { value: "Inventory", label: "Inventory" },
          { value: "Office Supplies", label: "Office Supplies" },
          { value: "Cost of Goods Sold", label: "Cost of Goods Sold" },
        ];
  }, [accounts]);
  const paymentTermOptions = useMemo(() => {
    const opts = toOptions(paymentTerms);
    return opts.length
      ? opts
      : [
          { value: "Due on receipt", label: "Due on receipt" },
          { value: "Net 15", label: "Net 15" },
          { value: "Net 30", label: "Net 30" },
        ];
  }, [paymentTerms]);
  const shipmentPreferenceOptions = useMemo(
    () => toOptions(shipmentPreferences),
    [shipmentPreferences]
  );

  /**
   * Normalize the PO item catalog into the shape SearchableSelect + auto-fill
   * expects. Your API returns cost_price / purchase_description /
   * purchase_account / cost_currency; we expose `rate`, `description`,
   * `account`, `currency` so `handleItemSelect` can prefill in one shot —
   * same shape BillForm uses.
   */
 const itemOptions = useMemo(
  () =>
    (itemCatalog || []).map((it) => ({
      ...it,
      value: it.value ?? it.id,
      label: it.label ?? it.name ?? "",
      rate: Number(it.rate ?? it.cost_price ?? it.selling_price ?? 0) || 0,
      description: it.description ?? it.purchase_description ?? "",
      account: it.account ?? it.purchase_account ?? "",
      currency: it.currency ?? it.cost_currency ?? defaultCurrency,
    })),
  [itemCatalog, defaultCurrency]
);

  const currencyOptions = useMemo(() => {
    const raw = Array.isArray(currencies) ? currencies : [];
    if (!raw.length) return [{ value: defaultCurrency, label: defaultCurrency }];
    return raw.map((c) => (typeof c === "string" ? { value: c, label: c } : c));
  }, [currencies, defaultCurrency]);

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

  const recomputeItemAmount = (item) => {
    const qty = Number(item.quantity) || 0;
    const rate = Number(item.rate) || 0;
    const disc = Number(item.discount) || 0;
    return qty * rate * (1 - disc / 100);
  };

  const handleItemChange = (index, field, value) => {
    const next = formData.items.map((item, i) =>
      i === index ? { ...item } : item
    );
    next[index][field] = value;
    if (["quantity", "rate", "discount"].includes(field)) {
      next[index].amount = recomputeItemAmount(next[index]);
    }
    setField("items", next);
  };

  /**
   * Picking an item from the catalog prefills rate / description / account /
   * currency. Matches BillForm's `handleItemSelect`: only overwrite fields
   * that are still empty so we don't clobber anything the user typed by hand
   * *before* selecting — but rate is always taken from the catalog when it's
   * a fresh pick, because that's the whole point of selecting from the
   * catalog.
   */
  const handleItemSelect = (index, val) => {
  // Accept either a raw value or an option object from SearchableSelect
  const rawValue =
    val && typeof val === "object" && "value" in val ? val.value : val;
  const match = itemOptions.find(
    (it) => String(it.value) === String(rawValue)
  );

  setFormData((prev) => {
    const items = [...prev.items];
    if (match) {
      const current = items[index] || {};
      const updated = {
        ...current,
        itemId: match.value,
        name: match.label,
        rate: Number(match.rate) || 0,
        description:
          match.description || current.description || "",
        account: match.account || current.account || "",
        currency: match.currency || prev.currency,
        quantity: Number(current.quantity) || 1,
      };
      updated.amount = recomputeItemAmount(updated);
      items[index] = updated;
    } else {
      items[index] = { ...items[index], itemId: null, name: "" };
    }
    return { ...prev, items };
  });
};

  const addItemRow = () =>
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, emptyItem(prev.currency || defaultCurrency)],
    }));

  const removeItemRow = (index) =>
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));

  const { subTotal, discountAmount, taxAmount, total } = computeTotals(
    formData.items,
    formData.discount,
    formData.discountType,
    formData.taxType,
    formData.taxRate,
    formData.adjustment
  );

  const handleFilesSelected = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setNewAttachments((prev) => [...prev, ...files].slice(0, 10));
    e.target.value = "";
  };

  const handleRemoveNewAttachment = (idx) => {
    setNewAttachments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleDeleteExistingAttachment = async (attachmentId) => {
    if (!id || !attachmentId) return;
    setDeletingAttachmentId(attachmentId);
    try {
      await dispatch(
        deletePurchaseOrderAttachment({ purchaseOrderId: id, attachmentId })
      ).unwrap();
    } catch {
      /* error stored in slice */
    } finally {
      setDeletingAttachmentId(null);
    }
  };

  const handleSubmit = async (e, statusOverride) => {
    e?.preventDefault();
    setLocalError(null);

    if (!formData.vendor.trim()) {
      setLocalError("Vendor is required.");
      return;
    }

    const finalData = {
      ...formData,
      status: statusOverride || formData.status,
      total,
      subTotal,
      attachment_document_id: attachmentId,
    };

    try {
      let savedOrder;
      if (isEdit) {
        savedOrder = await dispatch(
          updatePurchaseOrder({ id, ...finalData })
        ).unwrap();
      } else {
        savedOrder = await dispatch(addPurchaseOrder(finalData)).unwrap();
      }

      if (newAttachments.length > 0 && savedOrder?.id) {
        await dispatch(
          uploadPurchaseOrderAttachments({
            purchaseOrderId: savedOrder.id,
            files: newAttachments,
          })
        ).unwrap();
      }

      navigate("/admin/accounts/purchases/purchase-orders");
    } catch (err) {
      setLocalError(
        typeof err === "string" ? err : err?.message || "Something went wrong."
      );
    }
  };

  const title = isEdit ? "Edit purchase order" : "New purchase order";
  const displayError = localError || sliceError;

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
              to="/admin/accounts/purchases/purchase-orders"
              className="hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
            >
              Purchase orders
            </Link>
            <ChevronRight size={11} className="text-gray-400" />
            <span className="text-gray-700 dark:text-gray-300 font-medium truncate">
              {id ? existingOrder?.orderNumber || "Edit" : "New"}
            </span>
          </nav>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            {title}
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {id
              ? "Update vendor, dates, and line items"
              : "Send a purchase order to a vendor for goods or services"}
          </p>
        </div>

        <button
          onClick={() => navigate("/admin/accounts/purchases/purchase-orders")}
          className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>

      {detailLoading && isEdit && !existingOrder ? (
        <Card className="py-16 px-6 flex items-center justify-center">
          <Loader2 size={26} className="animate-spin text-green-500" />
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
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

          {/* ---- Vendor & details ---- */}
          <Card
            title="Vendor & details"
            description="Who the order is for and its reference numbers"
          >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-6 gap-y-5">
              <div className="lg:col-span-2 space-y-4">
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

                <Field label="Delivery address" required>
                  <textarea
                    rows={3}
                    className={inputCls}
                    value={formData.deliveryAddress}
                    onChange={(e) =>
                      setField("deliveryAddress", e.target.value)
                    }
                  />
                </Field>
              </div>

              <div className="space-y-4">
                <Field label="Purchase order #" required>
                  <div className="relative">
                    <input
                      type="text"
                      className={`${inputCls} pr-10`}
                      value={formData.orderNumber}
                      onChange={(e) =>
                        setField("orderNumber", e.target.value)
                      }
                    />
                    <button
                      type="button"
                      onClick={() => setIsNumberSettingsOpen(true)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500 hover:text-green-700 transition-colors"
                      title="Configure Purchase Order Number"
                    >
                      <Settings size={16} />
                    </button>
                  </div>
                </Field>
                <Field label="Reference #">
                  <input
                    type="text"
                    className={inputCls}
                    value={formData.referenceNumber}
                    onChange={(e) =>
                      setField("referenceNumber", e.target.value)
                    }
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Date">
                    <DateInput
                      value={formData.date}
                      onChange={(val) => setField("date", val)}
                    />
                  </Field>
                  <Field label="Delivery date">
                    <DateInput
                      value={formData.deliveryDate}
                      onChange={(val) => setField("deliveryDate", val)}
                    />
                  </Field>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-5 mt-5 pt-5 border-t border-gray-200 dark:border-gray-700">
              <Field label="Payment terms">
                <SearchableSelect
                  options={paymentTermOptions}
                  value={formData.paymentTerms}
                  onChange={(val) => setField("paymentTerms", val)}
                  placeholder="Select payment terms…"
                />
              </Field>
              <Field label="Shipment preference">
                <SearchableSelect
                  options={shipmentPreferenceOptions}
                  value={formData.shipmentPreference}
                  onChange={(val) => setField("shipmentPreference", val)}
                  placeholder="Choose the shipment preference"
                />
              </Field>
            </div>
          </Card>

          {/* ---- Line items (BillForm-style) ---- */}
          <Card
            title="Line items"
            description="What is being ordered"
            action={
              <button
                type="button"
                className="text-xs md:text-[12px] font-medium text-gray-600 dark:text-gray-300 hover:text-green-600 dark:hover:text-green-400 transition-colors inline-flex items-center gap-1"
              >
                <Plus size={12} /> Bulk actions
              </button>
            }
            className="!py-0"
          >
            <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
              <table className="w-full min-w-[1000px] border-collapse text-xs md:text-[12.5px]">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
                    <th className="text-center text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 w-10">
                      #
                    </th>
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
                    <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3 w-28">
                      Currency
                    </th>
                    <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3 w-24">
                      Disc %
                    </th>
                    <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3 w-28">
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
                              e.target.value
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
                          placeholder="Select account…"
                        />
                      </td>

                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min="0"
                          className={numberInputCls}
                          value={item.quantity}
                          onChange={(e) =>
                            handleItemChange(
                              index,
                              "quantity",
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
                          value={item.currency || formData.currency}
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
                          className={numberInputCls}
                          value={item.discount}
                          onChange={(e) =>
                            handleItemChange(
                              index,
                              "discount",
                              Number(e.target.value)
                            )
                          }
                        />
                      </td>

                      <td className="text-right py-3 px-3 font-medium text-gray-800 dark:text-gray-100 tabular-nums">
                        {Number(item.amount).toFixed(2)}
                      </td>

                      <td className="py-3 text-center">
                        <button
                          type="button"
                          onClick={() => removeItemRow(index)}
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
                onClick={addItemRow}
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
                <Field label="Notes">
                  <textarea
                    rows={3}
                    className={inputCls}
                    placeholder="Will be displayed on purchase order"
                    value={formData.notes}
                    onChange={(e) => setField("notes", e.target.value)}
                  />
                </Field>
                <Field label="Terms & conditions">
                  <textarea
                    rows={3}
                    className={inputCls}
                    placeholder="Enter the terms and conditions of your business"
                    value={formData.termsAndConditions}
                    onChange={(e) =>
                      setField("termsAndConditions", e.target.value)
                    }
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
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 border border-dashed border-gray-300 dark:border-gray-600 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                  >
                    <Upload size={13} /> Upload file
                  </button>
                  <p className="text-[11px] text-gray-500 mt-2">
                    Up to 10 files, 10 MB each.
                  </p>

                  {(existingOrder?.attachments?.length > 0 ||
                    newAttachments.length > 0) && (
                    <ul className="mt-2 space-y-1.5">
                      {(existingOrder?.attachments || []).map((att, idx) => (
                        <li
                          key={att.id ?? `att-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-700/40 text-xs text-gray-700 dark:text-gray-200"
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Paperclip
                              size={12}
                              className="shrink-0 text-gray-400"
                            />
                            <span className="truncate">
                              {att.name ||
                                att.file_name ||
                                `Attachment ${idx + 1}`}
                            </span>
                          </span>
                          {att.id && (
                            <button
                              type="button"
                              disabled={deletingAttachmentId === att.id}
                              onClick={() =>
                                handleDeleteExistingAttachment(att.id)
                              }
                              className="text-gray-400 hover:text-red-500 p-0.5 disabled:opacity-50"
                              aria-label="Delete attachment"
                            >
                              {deletingAttachmentId === att.id ? (
                                <Loader2 size={12} className="animate-spin" />
                              ) : (
                                <X size={13} />
                              )}
                            </button>
                          )}
                        </li>
                      ))}
                      {newAttachments.map((file, idx) => (
                        <li
                          key={`${file.name}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-green-50/70 dark:bg-green-900/20 text-xs text-gray-700 dark:text-gray-200"
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <Paperclip
                              size={12}
                              className="shrink-0 text-green-600"
                            />
                            <span className="truncate">{file.name}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveNewAttachment(idx)}
                            className="text-gray-400 hover:text-red-500 p-0.5"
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

            <Card title="Summary" className="h-fit">
              <div className="space-y-3 text-xs md:text-[12.5px]">
                <SummaryRow label="Subtotal" value={subTotal.toFixed(2)} />

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-gray-600 dark:text-gray-300">
                      Discount
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.discount}
                      onChange={(e) => setField("discount", e.target.value)}
                      className="w-16 px-1.5 py-1 text-[11.5px] text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 tabular-nums"
                      placeholder="0"
                    />
                    <span className="text-[11.5px] text-gray-500">%</span>
                  </div>
                  <span className="font-medium text-gray-700 dark:text-gray-300 tabular-nums">
                    -{discountAmount.toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    {(taxTypes?.length ? taxTypes : ["TDS", "TCS"]).map((t) => (
                      <label
                        key={t}
                        className="inline-flex items-center gap-1 text-[11.5px] text-gray-600 dark:text-gray-300 cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="taxType"
                          checked={formData.taxType === t}
                          onChange={() => setField("taxType", t)}
                          className="text-green-500 focus:ring-green-400 border-gray-300"
                        />{" "}
                        {t}
                      </label>
                    ))}
                    <div className="inline-flex items-center gap-1">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        value={formData.taxRate}
                        onChange={(e) => setField("taxRate", e.target.value)}
                        placeholder="0"
                        className="w-16 text-[11.5px] text-right px-1.5 py-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-700 dark:text-gray-200 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 tabular-nums"
                      />
                      <span className="text-[11.5px] text-gray-500">%</span>
                    </div>
                  </div>
                  <span className="font-medium text-gray-700 dark:text-gray-300 tabular-nums">
                    {formData.taxType === "TCS" ? "+" : "-"}
                    {taxAmount.toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-gray-600 dark:text-gray-300">
                      Adjustment
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.adjustment}
                      onChange={(e) => setField("adjustment", e.target.value)}
                      className="w-20 px-1.5 py-1 text-[11.5px] text-right bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 tabular-nums"
                      placeholder="0.00"
                    />
                  </div>
                  <span className="font-medium text-gray-700 dark:text-gray-300 tabular-nums">
                    {(Number(formData.adjustment) || 0).toFixed(2)}
                  </span>
                </div>

                <div className="border-t border-gray-200 dark:border-gray-700 pt-3 mt-1 flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-gray-800 dark:text-gray-100">
                    Total ({formData.currency})
                  </span>
                  <span className="text-lg font-bold text-gray-800 dark:text-gray-50 tabular-nums">
                    {total.toFixed(2)}
                  </span>
                </div>
              </div>
            </Card>
          </div>

          {/* ---- Source document chip (when arriving from Documents page) ---- */}
          {attachmentMeta && (
            <div className="flex items-center gap-2 rounded-lg border border-gray-200 p-3">
              <FileText size={16} className="text-red-500" />
              <span className="text-sm truncate flex-1">
                {attachmentMeta.name}
              </span>
              <a
                href={attachmentMeta.url}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-blue-600"
              >
                View
              </a>
              <button type="button" onClick={clearAttachment}>
                <X size={14} />
              </button>
            </div>
          )}

          {/* ---- Footer ---- */}
          <div className="sticky bottom-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-gradient-to-t from-gray-50 dark:from-gray-900 via-gray-50/95 dark:via-gray-900/95 to-transparent">
            <div className="flex items-center justify-end gap-2 pt-2 flex-wrap">
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  navigate("/admin/accounts/purchases/purchase-orders")
                }
                className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={(e) => handleSubmit(e, "Draft")}
                className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50"
              >
                {submitting ? "Saving…" : "Save as draft"}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50"
              >
                {submitting ? "Saving…" : isEdit ? "Save changes" : "Save & Issue"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Reusable Number Settings Modal */}
      <TransactionNumberSettingsModal
        isOpen={isNumberSettingsOpen}
        onClose={() => setIsNumberSettingsOpen(false)}
        title="Configure Purchase Order Number Preferences"
        initialData={{
          autoGenerate: numberSettings?.auto_generate ?? true,
          prefix: numberSettings?.prefix ?? "PO-",
          nextNumber: numberSettings?.next_number ?? "00001",
          restartFiscalYear: numberSettings?.restart_fiscal_year ?? false,
        }}
        onSave={(data) => {
          dispatch(updatePurchaseOrderNumberSettings(data));
        }}
      />
    </div>
  );
};

export default PurchaseOrderForm;