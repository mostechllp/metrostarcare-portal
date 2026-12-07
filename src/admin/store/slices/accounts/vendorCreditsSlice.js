// src/admin/store/slices/accounts/vendorCreditsSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

/* ---------- helpers ---------- */

const BASE = "/admin/accounts/purchases/vendor-credits";

const toDate = (v) => (v ? String(v).slice(0, 10) : "");
const toNumber = (v) => Number(v) || 0;
const capitalize = (s) =>
  s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : "";

/* ---- camelCase formData → snake_case payload ---- */

const buildItemPayload = (item) => ({
  ...(item.itemId ? { item_id: item.itemId } : {}),
  item_name: item.name ?? item.itemName ?? "",
  name: item.name ?? item.itemName ?? "",
  description: item.description ?? null,
  account: item.account ?? null,
  quantity: toNumber(item.quantity),
  rate: toNumber(item.rate),
  amount: toNumber(item.quantity) * toNumber(item.rate),
});

const buildVendorCreditPayload = (d) => ({
  vendor_id: d.vendorId ?? null,
  credit_note_number: d.creditNoteNumber || null,
  order_number: d.orderNumber || null,
  vendor_credit_date: d.date ?? null,
  credit_date: d.date ?? null,
  date: d.date ?? null,
  subject: d.subject || null,
  accounts_payable: d.accountsPayable || "Accounts Payable",
  currency: d.currency || "INR",
  items: (d.items || [])
    .filter((i) => i.name?.trim())
    .map(buildItemPayload),
  sub_total: toNumber(d.subTotal),
  discount_type: d.discountType || "percent",
  discount: toNumber(d.discount),
  discount_amount: toNumber(d.discountAmount),
  tax_type: d.taxType || "TDS",
  tax_id: d.taxId || null,
  tax_amount: Math.abs(toNumber(d.taxAmount)),
  adjustment: toNumber(d.adjustment),
  total: toNumber(d.total),
  internal_notes: d.notes ?? null,
  notes: d.notes ?? null,
  status: capitalize(d.status || "Draft"),
  attachment_document_id: d.attachment_document_id ?? null,
});

/* ---- snake_case → camelCase (UI shape) ---- */

const fromBackendItem = (item, idx) => ({
  id: item.id ?? `item-${idx}`,
  itemId: item.item_id ?? item.itemId ?? null,
  name: item.item_name ?? item.name ?? item.itemName ?? "",
  description: item.description ?? "",
  account: item.account ?? item.account_name ?? "",
  quantity: toNumber(item.quantity ?? item.qty),
  rate: toNumber(item.rate),
  amount: toNumber(item.amount),
});

const fromBackendCredit = (c) => {
  if (!c) return c;
  const total = toNumber(c.total);
  const creditsRemaining =
    c.credits_remaining !== undefined
      ? toNumber(c.credits_remaining)
      : c.creditsRemaining !== undefined
        ? toNumber(c.creditsRemaining)
        : total - toNumber(c.credits_used ?? c.applied_amount);

  return {
    id: c.id,
    creditNoteNumber: c.credit_note_number ?? c.creditNoteNumber ?? "",
    vendor: c.vendor_name ?? c.vendor?.name ?? c.vendor?.display_name ?? c.vendor ?? "",
    vendorId: c.vendor_id ?? c.vendor?.id ?? null,
    orderNumber: c.order_number ?? c.orderNumber ?? "",
    date: toDate(
      c.vendor_credit_date ?? c.credit_note_date ?? c.credit_date ?? c.date
    ),
    subject: c.subject ?? "",
    accountsPayable: c.accounts_payable ?? c.accountsPayable ?? "Accounts Payable",
    currency: c.currency ?? "INR",
    items: (c.items || []).map(fromBackendItem),
    subTotal: toNumber(c.sub_total ?? c.subtotal ?? c.subTotal),
    discountType: c.discount_type ?? c.discountType ?? "percent",
    discount: toNumber(c.discount),
    discountAmount: toNumber(c.discount_amount ?? c.discountAmount),
    taxType: c.tax_type ?? c.taxType ?? "TDS",
    taxId: c.tax_id ?? c.taxId ?? "",
    taxAmount: Math.abs(toNumber(c.tax_amount ?? c.taxAmount)),
    adjustment: toNumber(c.adjustment),
    total,
    creditsRemaining: Math.max(0, creditsRemaining),
    status: capitalize(c.status ?? "Draft"),
    notes: c.internal_notes ?? c.notes ?? "",
    company: c.company ?? null,
    attachments: c.attachments ?? [],
    appliedBills: (c.applied_bills ?? c.appliedBills ?? []).map((b, idx) => ({
      id: b.id ?? `applied-${idx}`,
      billId: b.bill_id ?? b.billId ?? null,
      billNumber: b.bill_number ?? b.billNumber ?? "",
      billDate: toDate(b.bill_date ?? b.billDate),
      appliedDate: toDate(b.applied_date ?? b.appliedDate),
      billAmount: toNumber(b.bill_amount ?? b.billAmount),
      amountApplied: toNumber(b.amount_applied ?? b.amountApplied ?? b.amount),
    })),
    journalEntries: c.journal_entries ?? c.journalEntries ?? [],
    createdAt: c.created_at ?? null,
    updatedAt: c.updated_at ?? null,
  };
};

