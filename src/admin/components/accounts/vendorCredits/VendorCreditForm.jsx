// src/admin/components/accounts/vendorCredits/VendorCreditForm.jsx
import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, useParams, Link, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  addVendorCredit,
  updateVendorCredit,
  fetchVendorCreditFormOptions,
  fetchVendorCreditById,
  clearSelectedCredit,
  deleteVendorCreditAttachment,
  fetchVendorCreditNumberSettings,
  updateVendorCreditNumberSettings,
} from "../../../store/slices/accounts/vendorCreditsSlice";
import {
  X,
  Plus,
  Trash2,
  Info,
  Upload,
  Settings,
  ChevronRight,
  Sparkles,
  Loader2,
  Paperclip,
  FileText,
} from "lucide-react";
import { inputCls } from "../ui";
import DateInput from "../../common/DateInput";
import SearchableSelect from "../../../../components/common/SearchableSelect";
import TransactionNumberSettingsModal from "../common/TransactionNumberSettingsModal";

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
    <span className="font-medium text-gray-900 dark:text-gray-100 tabular-nums">
      {value}
    </span>
  </div>
);

const computeTotals = ({
  items,
  discount,
  taxType,
  taxId,
  adjustment,
  tdsTaxes,
  tcsTaxes,
  fallbackTaxAmount = 0,
}) => {
  const subTotal = (items || []).reduce(
    (s, i) =>
      s +
      Math.max(0, Number(i.quantity) || 0) * Math.max(0, Number(i.rate) || 0),
    0,
  );
  const discPct = Math.min(100, Math.max(0, Number(discount) || 0));
  const discountAmount = (subTotal * discPct) / 100;
  const afterDiscount = Math.max(0, subTotal - discountAmount);

  const taxList = taxType === "TCS" ? tcsTaxes : tdsTaxes;
  let taxAmount = 0;
  if (taxId) {
    if (taxList?.length) {
      const selectedTax = taxList.find(
        (t) => String(t.value) === String(taxId),
      );
      const taxRate = Number(selectedTax?.rate) || 0;
      taxAmount = (afterDiscount * taxRate) / 100;
    } else {
      taxAmount = Math.abs(Number(fallbackTaxAmount) || 0);
    }
  }

  const adj = Number(adjustment) || 0;
  const signedTax = taxType === "TCS" ? taxAmount : -taxAmount;
  const total = Math.max(0, afterDiscount + signedTax + adj);

  return { subTotal, discountAmount, taxAmount, total };
};

/* ---------- page ---------- */

