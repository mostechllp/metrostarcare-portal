// src/store/slices/accounts/billsSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

/* ---------- helpers ---------- */

const BASE = "/accounts/purchases/bills";

const toDate = (v) => (v ? String(v).slice(0, 10) : "");
const toNumber = (v) => Number(v) || 0;
const toBool = (v) => Boolean(v);

/* ---- camelCase formData → snake_case payload ---- */

const buildItemPayload = (item) => ({
  name: item.name ?? null,
  description: item.description ?? null,
  account: item.account ?? null,
  quantity: toNumber(item.quantity),
  rate: toNumber(item.rate),
  discount: toNumber(item.discount),
  customer: item.customer ?? null,
});

const buildBillPayload = (d) => ({
  vendor_id: d.vendorId ?? null,
  vendor: d.vendor ?? null,
  bill_number: d.billNumber ?? null,
  order_number: d.orderNumber ?? null,
  date: d.date ?? null,
  due_date: d.dueDate ?? null,
  payment_terms: d.paymentTerms ?? null,
  accounts_payable: d.accountsPayable ?? null,
  subject: d.subject ?? null,
  status: d.status || "Draft",
  currency: d.currency || "INR",
  discount: toNumber(d.discount),
  discount_type: d.discountType ?? null,
  tax_type: d.taxType ?? null,
  tax_name: d.taxName ?? null,
  tax_rate: toNumber(d.taxRate),
  adjustment: toNumber(d.adjustment),
  notes: d.notes ?? null,
  terms_and_conditions: d.termsAndConditions ?? null,
  items: (d.items || []).map(buildItemPayload),
  attachment_document_id: d.attachment_document_id ?? null,
});

/* ---- snake_case → camelCase (UI shape) ---- */

const fromBackendItem = (item, idx = 0) => {
  const qty = toNumber(item.quantity ?? item.qty);
  const rate = toNumber(item.rate);
  const disc = toNumber(item.discount);
  return {
    id: item.id ?? `item-${idx}`,
    itemId: item.item_id ?? item.itemId ?? null, // <-- Add this
    name: item.name ?? item.item_name ?? "",
    description: item.description ?? "",
    account: item.account ?? item.account_name ?? "",
    quantity: qty,
    rate,
    discount: disc,
    amount: toNumber(item.amount) || qty * rate * (1 - disc / 100),
    currency: item.currency ?? "INR", // <-- Add this
    customer: item.customer ?? item.customer_name ?? "",
  };
};

const fromBackendBill = (b) => {
  if (!b) return b;
  const items = (b.items || []).map(fromBackendItem);
  const subTotal =
    toNumber(b.subtotal ?? b.subTotal) ||
    items.reduce((a, i) => a + i.amount, 0);

  const statusRaw = b.status
    ? String(b.status).toLowerCase()
    : "draft";
  const statusMap = {
    draft: "Draft",
    open: "Open",
    "partially paid": "Partially Paid",
    partially_paid: "Partially Paid",
    paid: "Paid",
    overdue: "Overdue",
    closed: "Closed",
  };
  const status = statusMap[statusRaw] || "Draft";

  return {
    id: b.id,
    billNumber: b.bill_number ?? b.billNumber ?? "",
    orderNumber: b.order_number ?? b.orderNumber ?? "",
    vendorId: b.vendor_id ?? b.vendor?.id ?? null,
    vendor: b.vendor_name ?? b.vendor?.name ?? b.vendor ?? "",
    date: toDate(b.date ?? b.bill_date),
    dueDate: toDate(b.due_date ?? b.dueDate),
    paymentTerms: b.payment_terms ?? b.paymentTerms ?? "Due on Receipt",
    accountsPayable:
      b.accounts_payable ?? b.accountsPayable ?? "Accounts Payable",
    subject: b.subject ?? "",
    status,
    currency: b.currency ?? "INR",
    items,
    subTotal,
    total: toNumber(b.total) || subTotal,
    balanceDue:
      toNumber(b.balance_due ?? b.balanceDue) ||
      toNumber(b.total) ||
      subTotal,
    discount: toNumber(b.discount),
    discountType: b.discount_type ?? b.discountType ?? null,
    taxType: b.tax_type ?? b.taxType ?? null,
    taxName: b.tax_name ?? b.taxName ?? null,
    taxRate: toNumber(b.tax_rate ?? b.taxRate),
    adjustment: toNumber(b.adjustment),
    notes: b.notes ?? "",
    termsAndConditions:
      b.terms_and_conditions ?? b.termsAndConditions ?? "",
    attachments: b.attachments ?? [],
    payments: b.payments ?? [],
    createdAt: b.created_at ?? null,
    updatedAt: b.updated_at ?? null,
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
    } else {
      fd.append(key, val);
    }
  });
  files.forEach((file) => fd.append("attachments[]", file));
  return fd;
};