const apiError = (err, fallback) => {
  const data = err.response?.data;
  const firstFieldError =
    data?.errors && Object.values(data.errors).flat()[0];
  return firstFieldError || data?.message || err.message || fallback;
};

const extractBlobError = async (err, fallback) => {
  const blob = err.response?.data;
  if (blob instanceof Blob) {
    try {
      const text = await blob.text();
      const json = JSON.parse(text);
      const firstFieldError =
        json?.errors && Object.values(json.errors).flat()[0];
      return firstFieldError || json?.message || fallback;
    } catch {
      return fallback;
    }
  }
  return apiError(err, fallback);
};

const extractFilename = (headers, fallback) => {
  const disposition = headers?.["content-disposition"] || "";
  const match = disposition.match(
    /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i
  );
  if (match && match[1]) return match[1].replace(/['"]/g, "").trim();
  return fallback;
};

const buildFormData = (payload, files = []) => {
  const fd = new FormData();
  Object.entries(payload).forEach(([key, val]) => {
    if (val === null || val === undefined) return;
    if (key === "items") {
      val.forEach((item, i) => {
        Object.entries(item).forEach(([ik, iv]) => {
          if (iv === null || iv === undefined) return;
          fd.append(`items[${i}][${ik}]`, iv);
        });
      });
    } else if (typeof val === "boolean") {
      fd.append(key, val ? "1" : "0");
    } else {
      fd.append(key, val);
    }
  });
  files.forEach((file) => fd.append("attachments[]", file));
  return fd;
};

/* ---------- thunks ---------- */

export const fetchVendorCredits = createAsyncThunk(
  "vendorCredits/fetchVendorCredits",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, { params });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator)
        ? paginator
        : paginator?.data ?? [];
      return {
        list: list.map(fromBackendCredit),
        meta: {
          current_page: paginator?.current_page ?? 1,
          per_page: paginator?.per_page ?? list.length,
          total: paginator?.total ?? list.length,
          last_page: paginator?.last_page ?? 1,
        },
        summary: data?.summary ?? null,
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch vendor credits"));
    }
  }
);