const VendorCreditForm = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const fileInputRef = useRef(null);

  const location = useLocation();
  const sourceDocument = location.state?.sourceDocument || null;

  const [attachmentId, setAttachmentId] = useState(sourceDocument?.id || null);
  const [attachmentMeta, setAttachmentMeta] = useState(sourceDocument);

  const clearAttachment = () => {
    setAttachmentId(null);
    setAttachmentMeta(null);
  };

  const {
    vendorCredits,
    selectedCredit,
    formOptions,
    detailLoading,
    optionsLoading,
    numberSettings: storeNumberSettings,
  } = useSelector((state) => state.vendorCredits);

  const existingCredit = useMemo(() => {
    if (!id) return null;
    if (selectedCredit && String(selectedCredit.id) === String(id)) {
      return selectedCredit;
    }
    return vendorCredits.find((c) => String(c.id) === String(id)) || null;
  }, [id, selectedCredit, vendorCredits]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [newAttachments, setNewAttachments] = useState([]);
  const [isNumberSettingsOpen, setIsNumberSettingsOpen] = useState(false);
  const [numberSettings, setNumberSettings] = useState({
    autoGenerate: true,
    prefix: "VC-",
    nextNumber: "000001",
    restartFiscalYear: false,
  });

  const [formData, setFormData] = useState({
    vendorId: "",
    vendor: "",
    creditNoteNumber: "",
    orderNumber: "",
    date: new Date().toISOString().split("T")[0],
    subject: "",
    accountsPayable: "Accounts Payable",
    currency: "INR",
    items: [
      {
        id: Date.now().toString(),
        itemId: null,
        name: "",
        description: "",
        account: "",
        quantity: 1,
        rate: 0,
        amount: 0,
      },
    ],
    subTotal: 0,
    discount: 0,
    discountAmount: 0,
    taxType: "TDS",
    taxId: "",
    taxAmount: 0,
    adjustment: 0,
    total: 0,
    notes: "",
    status: "Draft",
    attachments: [],
  });

  useEffect(() => {
    if (!formOptions.loaded) {
      dispatch(fetchVendorCreditFormOptions());
    }
    if (!id) {
      dispatch(fetchVendorCreditNumberSettings());
    }
  }, [dispatch, formOptions.loaded, id]);

  useEffect(() => {
    const src = storeNumberSettings || formOptions.numberSettings;
    if (src && !id) {
      setNumberSettings({
        autoGenerate: src.auto_generate ?? src.autoGenerate ?? true,
        prefix: src.prefix ?? "VC-",
        nextNumber: src.next_number ?? src.nextNumber ?? "000001",
        restartFiscalYear: Boolean(
          src.restart_fiscal_year ?? src.restartFiscalYear,
        ),
      });
    }
  }, [storeNumberSettings, formOptions.numberSettings, id]);

  useEffect(() => {
    if (id) {
      dispatch(fetchVendorCreditById(id));
    }
    return () => {
      dispatch(clearSelectedCredit());
    };
  }, [dispatch, id]);

  useEffect(() => {
    if (id || !formOptions.loaded) return;
    setFormData((prev) => ({
      ...prev,
      creditNoteNumber: prev.creditNoteNumber || formOptions.nextNumber || "",
      currency: prev.currency || formOptions.defaultCurrency || "INR",
      accountsPayable:
        prev.accountsPayable ||
        formOptions.accountsPayable?.[0]?.value ||
        "Accounts Payable",
    }));
  }, [id, formOptions]);

  useEffect(() => {
    if (!existingCredit) return;
    const hydratedItems = existingCredit.items?.length
      ? existingCredit.items.map((it, idx) => {
          const matchedCatalogItem = (formOptions.items || []).find(
            (c) => c.label === it.name || c.name === it.name,
          );
          return {
            ...it,
            id: it.id ?? `item-${idx}`,
            itemId: it.itemId || matchedCatalogItem?.value || null,
          };
        })
      : [
          {
            id: Date.now().toString(),
            itemId: null,
            name: "",
            description: "",
            account: "",
            quantity: 1,
            rate: 0,
            amount: 0,
          },
        ];

    setFormData({
      vendorId: existingCredit.vendorId ?? "",
      vendor: existingCredit.vendor || "",
      creditNoteNumber: existingCredit.creditNoteNumber || "",
      orderNumber: existingCredit.orderNumber || "",
      date: existingCredit.date || new Date().toISOString().split("T")[0],
      subject: existingCredit.subject || "",
      accountsPayable: existingCredit.accountsPayable || "Accounts Payable",
      currency: existingCredit.currency || "INR",
      items: hydratedItems,
      subTotal: existingCredit.subTotal ?? 0,
      discount: existingCredit.discount ?? 0,
      discountAmount: existingCredit.discountAmount ?? 0,
      taxType: existingCredit.taxType || "TDS",
      taxId: existingCredit.taxId ?? "",
      taxAmount: existingCredit.taxAmount ?? 0,
      adjustment: existingCredit.adjustment ?? 0,
      total: existingCredit.total ?? 0,
      notes: existingCredit.notes || "",
      status: existingCredit.status || "Draft",
      attachments: existingCredit.attachments || [],
    });
  }, [existingCredit, formOptions.items]);

  const recalcAndSet = (updater) => {
    setFormData((prev) => {
      const next =
        typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
      const clampedDiscount =
        next.discount === ""
          ? ""
          : Math.min(100, Math.max(0, Number(next.discount) || 0));
      const totals = computeTotals({
        items: next.items,
        discount: clampedDiscount,
        taxType: next.taxType,
        taxId: next.taxId,
        adjustment: next.adjustment,
        tdsTaxes: formOptions.tdsTaxes,
        tcsTaxes: formOptions.tcsTaxes,
        fallbackTaxAmount: prev.taxAmount,
      });
      return { ...next, discount: clampedDiscount, ...totals };
    });
  };

  const setField = (key, value) =>
    setFormData((prev) => ({ ...prev, [key]: value }));

  const computedCreditNumber = useMemo(() => {
    if (!numberSettings.autoGenerate) return "";
    const prefix = numberSettings.prefix || "";
    const n = numberSettings.nextNumber || "";
    return `${prefix}${n}`;
  }, [numberSettings]);

  useEffect(() => {
    if (id) return;
    if (numberSettings.autoGenerate && computedCreditNumber) {
      setField("creditNoteNumber", computedCreditNumber);
    }
  }, [computedCreditNumber, numberSettings.autoGenerate, id]);

  const handleVendorChange = (vendorId) => {
    const v = formOptions.vendors.find(
      (x) => String(x.value) === String(vendorId),
    );
    setFormData((prev) => ({
      ...prev,
      vendorId: vendorId || "",
      vendor: v?.label || "",
    }));
  };

  const handleItemChange = (index, field, value) => {
    recalcAndSet((prev) => {
      const next = prev.items.map((item, idx) => {
        if (idx !== index) return item;
        const safeVal =
          (field === "quantity" || field === "rate") && value !== ""
            ? Math.max(0, Number(value) || 0)
            : value;
        const updated = { ...item, [field]: safeVal };
        if (field === "itemId") {
          const preset = formOptions.items.find(
            (p) => String(p.value) === String(value),
          );
          if (preset) {
            updated.name = preset.label;
            updated.description = preset.description || updated.description;
            updated.account = preset.account || updated.account;
            updated.rate = preset.rate || updated.rate;
          }
        }
        if (["quantity", "rate", "itemId"].includes(field)) {
          updated.amount =
            Math.max(0, Number(updated.quantity) || 0) *
            Math.max(0, Number(updated.rate) || 0);
        }
        return updated;
      });
      return { ...prev, items: next };
    });
  };

  const handleItemSelect = (index, val) => {
    const match = (formOptions.items || []).find(
      (it) => String(it.value) === String(val),
    );
    recalcAndSet((prev) => {
      const next = prev.items.map((item, idx) => {
        if (idx !== index) return item;
        if (match) {
          const updated = {
            ...item,
            itemId: match.value,
            name: match.label,
            description: match.description || item.description || "",
            account: match.account || item.account || "",
            rate: Number(match.rate) || 0,
          };
          updated.amount =
            Math.max(0, Number(updated.quantity) || 0) *
            Math.max(0, Number(updated.rate) || 0);
          return updated;
        }
        return { ...item, itemId: null, name: "" };
      });
      return { ...prev, items: next };
    });
  };

  const addItemRow = () =>
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `${Date.now()}-${Math.random()}`,
          itemId: null,
          name: "",
          description: "",
          account: "",
          quantity: 1,
          rate: 0,
          amount: 0,
        },
      ],
    }));

  const removeItemRow = (index) => {
    recalcAndSet((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  const handleFilesSelected = (e) => {
    const picked = Array.from(e.target.files || []);
    if (!picked.length) return;
    const valid = picked.filter((f) => f.size <= 10 * 1024 * 1024);
    if (valid.length < picked.length) {
      setSubmitError("Some files exceeded the 10 MB limit and were skipped.");
    }
    const remaining = Math.max(0, 5 - formData.attachments.length);
    setNewAttachments((prev) => [...prev, ...valid].slice(0, remaining));
    e.target.value = "";
  };

  const handleDeleteExistingAttachment = async (attachmentId) => {
    if (!id) return;
    try {
      await dispatch(
        deleteVendorCreditAttachment({ creditId: id, attachmentId }),
      ).unwrap();
      setFormData((prev) => ({
        ...prev,
        attachments: prev.attachments.filter((a) => a.id !== attachmentId),
      }));
    } catch (err) {
      setSubmitError(
        typeof err === "string"
          ? err
          : err?.message || "Failed to delete attachment.",
      );
    }
  };

  const openNumberSettings = async () => {
    setIsNumberSettingsOpen(true);
    try {
      const res = await dispatch(fetchVendorCreditNumberSettings()).unwrap();
      if (res) {
        setNumberSettings({
          autoGenerate: res.auto_generate ?? res.autoGenerate ?? true,
          prefix: res.prefix ?? "VC-",
          nextNumber: res.next_number ?? res.nextNumber ?? "000001",
          restartFiscalYear: Boolean(
            res.restart_fiscal_year ?? res.restartFiscalYear,
          ),
        });
      }
    } catch {
      if (storeNumberSettings) {
        setNumberSettings({
          autoGenerate:
            storeNumberSettings.auto_generate ??
            storeNumberSettings.autoGenerate ??
            true,
          prefix: storeNumberSettings.prefix ?? "VC-",
          nextNumber:
            storeNumberSettings.next_number ??
            storeNumberSettings.nextNumber ??
            "000001",
          restartFiscalYear: Boolean(
            storeNumberSettings.restart_fiscal_year ??
            storeNumberSettings.restartFiscalYear,
          ),
        });
      }
    }
  };

  const isClosed = existingCredit?.status === "Closed";

  const handleSubmit = async (e, overrideStatus = null) => {
    e?.preventDefault();
    if (isClosed) {
      setSubmitError("Closed vendor credits cannot be edited.");
      return;
    }
    if (!formData.vendorId) {
      setSubmitError("Please select a vendor.");
      return;
    }
    const validItems = formData.items.filter((i) => i.name?.trim());
    if (!validItems.length) {
      setSubmitError("Please add at least one line item.");
      return;
    }
    if (validItems.some((i) => Number(i.quantity) <= 0 || Number(i.rate) < 0)) {
      setSubmitError("Each line item must have quantity > 0 and rate >= 0.");
      return;
    }
    if (Number(formData.total) <= 0) {
      setSubmitError("Total credit amount must be greater than 0.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    const payload = {
      ...formData,
      items: validItems,
      status: overrideStatus || formData.status,
      attachments: newAttachments,
      attachment_document_id: attachmentId,
    };

    try {
      if (id) await dispatch(updateVendorCredit({ id, ...payload })).unwrap();
      else await dispatch(addVendorCredit(payload)).unwrap();
      navigate("/admin/accounts/purchases/vendor-credits");
    } catch (err) {
      setSubmitError(
        typeof err === "string" ? err : err?.message || "Something went wrong.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const taxOptions =
    formData.taxType === "TCS" ? formOptions.tcsTaxes : formOptions.tdsTaxes;
  const apOptions = formOptions.accountsPayable?.length
    ? formOptions.accountsPayable
    : [{ value: "Accounts Payable", label: "Accounts Payable" }];

  const title = id ? "Edit vendor credit" : "New vendor credit";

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
              to="/admin/accounts/purchases/vendor-credits"
              className="hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
            >
              Vendor credits
            </Link>
            <ChevronRight size={11} className="text-gray-400" />
            <span className="text-gray-700 dark:text-gray-300 font-medium truncate">
              {id ? formData.creditNoteNumber || "Edit" : "New"}
            </span>
          </nav>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            {title}
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {id
              ? "Update vendor, dates, and line items"
              : "Record a credit note received from a vendor"}
          </p>
        </div>

        <button
          onClick={() => navigate("/admin/accounts/purchases/vendor-credits")}
          className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
          aria-label="Close"
        >
          <X size={18} />
        </button>
      </div>

      {/* ---- Prefill banner ---- */}
      <div className="mb-4 flex items-start gap-2.5 px-4 py-2.5 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200/80 dark:border-green-800/60 text-xs md:text-[12.5px] text-gray-700 dark:text-gray-300">
        <Sparkles
          size={14}
          className="text-green-600 dark:text-green-400 mt-0.5 shrink-0"
        />
        <p className="leading-relaxed">
          Applying a vendor credit reduces the amount owed on your bills.
        </p>
      </div>

      {detailLoading && id && !existingCredit ? (
        <div className="flex items-center justify-center py-16 text-sm text-gray-500 gap-2">
          <Loader2 size={16} className="animate-spin" /> Loading vendor credit…
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {isClosed && (
            <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/60 text-xs md:text-[12.5px] text-amber-800 dark:text-amber-200">
              <Info size={14} className="mt-0.5 shrink-0" />
              <span>This vendor credit is Closed and cannot be edited.</span>
            </div>
          )}

          {submitError && (
            <div className="flex items-start gap-2 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/40 text-xs md:text-[12.5px] text-red-700 dark:text-red-300">
              <Info size={14} className="mt-0.5 shrink-0" />
              <span className="flex-1">{submitError}</span>
              <button type="button" onClick={() => setSubmitError(null)}>
                <X size={14} />
              </button>
            </div>
          )}

          {/* ---- Vendor & details ---- */}
          <Card
            title="Vendor & details"
            description="Who the credit note is from"
          >
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-5 gap-y-4">
              <Field label="Vendor" required className="lg:col-span-3">
                <SearchableSelect
                  value={formData.vendorId}
                  onChange={handleVendorChange}
                  options={formOptions.vendors}
                  placeholder={
                    optionsLoading ? "Loading vendors…" : "Select a vendor…"
                  }
                  loading={optionsLoading}
                  disabled={isClosed}
                />
              </Field>

              <Field label="Credit note #" required>
                <div className="relative">
                  <input
                    type="text"
                    className={`${inputCls} pr-9`}
                    value={formData.creditNoteNumber}
                    onChange={(e) =>
                      setField("creditNoteNumber", e.target.value)
                    }
                    disabled={isClosed}
                    placeholder="Auto-generated"
                  />
                  <button
                    type="button"
                    onClick={openNumberSettings}
                    title="Configure Credit note # settings"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
                  >
                    <Settings size={14} />
                  </button>
                </div>
              </Field>

              <Field label="Order #">
                <input
                  type="text"
                  className={inputCls}
                  value={formData.orderNumber}
                  onChange={(e) => setField("orderNumber", e.target.value)}
                  disabled={isClosed}
                />
              </Field>

              <Field label="Vendor credit date">
                <DateInput
                  value={formData.date}
                  onChange={(val) => setField("date", val)}
                  disabled={isClosed}
                />
              </Field>

              <Field label="Subject" className="lg:col-span-2">
                <input
                  type="text"
                  className={inputCls}
                  placeholder="Enter a subject within 250 characters"
                  value={formData.subject}
                  onChange={(e) => setField("subject", e.target.value)}
                  maxLength={250}
                  disabled={isClosed}
                />
              </Field>

              <Field label="Accounts payable">
                <SearchableSelect
                  value={formData.accountsPayable}
                  onChange={(val) => setField("accountsPayable", val)}
                  options={apOptions}
                  disabled={isClosed}
                  clearable={false}
                />
              </Field>
            </div>
          </Card>

          {/* ---- Line items ---- */}
          <Card
            title="Line items"
            description="Items being credited"
            className="!py-0"
          >
            <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
              <table className="w-full min-w-[800px] text-xs md:text-[12.5px] border-collapse">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
                    <th className="text-center text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 w-10">
                      #
                    </th>
                    <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3">
                      Item
                    </th>
                    <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 py-2.5 px-3 w-48">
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
                    <th className="w-10 py-2.5" />
                  </tr>
                </thead>

                <tbody>
                  {formData.items.map((item, index) => (
                    <tr
                      key={item.id ?? index}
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
                          disabled={isClosed}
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
                          disabled={isClosed}
                        />
                      </td>

                      <td className="py-3 px-3">
                        <SearchableSelect
                          value={item.account}
                          onChange={(val) =>
                            handleItemChange(index, "account", val)
                          }
                          options={formOptions.itemAccounts}
                          placeholder="Select account…"
                          disabled={isClosed}
                        />
                      </td>

                      {["quantity", "rate"].map((key) => (
                        <td key={key} className="py-3 px-3">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className="w-full px-2 py-1.5 text-xs md:text-[12.5px] text-right bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-400 transition tabular-nums"
                            value={item[key]}
                            onChange={(e) =>
                              handleItemChange(index, key, e.target.value)
                            }
                            disabled={isClosed}
                          />
                        </td>
                      ))}

                      <td className="text-right py-3 px-3 font-medium text-gray-900 dark:text-gray-100 tabular-nums">
                        {Number(item.amount || 0).toFixed(2)}
                      </td>

                      <td className="py-3 text-center">
                        {formData.items.length > 1 && !isClosed && (
                          <button
                            type="button"
                            onClick={() => removeItemRow(index)}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-colors opacity-0 group-hover:opacity-100"
                            title="Remove line"
                            aria-label="Remove line"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!isClosed && (
              <div className="pt-3 pb-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={addItemRow}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                >
                  <Plus size={13} /> Add row
                </button>
              </div>
            )}
          </Card>

          {/* ---- Notes & summary ---- */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card title="Notes & attachments">
              <div className="space-y-4">
                <Field label="Internal notes">
                  <textarea
                    rows={3}
                    className={inputCls}
                    placeholder="Will not be shown in the PDF"
                    value={formData.notes}
                    onChange={(e) => setField("notes", e.target.value)}
                    disabled={isClosed}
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
                      disabled={isClosed}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 border border-dashed border-gray-300 dark:border-gray-600 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50"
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
                          {!isClosed && (
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteExistingAttachment(att.id)
                              }
                              className="text-red-500 hover:text-red-700 p-1"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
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
                                prev.filter((_, i) => i !== idx),
                              )
                            }
                            className="text-gray-400 hover:text-red-600 p-1"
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
                <SummaryRow
                  label="Subtotal"
                  value={Number(formData.subTotal || 0).toFixed(2)}
                />

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-gray-600 dark:text-gray-300">
                      Discount
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="100"
                      value={formData.discount}
                      onChange={(e) =>
                        recalcAndSet({ discount: e.target.value })
                      }
                      disabled={isClosed}
                      className="w-16 px-1.5 py-1 text-[11.5px] text-right bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/20 tabular-nums"
                    />
                    <span className="text-[11.5px] text-gray-500">%</span>
                  </div>
                  <span className="font-medium text-gray-700 dark:text-gray-300 tabular-nums">
                    -{Number(formData.discountAmount || 0).toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {["TDS", "TCS"].map((t) => (
                      <label
                        key={t}
                        className="inline-flex items-center gap-1 text-[11.5px] text-gray-600 dark:text-gray-300 cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="taxType"
                          checked={formData.taxType === t}
                          onChange={() =>
                            recalcAndSet({ taxType: t, taxId: "" })
                          }
                          disabled={isClosed}
                          className="text-green-500 focus:ring-green-400 border-gray-300"
                        />{" "}
                        {t}
                      </label>
                    ))}
                    <div className="w-40">
                      <SearchableSelect
                        value={formData.taxId}
                        onChange={(val) => recalcAndSet({ taxId: val })}
                        options={taxOptions}
                        placeholder="Select tax"
                        disabled={isClosed}
                      />
                    </div>
                  </div>
                  <span className="font-medium text-gray-700 dark:text-gray-300 tabular-nums">
                    {formData.taxType === "TDS" &&
                    Number(formData.taxAmount) > 0
                      ? "-"
                      : ""}
                    {Number(formData.taxAmount || 0).toFixed(2)}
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
                      onChange={(e) =>
                        recalcAndSet({ adjustment: e.target.value })
                      }
                      disabled={isClosed}
                      className="w-20 px-1.5 py-1 text-[11.5px] text-right bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-md text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/20 tabular-nums"
                    />
                  </div>
                  <span className="font-medium text-gray-700 dark:text-gray-300 tabular-nums">
                    {Number(formData.adjustment || 0).toFixed(2)}
                  </span>
                </div>

                <div className="border-t border-gray-200 dark:border-gray-700 pt-3 mt-1 flex items-baseline justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-gray-900 dark:text-gray-100">
                      Total
                    </span>
                    {formOptions.currencies?.length > 1 && (
                      <div className="w-24">
                        <SearchableSelect
                          value={formData.currency}
                          onChange={(val) => setField("currency", val)}
                          options={formOptions.currencies.map((c) => ({
                            value: c,
                            label: c,
                          }))}
                          disabled={isClosed}
                          clearable={false}
                        />
                      </div>
                    )}
                  </div>
                  <span className="text-lg font-bold text-green-600 dark:text-green-400 tabular-nums">
                    {formData.currency === "INR"
                      ? "₹"
                      : `${formData.currency} `}
                    {Number(formData.total || 0).toFixed(2)}
                  </span>
                </div>
              </div>
            </Card>
          </div>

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

          {/* ---- Sticky footer ---- */}
          <div className="sticky bottom-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-gradient-to-t from-gray-50 dark:from-gray-900 via-gray-50/95 dark:via-gray-900/95 to-transparent">
            <div className="flex items-center justify-end gap-2 pt-2 flex-wrap">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() =>
                  navigate("/admin/accounts/purchases/vendor-credits")
                }
                className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              {!isClosed && (
                <>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50"
                  >
                    {isSubmitting
                      ? "Saving…"
                      : id
                        ? "Save changes"
                        : "Save as draft"}
                  </button>
                  {!id && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={(e) => handleSubmit(e, "Open")}
                      className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50"
                    >
                      {isSubmitting ? "Saving…" : "Save & mark as open"}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </form>
      )}

      <TransactionNumberSettingsModal
        isOpen={isNumberSettingsOpen}
        onClose={() => setIsNumberSettingsOpen(false)}
        title="Configure Credit Note Number Preferences"
        initialData={numberSettings}
        onSave={async (data) => {
          setNumberSettings(data);
          try {
            await dispatch(
              updateVendorCreditNumberSettings({
                auto_generate: data.autoGenerate,
                prefix: data.prefix,
                next_number: data.nextNumber,
                restart_fiscal_year: data.restartFiscalYear,
              }),
            ).unwrap();
            dispatch(fetchVendorCreditFormOptions());
          } catch (err) {
            setSubmitError(
              typeof err === "string"
                ? err
                : err?.message || "Failed to update number settings.",
            );
          }
          if (data.autoGenerate) {
            const generated = `${data.prefix || ""}${data.nextNumber || ""}`;
            setField("creditNoteNumber", generated);
          } else {
            setField("creditNoteNumber", "");
          }
        }}
      />
    </div>
  );
};

export default VendorCreditForm;