/* ---------- thunks ---------- */

export const fetchBills = createAsyncThunk(
  "bills/fetchBills",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, { params });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator)
        ? paginator
        : paginator?.data ?? [];
      return {
        list: list.map(fromBackendBill),
        meta: {
          current_page: paginator?.current_page ?? 1,
          per_page: paginator?.per_page ?? list.length,
          total: paginator?.total ?? list.length,
          last_page: paginator?.last_page ?? 1,
        },
        summary: data?.summary ?? null,
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch bills"));
    }
  }
);

export const fetchBillFormOptions = createAsyncThunk(
  "bills/fetchBillFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const p = data.data ?? data;

      return {
        vendors: (p.vendors || []).map((v) =>
          typeof v === "string"
            ? { value: v, label: v }
            : {
                value: v.id ?? v.value,
                label: v.name ?? v.display_name ?? v.vendor_name ?? v.label,
              }
        ),
        items: (p.items || []).map((it) =>
  typeof it === "string"
    ? { value: it, label: it }
    : {
        value: it.id ?? it.value,
        label: it.name ?? it.label ?? "",
        rate: toNumber(it.cost_price ?? it.selling_price ?? it.rate),
        currency: it.cost_currency ?? it.currency ?? null,
        description: it.purchase_description ?? it.description ?? "",
        account: it.purchase_account ?? it.account ?? "",
      }
),
        customers: (p.customers || []).map((c) =>
          typeof c === "string"
            ? { value: c, label: c }
            : { 
                value: c.id ?? c.value, 
                label: c.display_name ?? c.name ?? c.label ?? "" // <-- Fixed to include display_name
              }
        ),
        accounts: (p.accounts || []).map((a) =>
          typeof a === "string" ? { value: a, label: a } : a
        ),
        accountsPayable: (p.accounts_payable || []).map((a) =>
          typeof a === "string" ? { value: a, label: a } : a
        ),
        currencies: Array.isArray(p.currencies) ? p.currencies : ["INR"],
        paymentTerms: (p.payment_terms || []).map((t) =>
          typeof t === "string" ? { value: t, label: t } : t
        ),
        statuses: Array.isArray(p.statuses) && p.statuses.length
          ? p.statuses
          : ["Draft", "Open", "Partially Paid", "Paid", "Overdue", "Closed"],
        taxTypes: Array.isArray(p.tax_types) ? p.tax_types : ["TDS", "TCS"],
        nextBillNumber: p.next_bill_number ?? "",
        defaultCurrency: p.default_currency ?? "INR",
        defaultAccountsPayable: p.default_accounts_payable ?? "Accounts Payable",
        defaultPaymentTerms: p.default_payment_terms ?? "Due on Receipt",
        loaded: true,
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to load bill form options")
      );
    }
  }
);

export const fetchBillById = createAsyncThunk(
  "bills/fetchBillById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendBill(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch bill"));
    }
  }
);

export const addBill = createAsyncThunk(
  "bills/addBill",
  async ({ attachments, ...formData }, { rejectWithValue }) => {
    try {
      const payload = buildBillPayload(formData);
      let body;
      const config = {};
      if (attachments?.length) {
        body = buildFormData(payload, attachments);
        config.headers = { "Content-Type": "multipart/form-data" };
      } else {
        body = payload;
      }
      const { data } = await apiClient.post(BASE, body, config);
      return fromBackendBill(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to create bill"));
    }
  }
);

export const updateBill = createAsyncThunk(
  "bills/updateBill",
  async ({ id, attachments, ...formData }, { rejectWithValue }) => {
    try {
      const payload = buildBillPayload(formData);
      let body;
      const config = {};
      if (attachments?.length) {
        body = buildFormData(payload, attachments);
        body.append("_method", "PUT");
        config.headers = { "Content-Type": "multipart/form-data" };
      } else {
        body = payload;
      }
      const { data } = await apiClient.post(`${BASE}/${id}`, body, config);
      return fromBackendBill(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update bill"));
    }
  }
);

export const deleteBill = createAsyncThunk(
  "bills/deleteBill",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete bill"));
    }
  }
);

export const updateBillStatus = createAsyncThunk(
  "bills/updateBillStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`${BASE}/${id}/status`, {
        status,
      });
      return fromBackendBill(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to update bill status")
      );
    }
  }
);