export const fetchVendorCreditFormOptions = createAsyncThunk(
  "vendorCredits/fetchVendorCreditFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const p = data.data ?? data;

      const mapOptions = (arr = []) =>
        (arr || []).map((a) =>
          typeof a === "string"
            ? { value: a, label: a }
            : {
                value: a.id ?? a.value ?? a.name ?? a.label ?? "",
                label: a.name ?? a.label ?? "",
              }
        );

      const mapTaxes = (arr = []) =>
        (arr || []).map((t) =>
          typeof t === "string"
            ? { value: t, label: t, rate: 0 }
            : {
                value: t.id ?? t.value ?? t.name ?? t.label ?? "",
                label: t.name ?? t.label ?? "",
                rate: Number(t.rate ?? t.percentage ?? 0),
                type: t.type ?? null,
              }
        );

      return {
        vendors: (p.vendors || []).map((v) =>
          typeof v === "string"
            ? { value: v, label: v }
            : {
                value: v.id ?? v.value,
                label: v.name ?? v.display_name ?? v.vendor_name ?? v.label,
              }
        ),
        accountsPayable: mapOptions(
          p.accounts_payable ?? p.accounts_payable_accounts
        ),
        itemAccounts: mapOptions(p.accounts ?? p.expense_accounts ?? p.item_accounts),
        items: (p.items || []).map((it) =>
          typeof it === "string"
            ? { value: it, label: it, rate: 0 }
            : {
                value: it.id ?? it.value,
                label: it.name ?? it.label ?? "",
                rate: toNumber(
                  it.cost_price ??
                    it.purchase_price ??
                    it.selling_price ??
                    it.rate
                ),
                currency: it.cost_currency ?? it.currency ?? null,
                description: it.purchase_description ?? it.description ?? "",
                account: it.purchase_account ?? it.account ?? "",
              }
        ),
        tdsTaxes: mapTaxes(p.tds_taxes ?? p.tax_presets?.tds),
        tcsTaxes: mapTaxes(p.tcs_taxes ?? p.tax_presets?.tcs),
        currencies: Array.isArray(p.currencies) ? p.currencies : ["INR"],
        defaultCurrency: p.default_currency ?? "INR",
        nextNumber:
          p.next_credit_note_number ?? p.next_number ?? null,
        numberSettings: p.number_settings ?? null,
        loaded: true,
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to load vendor credit form options")
      );
    }
  }
);

export const fetchVendorCreditById = createAsyncThunk(
  "vendorCredits/fetchVendorCreditById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendCredit(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch vendor credit"));
    }
  }
);

export const addVendorCredit = createAsyncThunk(
  "vendorCredits/addVendorCredit",
  async ({ attachments, ...formData }, { rejectWithValue }) => {
    try {
      const payload = buildVendorCreditPayload(formData);
      let body = payload;
      const config = {};
      if (attachments?.length) {
        body = buildFormData(payload, attachments);
        config.headers = { "Content-Type": "multipart/form-data" };
      }
      const { data } = await apiClient.post(BASE, body, config);
      return fromBackendCredit(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to create vendor credit"));
    }
  }
);

export const updateVendorCredit = createAsyncThunk(
  "vendorCredits/updateVendorCredit",
  async ({ id, attachments, ...formData }, { rejectWithValue }) => {
    try {
      const payload = buildVendorCreditPayload(formData);
      if (attachments?.length) {
        const body = buildFormData(payload, attachments);
        body.append("_method", "PUT");
        const { data } = await apiClient.post(`${BASE}/${id}`, body, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        return fromBackendCredit(data.data ?? data);
      }
      const { data } = await apiClient.put(`${BASE}/${id}`, payload);
      return fromBackendCredit(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update vendor credit"));
    }
  }
);

export const deleteVendorCredit = createAsyncThunk(
  "vendorCredits/deleteVendorCredit",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete vendor credit"));
    }
  }
);

export const updateVendorCreditStatus = createAsyncThunk(
  "vendorCredits/updateVendorCreditStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`${BASE}/${id}/status`, {
        status: capitalize(status),
      });
      return fromBackendCredit(data.data ?? data ?? { id, status });
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update status"));
    }
  }
);

