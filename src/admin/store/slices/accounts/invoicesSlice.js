// src/store/slices/accounts/invoicesSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient"; // Adjust path if needed

/* ---------- helpers ---------- */

const BASE = "/accounts/sales/invoices";

const fromBackendInvoice = (inv) => {
  const toDate = (v) => (v ? String(v).slice(0, 10) : "");
  if (!inv) return inv;
  return {
    id: inv.id,
    invoiceNumber: inv.invoice_number ?? inv.invoiceNumber ?? "",
    orderNumber: inv.order_number ?? inv.orderNumber ?? "",
    customerId: inv.customer_id ?? inv.customer?.id ?? inv.customerId ?? null,
customerName:
  inv.customer?.display_name ??
  inv.customer?.company_name ??
  inv.customer_name ??
  inv.customerName ??
  "",
customerEmail: inv.customer?.email ?? inv.customer_email ?? inv.customerEmail ?? "",
    invoiceDate: toDate(inv.invoice_date ?? inv.invoiceDate),
dueDate: toDate(inv.due_date ?? inv.dueDate),
    paymentTerms: inv.payment_terms ?? inv.paymentTerms ?? "",
    salesperson: inv.salesperson ?? "",
    subject: inv.subject ?? "",
    status: inv.status ?? "Draft",
    currency: inv.currency ?? "INR",
    notes: inv.notes ?? "",
    terms: inv.terms ?? "",
    discount: Number(inv.discount ?? 0),
    discountType: inv.discount_type ?? inv.discountType ?? "percentage",
    adjustment: Number(inv.adjustment ?? 0),
    subtotal: Number(inv.subtotal ?? 0),
    taxTotal: Number(inv.tax_total ?? inv.taxTotal ?? 0),
    total: Number(inv.total ?? 0),
    amountPaid: Number(inv.amount_paid ?? inv.amountPaid ?? 0),
    balanceDue: Number(inv.balance_due ?? inv.balanceDue ?? 0),
    items: (inv.items ?? []).map((it) => ({
      id: it.id ?? `item-${Math.random().toString(36).slice(2)}`,
      itemId: it.item_id ?? it.itemId ?? null,
      name: it.name ?? it.item_name ?? "",
      description: it.description ?? "",
      qty: Number(it.qty ?? it.quantity ?? 0),
      rate: Number(it.rate ?? it.selling_price ?? 0),
      currency: it.currency ?? inv.currency ?? "INR",
      tax: Number(it.tax ?? it.tax_rate ?? 0),
    })),
    attachments: inv.attachments ?? [],
    createdAt: inv.created_at ?? inv.createdAt ?? null,
    updatedAt: inv.updated_at ?? inv.updatedAt ?? null,
  };
};

const toBackendPayload = (d) => {
  const payload = {
  invoice_number: d.invoiceNumber,
  order_number: d.orderNumber || null,
  customer_id: d.customerId ?? null,
  invoice_date: d.invoiceDate,
  due_date: d.dueDate || null,
  payment_terms: d.paymentTerms || null,
  salesperson: d.salesperson || null,
  subject: d.subject || null,
  status: d.status || "Draft",
  currency: d.currency || "INR",
  notes: d.notes || null,
  terms: d.terms || null,
  discount: Number(d.discount) || 0,
  discount_type: d.discountType || "percentage",
  adjustment: Number(d.adjustment) || 0,
  subtotal: Number(d.subtotal) || 0,
  tax_total: Number(d.taxTotal) || 0,
  total: Number(d.total) || 0,
  amount_paid: Number(d.amountPaid) || 0,
  balance_due: Number(d.balanceDue) || 0,
  items: (d.items || []).map((it) => ({
    id: typeof it.id === "string" && it.id.startsWith("item-") ? undefined : it.id,
    item_id: it.itemId || null,
    name: it.name,
    description: it.description || null,
    qty: Number(it.qty) || 0,
    rate: Number(it.rate) || 0,
    currency: it.currency || d.currency || "INR",
    tax: Number(it.tax) || 0,
  })),
};

  // Note: if you need to send attachments, you must convert this object to FormData
  // If d.attachments is an array of File objects, convert to multipart/form-data
  if (d.newFiles && d.newFiles.length > 0) {
    const formData = new FormData();
    Object.keys(payload).forEach(key => {
      if (key === "items") {
        payload.items.forEach((item, index) => {
          Object.keys(item).forEach(prop => {
            if (item[prop] !== undefined && item[prop] !== null) {
              formData.append(`items[${index}][${prop}]`, item[prop]);
            }
          });
        });
      } else if (payload[key] !== null && payload[key] !== undefined) {
        formData.append(key, payload[key]);
      }
    });
    d.newFiles.forEach(file => formData.append("attachments[]", file));
    return formData;
  }

  return payload;
};