export const fetchBillPayments = createAsyncThunk(
  "bills/fetchBillPayments",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}/payments`);
      const list = data?.data ?? data ?? [];
      return { id, payments: Array.isArray(list) ? list : list.data ?? [] };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to fetch bill payments")
      );
    }
  }
);

export const recordBillPayment = createAsyncThunk(
  "bills/recordBillPayment",
  async ({ id, ...payload }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(
        `${BASE}/${id}/record-payment`,
        {
          amount: toNumber(payload.amount),
          payment_date: payload.paymentDate ?? payload.payment_date ?? null,
          payment_mode: payload.paymentMode ?? payload.payment_mode ?? null,
          reference_number:
            payload.referenceNumber ?? payload.reference_number ?? null,
          paid_through: payload.paidThrough ?? payload.paid_through ?? null,
          notes: payload.notes ?? null,
        }
      );
      const raw = data?.data ?? data ?? {};
      return {
        id,
        payment: raw.payment ?? raw,
        bill: raw.bill ? fromBackendBill(raw.bill) : null,
        message: data?.message || "Payment recorded",
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to record payment")
      );
    }
  }
);

export const deleteBillAttachment = createAsyncThunk(
  "bills/deleteBillAttachment",
  async ({ billId, attachmentId }, { rejectWithValue }) => {
    try {
      await apiClient.delete(
        `${BASE}/${billId}/attachments/${attachmentId}`
      );
      return { billId, attachmentId };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to delete attachment")
      );
    }
  }
);

export const downloadBillPdf = createAsyncThunk(
  "bills/downloadBillPdf",
  async ({ id, preview = false }, { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`${BASE}/${id}/pdf`, {
        params: preview ? { preview: 1 } : {},
        responseType: "blob",
      });
      return {
        blob: res.data,
        preview,
        filename: extractFilename(res.headers, `bill-${id}.pdf`),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to download bill PDF")
      );
    }
  }
);

export const exportBills = createAsyncThunk(
  "bills/exportBills",
  async ({ format = "csv", ...params }, { rejectWithValue }) => {
    try {
      const endpoint =
        format === "pdf"
          ? `${BASE}/export/pdf`
          : format === "xlsx" || format === "excel"
            ? `${BASE}/export/excel`
            : `${BASE}/export`;

      const query = {
        ...params,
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
          `bills_${dateStr}.${format === "pdf" ? "pdf" : format}`
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export bills")
      );
    }
  }
);

export const downloadImportTemplate = createAsyncThunk(
  "bills/downloadImportTemplate",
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
          `bills-import-template.${format}`
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to download import template")
      );
    }
  }
);

export const importBills = createAsyncThunk(
  "bills/importBills",
  async (file, { rejectWithValue }) => {
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await apiClient.post(`${BASE}/import`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.data ?? data ?? {};
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to import bills"));
    }
  }
);

export const fetchNumberSettings = createAsyncThunk(
  "bills/fetchNumberSettings",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/number-settings`);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to fetch number settings")
      );
    }
  }
);

export const updateNumberSettings = createAsyncThunk(
  "bills/updateNumberSettings",
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.put(
        `${BASE}/number-settings`,
        {
          auto_generate: toBool(payload.autoGenerate),
          prefix: payload.prefix ?? null,
          next_number: toNumber(payload.nextNumber),
          restart_fiscal_year: toBool(payload.restartFiscalYear),
        }
      );
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to update number settings")
      );
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  bills: [],
  selectedBill: null,
  paymentsByBill: {},
  pagination: { currentPage: 1, perPage: 25, total: 0, lastPage: 1 },
  summary: null,
  formOptions: {
    vendors: [],
    items: [],
    customers: [],
    accounts: [],
    accountsPayable: [],
    currencies: ["INR"],
    paymentTerms: [],
    statuses: ["Draft", "Open", "Partially Paid", "Paid", "Overdue", "Closed"],
    taxTypes: ["TDS", "TCS"],
    nextBillNumber: "",
    defaultCurrency: "INR",
    defaultAccountsPayable: "Accounts Payable",
    defaultPaymentTerms: "Due on Receipt",
    loaded: false,
  },
  numberSettings: null,
  loading: false,
  detailLoading: false,
  optionsLoading: false,
  submitting: false,
  exporting: false,
  importing: false,
  error: null,
};