export const fetchVendorCreditNumberSettings = createAsyncThunk(
  "vendorCredits/fetchVendorCreditNumberSettings",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/number-settings`);
      return data.data ?? data ?? {};
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to load number settings")
      );
    }
  }
);

export const updateVendorCreditNumberSettings = createAsyncThunk(
  "vendorCredits/updateVendorCreditNumberSettings",
  async (settings, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.put(
        `${BASE}/number-settings`,
        settings
      );
      return data.data ?? data ?? settings;
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to update number settings")
      );
    }
  }
);

export const deleteVendorCreditAttachment = createAsyncThunk(
  "vendorCredits/deleteVendorCreditAttachment",
  async ({ creditId, attachmentId }, { rejectWithValue }) => {
    try {
      await apiClient.delete(
        `${BASE}/${creditId}/attachments/${attachmentId}`
      );
      return { creditId, attachmentId };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to delete attachment")
      );
    }
  }
);

export const fetchVendorUnpaidBillsForCredit = createAsyncThunk(
  "vendorCredits/fetchVendorUnpaidBillsForCredit",
  async (vendorId, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(
        `${BASE}/vendors/${vendorId}/unpaid-bills`
      );
      const raw = data.data ?? data ?? {};
      const bills = Array.isArray(raw) ? raw : raw.bills ?? raw.unpaid_bills ?? [];
      return bills.map((b, idx) => ({
        id: b.id ?? `bill-${idx}`,
        billId: b.id ?? b.bill_id ?? null,
        billNumber: b.bill_number ?? b.billNumber ?? "",
        billDate: toDate(b.bill_date ?? b.billDate),
        dueDate: toDate(b.due_date ?? b.dueDate),
        billAmount: toNumber(b.bill_amount ?? b.billAmount ?? b.total),
        balanceDue: toNumber(b.balance_due ?? b.balanceDue),
      }));
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load unpaid bills"));
    }
  }
);

export const fetchAppliedBillsForCredit = createAsyncThunk(
  "vendorCredits/fetchAppliedBillsForCredit",
  async (creditId, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${creditId}/applied-bills`);
      const list = data.data ?? data ?? [];
      return (Array.isArray(list) ? list : list.bills ?? []).map((b, idx) => ({
        id: b.id ?? `applied-${idx}`,
        billId: b.bill_id ?? b.billId ?? null,
        billNumber: b.bill_number ?? b.billNumber ?? "",
        billDate: toDate(b.bill_date ?? b.billDate),
        appliedDate: toDate(b.applied_date ?? b.appliedDate),
        billAmount: toNumber(b.bill_amount ?? b.billAmount),
        amountApplied: toNumber(b.amount_applied ?? b.amountApplied ?? b.amount),
      }));
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load applied bills"));
    }
  }
);