/* ---------- thunks ---------- */

export const fetchInvoiceFormOptions = createAsyncThunk(
  "invoices/fetchFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const p = data.data ?? data;
      return {
        customers: (p.customers || []).map((c) => ({
          value: c.id,
          label: c.display_name ?? c.name ?? c.label ?? "",
          email: c.email ?? "",
          baseCurrency: c.base_currency ?? c.baseCurrency ?? "INR",
          paymentTerms: c.payment_terms ?? c.paymentTerms ?? "",
        })),
        items: (p.items || []).map((it) => ({
          value: it.id,
          label: it.name ?? it.label ?? "",
          rate: Number(it.selling_price ?? it.rate ?? 0),
          description: it.sales_description ?? it.description ?? "",
          currency: it.selling_currency ?? it.currency ?? "INR",
          tax: Number(it.tax ?? 0),
        })),
        salespersons: (p.salespersons || []).map((s) => ({
          value: s.id,
          label: s.name ?? s.label ?? "",
          email: s.email ?? "",
        })),
        currencies: (p.currencies || ["INR"]).map((c) =>
          typeof c === "string" ? { value: c, label: c } : c
        ),
        paymentTerms: (p.payment_terms || []).map((t) =>
          typeof t === "string" ? { value: t, label: t } : t
        ),
        accountsReceivable: (p.accounts_receivable || ["Accounts Receivable"]).map(
          (a) => (typeof a === "string" ? { value: a, label: a } : a)
        ),
        nextInvoiceNumber: p.next_invoice_number || "",
        numberSettings: {
          autoGenerate: p.number_settings?.auto_generate ?? true,
          prefix: p.number_settings?.prefix ?? "INV-",
          nextNumber: p.number_settings?.next_number ?? "000001",
          restartFiscalYear: p.number_settings?.restart_fiscal_year ?? false,
        },
      };
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const fetchInvoices = createAsyncThunk(
  "invoices/fetchInvoices",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, { params });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator) ? paginator : paginator?.data ?? [];
      return {
        list: list.map(fromBackendInvoice),
        meta: {
          current_page: paginator?.current_page ?? 1,
          per_page: paginator?.per_page ?? 15,
          total: paginator?.total ?? list.length,
          last_page: paginator?.last_page ?? 1,
        },
      };
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const fetchInvoiceById = createAsyncThunk(
  "invoices/fetchInvoiceById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendInvoice(data.data ?? data);
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const createInvoice = createAsyncThunk(
  "invoices/createInvoice",
  async (invoiceData, { rejectWithValue }) => {
    try {
      const payload = toBackendPayload(invoiceData);
      const config = payload instanceof FormData ? { headers: { "Content-Type": "multipart/form-data" } } : {};
      const { data } = await apiClient.post(BASE, payload, config);
      return fromBackendInvoice(data.data ?? data);
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const updateInvoice = createAsyncThunk(
  "invoices/updateInvoice",
  async ({ id, ...invoiceData }, { rejectWithValue }) => {
    try {
      const payload = toBackendPayload(invoiceData);
      const config = payload instanceof FormData ? { headers: { "Content-Type": "multipart/form-data" } } : {};
      const { data } = await apiClient.put(`${BASE}/${id}`, payload, config);
      return fromBackendInvoice(data.data ?? data);
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const deleteInvoice = createAsyncThunk(
  "invoices/deleteInvoice",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const updateInvoiceStatus = createAsyncThunk(
  "invoices/updateInvoiceStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`${BASE}/${id}/status`, { status });
      return fromBackendInvoice(data.data ?? data);
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const deleteAttachment = createAsyncThunk(
  "invoices/deleteAttachment",
  async ({ invoiceId, attachmentId }, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${invoiceId}/attachments/${attachmentId}`);
      return { invoiceId, attachmentId };
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const fetchNumberSettings = createAsyncThunk(
  "invoices/fetchNumberSettings",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/number-settings`);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const saveNumberSettings = createAsyncThunk(
  "invoices/saveNumberSettings",
  async (settings, { rejectWithValue }) => {
    try {
      const payload = {
        auto_generate: settings.autoGenerate,
        prefix: settings.prefix,
        next_number: settings.nextNumber,
        restart_fiscal_year: settings.restartFiscalYear,
      };
      const { data } = await apiClient.put(`${BASE}/number-settings`, payload);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const exportInvoices = createAsyncThunk(
  "invoices/exportInvoices",
  async ({ format = "csv", ...params }, { rejectWithValue }) => {
    try {
      const endpoint = format === "pdf" ? `${BASE}/export/pdf` : `${BASE}/export/excel`;
      const query = { ...params, ...(format !== "pdf" ? { format } : {}) };
      
      const { data } = await apiClient.get(endpoint, {
        params: query,
        responseType: "blob",
      });
      return data; // Blob
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || "Export failed");
    }
  }
);

export const importInvoices = createAsyncThunk(
  "invoices/importInvoices",
  async (formData, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/import`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || "Import failed");
    }
  }
);

export const downloadInvoicePdf = createAsyncThunk(
  "invoices/downloadInvoicePdf",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}/pdf`, {
        responseType: "blob",
      });
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || "Failed to download PDF");
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  invoices: [],
  selectedInvoice: null,
  formOptions: {
    customers: [],
    items: [],
    salespersons: [],
    currencies: [],
    paymentTerms: [],
    nextInvoiceNumber: "",
    numberSettings: null,
    loaded: false,
  },
  pagination: { currentPage: 1, perPage: 15, total: 0, lastPage: 1 },
  loading: false,
  submitting: false,
  optionsLoading: false,
  error: null,
};

const invoicesSlice = createSlice({
  name: "invoices",
  initialState,
  reducers: {
    clearError: (s) => { s.error = null; },
    clearSelectedInvoice: (s) => { s.selectedInvoice = null; },
  },
  extraReducers: (builder) => {
    /* form options */
    builder
      .addCase(fetchInvoiceFormOptions.pending, (s) => { s.optionsLoading = true; })
      .addCase(fetchInvoiceFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.formOptions = { ...a.payload, loaded: true };
      })
      .addCase(fetchInvoiceFormOptions.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      });

    /* fetch list */
    builder
      .addCase(fetchInvoices.pending, (s) => { s.loading = true; s.error = null; })
      .addCase(fetchInvoices.fulfilled, (s, a) => {
        s.loading = false;
        s.invoices = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
      })
      .addCase(fetchInvoices.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* fetch one */
    builder
      .addCase(fetchInvoiceById.pending, (s) => { s.loading = true; s.error = null; })
      .addCase(fetchInvoiceById.fulfilled, (s, a) => {
        s.loading = false;
        s.selectedInvoice = a.payload;
      })
      .addCase(fetchInvoiceById.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(createInvoice.pending, (s) => { s.submitting = true; s.error = null; })
      .addCase(createInvoice.fulfilled, (s, a) => {
        s.submitting = false;
        s.invoices.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(createInvoice.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updateInvoice.pending, (s) => { s.submitting = true; s.error = null; })
      .addCase(updateInvoice.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.invoices.findIndex((i) => i.id === a.payload.id);
        if (idx !== -1) s.invoices[idx] = a.payload;
        if (s.selectedInvoice?.id === a.payload.id) s.selectedInvoice = a.payload;
      })
      .addCase(updateInvoice.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deleteInvoice.pending, (s) => { s.submitting = true; s.error = null; })
      .addCase(deleteInvoice.fulfilled, (s, a) => {
        s.submitting = false;
        s.invoices = s.invoices.filter((i) => i.id !== a.payload);
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (s.selectedInvoice?.id === a.payload) s.selectedInvoice = null;
      })
      .addCase(deleteInvoice.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update status */
    builder
      .addCase(updateInvoiceStatus.pending, (s) => { s.submitting = true; })
      .addCase(updateInvoiceStatus.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.invoices.findIndex((i) => i.id === a.payload.id);
        if (idx !== -1) s.invoices[idx] = a.payload;
        if (s.selectedInvoice?.id === a.payload.id) s.selectedInvoice = a.payload;
      })
      .addCase(updateInvoiceStatus.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete attachment */
    builder
      .addCase(deleteAttachment.fulfilled, (s, a) => {
        const { invoiceId, attachmentId } = a.payload;
        if (s.selectedInvoice && s.selectedInvoice.id === invoiceId) {
          s.selectedInvoice.attachments = s.selectedInvoice.attachments.filter(
            (att) => att.id !== attachmentId
          );
        }
      });
  },
});

export const { clearError, clearSelectedInvoice } = invoicesSlice.actions;
export default invoicesSlice.reducer;