const billsSlice = createSlice({
  name: "bills",
  initialState,
  reducers: {
    clearError: (s) => {
      s.error = null;
    },
    clearSelectedBill: (s) => {
      s.selectedBill = null;
    },
  },
  extraReducers: (builder) => {
    /* list */
    builder
      .addCase(fetchBills.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchBills.fulfilled, (s, a) => {
        s.loading = false;
        s.bills = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
        s.summary = a.payload.summary;
      })
      .addCase(fetchBills.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* form options */
    builder
      .addCase(fetchBillFormOptions.pending, (s) => {
        s.optionsLoading = true;
      })
      .addCase(fetchBillFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.formOptions = { ...a.payload, loaded: true };
      })
      .addCase(fetchBillFormOptions.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      });

    /* single */
    builder
      .addCase(fetchBillById.pending, (s) => {
        s.detailLoading = true;
        s.error = null;
      })
      .addCase(fetchBillById.fulfilled, (s, a) => {
        s.detailLoading = false;
        s.selectedBill = a.payload || null;
        const idx = s.bills.findIndex((b) => b.id === a.payload?.id);
        if (idx !== -1) s.bills[idx] = a.payload;
      })
      .addCase(fetchBillById.rejected, (s, a) => {
        s.detailLoading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(addBill.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(addBill.fulfilled, (s, a) => {
        s.submitting = false;
        s.bills.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(addBill.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updateBill.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(updateBill.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.bills.findIndex((b) => b.id === a.payload.id);
        if (idx !== -1) s.bills[idx] = a.payload;
        if (s.selectedBill?.id === a.payload.id) {
          s.selectedBill = a.payload;
        }
      })
      .addCase(updateBill.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deleteBill.pending, (s) => {
        s.submitting = true;
      })
      .addCase(deleteBill.fulfilled, (s, a) => {
        s.submitting = false;
        s.bills = s.bills.filter((b) => b.id !== a.payload);
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (s.selectedBill?.id === a.payload) s.selectedBill = null;
      })
      .addCase(deleteBill.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* status */
    builder
      .addCase(updateBillStatus.pending, (s) => {
        s.submitting = true;
      })
      .addCase(updateBillStatus.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.bills.findIndex((b) => b.id === a.payload.id);
        if (idx !== -1) s.bills[idx] = a.payload;
        if (s.selectedBill?.id === a.payload.id) {
          s.selectedBill = a.payload;
        }
      })
      .addCase(updateBillStatus.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* payments */
    builder
      .addCase(fetchBillPayments.fulfilled, (s, a) => {
        s.paymentsByBill[a.payload.id] = a.payload.payments;
        if (s.selectedBill?.id === a.payload.id) {
          s.selectedBill = {
            ...s.selectedBill,
            payments: a.payload.payments,
          };
        }
      })
      .addCase(fetchBillPayments.rejected, (s, a) => {
        s.error = a.payload;
      });

    builder
      .addCase(recordBillPayment.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(recordBillPayment.fulfilled, (s, a) => {
        s.submitting = false;
        const { id, payment, bill } = a.payload;
        if (payment) {
          const existing = s.paymentsByBill[id] || [];
          s.paymentsByBill[id] = [payment, ...existing];
        }
        if (bill) {
          const idx = s.bills.findIndex((b) => b.id === id);
          if (idx !== -1) s.bills[idx] = bill;
          if (s.selectedBill?.id === id) s.selectedBill = bill;
        }
      })
      .addCase(recordBillPayment.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* attachments */
    builder
      .addCase(deleteBillAttachment.fulfilled, (s, a) => {
        const { billId, attachmentId } = a.payload;
        if (s.selectedBill?.id === billId) {
          s.selectedBill = {
            ...s.selectedBill,
            attachments: (s.selectedBill.attachments || []).filter(
              (x) => x.id !== attachmentId
            ),
          };
        }
      })
      .addCase(deleteBillAttachment.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* PDF */
    builder
      .addCase(downloadBillPdf.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* export */
    builder
      .addCase(exportBills.pending, (s) => {
        s.exporting = true;
      })
      .addCase(exportBills.fulfilled, (s) => {
        s.exporting = false;
      })
      .addCase(exportBills.rejected, (s, a) => {
        s.exporting = false;
        s.error = a.payload;
      });

    /* import */
    builder
      .addCase(importBills.pending, (s) => {
        s.importing = true;
        s.error = null;
      })
      .addCase(importBills.fulfilled, (s) => {
        s.importing = false;
      })
      .addCase(importBills.rejected, (s, a) => {
        s.importing = false;
        s.error = a.payload;
      });

    builder
      .addCase(downloadImportTemplate.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* number settings */
    builder
      .addCase(fetchNumberSettings.fulfilled, (s, a) => {
        s.numberSettings = a.payload;
      })
      .addCase(fetchNumberSettings.rejected, (s, a) => {
        s.error = a.payload;
      })
      .addCase(updateNumberSettings.fulfilled, (s, a) => {
        s.numberSettings = a.payload;
      })
      .addCase(updateNumberSettings.rejected, (s, a) => {
        s.error = a.payload;
      });
  },
});

export const { clearError, clearSelectedBill } = billsSlice.actions;
export default billsSlice.reducer;