export const applyVendorCreditToBills = createAsyncThunk(
  "vendorCredits/applyVendorCreditToBills",
  async ({ id, bills }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/apply-to-bills`, {
        bills,
      });
      return fromBackendCredit(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to apply vendor credit to bills")
      );
    }
  }
);

export const unapplyVendorCreditFromBill = createAsyncThunk(
  "vendorCredits/unapplyVendorCreditFromBill",
  async ({ creditId, appliedBillId }, { rejectWithValue }) => {
    try {
      await apiClient.delete(
        `${BASE}/${creditId}/applied-bills/${appliedBillId}`
      );
      return { creditId, appliedBillId };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to unapply credit from bill")
      );
    }
  }
);

export const downloadVendorCreditPdf = createAsyncThunk(
  "vendorCredits/downloadVendorCreditPdf",
  async ({ id, preview = false }, { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`${BASE}/${id}/pdf`, {
        params: preview ? { preview: 1 } : {},
        responseType: "blob",
      });
      return {
        blob: res.data,
        preview,
        filename: extractFilename(res.headers, `vendor-credit-${id}.pdf`),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to download vendor credit PDF")
      );
    }
  }
);

export const exportVendorCredits = createAsyncThunk(
  "vendorCredits/exportVendorCredits",
  async ({ format = "csv", columns, ...params }, { rejectWithValue }) => {
    try {
      const endpoint =
        format === "pdf"
          ? `${BASE}/export/pdf`
          : format === "xlsx" || format === "excel"
            ? `${BASE}/export/excel`
            : `${BASE}/export`;

      const query = {
        ...params,
        ...(columns?.length ? { columns } : {}),
        ...(format === "pdf"
          ? {}
          : { format: format === "excel" ? "xlsx" : format }),
      };

      const res = await apiClient.get(endpoint, {
        params: query,
        responseType: "blob",
      });
      const dateStr = new Date().toISOString().split("T")[0];
      return {
        blob: res.data,
        filename: extractFilename(
          res.headers,
          `vendor_credits_${dateStr}.${format === "pdf" ? "pdf" : format}`
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export vendor credits")
      );
    }
  }
);

export const downloadVendorCreditImportTemplate = createAsyncThunk(
  "vendorCredits/downloadVendorCreditImportTemplate",
  async (format = "csv", { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`${BASE}/import/template`, {
        params: { format },
        responseType: "blob",
      });
      return {
        blob: res.data,
        filename: extractFilename(
          res.headers,
          `vendor-credits-template.${format}`
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to download import template")
      );
    }
  }
);

export const importVendorCredits = createAsyncThunk(
  "vendorCredits/importVendorCredits",
  async (file, { rejectWithValue }) => {
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await apiClient.post(`${BASE}/import`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.data ?? data ?? {};
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to import vendor credits"));
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  vendorCredits: [],
  selectedCredit: null,
  unpaidBills: [],
  appliedBills: [],
  pagination: { currentPage: 1, perPage: 15, total: 0, lastPage: 1 },
  summary: null,
  formOptions: {
    vendors: [],
    accountsPayable: [],
    itemAccounts: [],
    items: [],
    tdsTaxes: [],
    tcsTaxes: [],
    currencies: ["INR"],
    defaultCurrency: "INR",
    nextNumber: null,
    numberSettings: null,
    loaded: false,
  },
  numberSettings: null,
  loading: false,
  detailLoading: false,
  optionsLoading: false,
  billsLoading: false,
  submitting: false,
  exporting: false,
  importing: false,
  error: null,
};

const vendorCreditsSlice = createSlice({
  name: "vendorCredits",
  initialState,
  reducers: {
    clearError: (s) => {
      s.error = null;
    },
    clearSelectedCredit: (s) => {
      s.selectedCredit = null;
      s.appliedBills = [];
    },
    clearUnpaidBills: (s) => {
      s.unpaidBills = [];
    },
  },
  extraReducers: (builder) => {
    /* list */
    builder
      .addCase(fetchVendorCredits.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchVendorCredits.fulfilled, (s, a) => {
        s.loading = false;
        s.vendorCredits = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
        s.summary = a.payload.summary;
      })
      .addCase(fetchVendorCredits.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* form options */
    builder
      .addCase(fetchVendorCreditFormOptions.pending, (s) => {
        s.optionsLoading = true;
      })
      .addCase(fetchVendorCreditFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.formOptions = { ...a.payload, loaded: true };
      })
      .addCase(fetchVendorCreditFormOptions.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      });

    /* single */
    builder
      .addCase(fetchVendorCreditById.pending, (s) => {
        s.detailLoading = true;
        s.error = null;
      })
      .addCase(fetchVendorCreditById.fulfilled, (s, a) => {
        s.detailLoading = false;
        s.selectedCredit = a.payload || null;
        s.appliedBills = a.payload?.appliedBills || [];
        const idx = s.vendorCredits.findIndex((c) => c.id === a.payload?.id);
        if (idx !== -1) s.vendorCredits[idx] = a.payload;
      })
      .addCase(fetchVendorCreditById.rejected, (s, a) => {
        s.detailLoading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(addVendorCredit.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(addVendorCredit.fulfilled, (s, a) => {
        s.submitting = false;
        s.vendorCredits.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(addVendorCredit.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updateVendorCredit.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(updateVendorCredit.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.vendorCredits.findIndex((c) => c.id === a.payload.id);
        if (idx !== -1) s.vendorCredits[idx] = a.payload;
        if (s.selectedCredit?.id === a.payload.id) {
          s.selectedCredit = a.payload;
        }
      })
      .addCase(updateVendorCredit.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deleteVendorCredit.pending, (s) => {
        s.submitting = true;
      })
      .addCase(deleteVendorCredit.fulfilled, (s, a) => {
        s.submitting = false;
        const removed = s.vendorCredits.find((c) => c.id === a.payload);
        s.vendorCredits = s.vendorCredits.filter((c) => c.id !== a.payload);
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (s.summary && removed) {
          s.summary = {
            ...s.summary,
            total_count: Math.max(0, (s.summary.total_count ?? 1) - 1),
            open_count:
              removed.status === "Open"
                ? Math.max(0, (s.summary.open_count ?? 1) - 1)
                : s.summary.open_count,
            draft_count:
              removed.status === "Draft"
                ? Math.max(0, (s.summary.draft_count ?? 1) - 1)
                : s.summary.draft_count,
            total_value: Math.max(
              0,
              (Number(s.summary.total_value ?? s.summary.total_amount) || 0) -
                (Number(removed.total) || 0)
            ),
          };
        }
        if (s.selectedCredit?.id === a.payload) s.selectedCredit = null;
      })
      .addCase(deleteVendorCredit.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* status */
    builder
      .addCase(updateVendorCreditStatus.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(updateVendorCreditStatus.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.vendorCredits.findIndex((c) => c.id === a.payload.id);
        if (idx !== -1) {
          s.vendorCredits[idx] = { ...s.vendorCredits[idx], ...a.payload };
        }
        if (s.selectedCredit?.id === a.payload.id) {
          s.selectedCredit = { ...s.selectedCredit, ...a.payload };
        }
      })
      .addCase(updateVendorCreditStatus.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* number settings */
    builder
      .addCase(fetchVendorCreditNumberSettings.fulfilled, (s, a) => {
        s.numberSettings = a.payload;
      })
      .addCase(updateVendorCreditNumberSettings.fulfilled, (s, a) => {
        s.numberSettings = a.payload;
      });

    /* attachments */
    builder
      .addCase(deleteVendorCreditAttachment.fulfilled, (s, a) => {
        const { creditId, attachmentId } = a.payload;
        if (s.selectedCredit?.id === creditId) {
          s.selectedCredit = {
            ...s.selectedCredit,
            attachments: (s.selectedCredit.attachments || []).filter(
              (x) => x.id !== attachmentId
            ),
          };
        }
      })
      .addCase(deleteVendorCreditAttachment.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* unpaid bills & applied bills */
    builder
      .addCase(fetchVendorUnpaidBillsForCredit.pending, (s) => {
        s.billsLoading = true;
      })
      .addCase(fetchVendorUnpaidBillsForCredit.fulfilled, (s, a) => {
        s.billsLoading = false;
        s.unpaidBills = a.payload;
      })
      .addCase(fetchVendorUnpaidBillsForCredit.rejected, (s, a) => {
        s.billsLoading = false;
        s.error = a.payload;
      })
      .addCase(fetchAppliedBillsForCredit.fulfilled, (s, a) => {
        s.appliedBills = a.payload;
      })
      .addCase(applyVendorCreditToBills.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(applyVendorCreditToBills.fulfilled, (s, a) => {
        s.submitting = false;
        if (a.payload?.id) {
          const idx = s.vendorCredits.findIndex((c) => c.id === a.payload.id);
          if (idx !== -1) s.vendorCredits[idx] = a.payload;
          if (s.selectedCredit?.id === a.payload.id) {
            s.selectedCredit = a.payload;
            s.appliedBills = a.payload.appliedBills || [];
          }
        }
      })
      .addCase(applyVendorCreditToBills.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      })
      .addCase(unapplyVendorCreditFromBill.fulfilled, (s, a) => {
        s.appliedBills = s.appliedBills.filter(
          (b) => b.id !== a.payload.appliedBillId
        );
      })
      .addCase(unapplyVendorCreditFromBill.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* PDF / export / import */
    builder
      .addCase(downloadVendorCreditPdf.rejected, (s, a) => {
        s.error = a.payload;
      })
      .addCase(exportVendorCredits.pending, (s) => {
        s.exporting = true;
      })
      .addCase(exportVendorCredits.fulfilled, (s) => {
        s.exporting = false;
      })
      .addCase(exportVendorCredits.rejected, (s, a) => {
        s.exporting = false;
        s.error = a.payload;
      })
      .addCase(importVendorCredits.pending, (s) => {
        s.importing = true;
        s.error = null;
      })
      .addCase(importVendorCredits.fulfilled, (s) => {
        s.importing = false;
      })
      .addCase(importVendorCredits.rejected, (s, a) => {
        s.importing = false;
        s.error = a.payload;
      })
      .addCase(downloadVendorCreditImportTemplate.rejected, (s, a) => {
        s.error = a.payload;
      });
  },
});

export const { clearError, clearSelectedCredit, clearUnpaidBills } =
  vendorCreditsSlice.actions;
export default vendorCreditsSlice.reducer;
