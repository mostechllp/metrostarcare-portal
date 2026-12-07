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
  attachment_document_id: d.attachment_document_id ?? null,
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
  async (arg, { rejectWithValue }) => {
    const id = typeof arg === "object" && arg !== null ? arg.id : arg;
    const preview = typeof arg === "object" && arg !== null ? Boolean(arg.preview) : false;
    try {
      const { data } = await apiClient.get(`${BASE}/${id}/pdf`, {
        params: preview ? { preview: 1 } : undefined,
        responseType: "blob",
      });
      return data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || "Failed to download PDF");
    }
  }
);

export const sendInvoiceEmail = createAsyncThunk(
  "invoices/sendInvoiceEmail",
  async ({ id, to, cc, subject, message, attach_pdf = true }, { rejectWithValue }) => {
    try {
      const payload = { attach_pdf: Boolean(attach_pdf) };
      if (to && String(to).trim()) payload.to = String(to).trim();
      if (Array.isArray(cc) && cc.length > 0) payload.cc = cc;
      if (subject && String(subject).trim()) payload.subject = String(subject).trim();
      if (message && String(message).trim()) payload.message = String(message).trim();

      const { data } = await apiClient.post(`${BASE}/${id}/send-email`, payload);
      const raw = data?.data ?? data?.invoice ?? data;
      const invoice =
        raw && typeof raw === "object" && raw.id
          ? fromBackendInvoice(raw)
          : null;
      return { id, invoice, message: data?.message || "Invoice sent successfully" };
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || "Failed to send invoice email");
    }
  }
);

export const recordInvoicePayment = createAsyncThunk(
  "invoices/recordInvoicePayment",
  async (
    { id, amount, payment_date, payment_mode, reference_number, deposit_to, notes },
    { rejectWithValue }
  ) => {
    try {
      const payload = {
        amount: Number(amount),
        payment_date,
        payment_mode,
      };
      if (reference_number) payload.reference_number = reference_number;
      if (deposit_to) payload.deposit_to = deposit_to;
      if (notes) payload.notes = notes;

      const { data } = await apiClient.post(`${BASE}/${id}/record-payment`, payload);
      const raw = data?.data ?? data;
      const rawInvoice = raw?.invoice ?? (raw?.invoice_number !== undefined || raw?.balance_due !== undefined ? raw : null);
      const invoice = rawInvoice ? fromBackendInvoice(rawInvoice) : null;
      return {
        id,
        invoice,
        payment: raw?.payment ?? null,
        message: data?.message || "Payment recorded successfully",
      };
    } catch (err) {
      const errData = err.response?.data;
      const firstFieldError = errData?.errors && Object.values(errData.errors).flat()[0];
      return rejectWithValue(firstFieldError || errData?.message || err.message || "Failed to record payment");
    }
  }
);

export const fetchInvoicePayments = createAsyncThunk(
  "invoices/fetchInvoicePayments",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}/payments`);
      const raw = data?.data ?? data;
      const list = Array.isArray(raw) ? raw : raw?.data ?? [];
      return list.map((p, idx) => ({
        id: p.id ?? `pay-${idx}`,
        amount: Number(p.amount ?? p.amount_received ?? 0),
        paymentDate: p.payment_date ? String(p.payment_date).slice(0, 10) : (p.paymentDate ?? ""),
        paymentMode: p.payment_mode ?? p.paymentMode ?? "",
        referenceNumber: p.reference_number ?? p.referenceNumber ?? "",
        depositTo: p.deposit_to ?? p.depositTo ?? "",
        notes: p.notes ?? p.internal_notes ?? "",
        createdAt: p.created_at ?? p.createdAt ?? null,
      }));
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message || "Failed to fetch invoice payments");
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  invoices: [],
  selectedInvoice: null,
  invoicePayments: [],
  paymentsLoading: false,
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
    clearSelectedInvoice: (s) => { s.selectedInvoice = null; s.invoicePayments = []; },
    clearInvoicePayments: (s) => { s.invoicePayments = []; },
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

    /* send invoice email */
    builder
      .addCase(sendInvoiceEmail.pending, (s) => { s.submitting = true; s.error = null; })
      .addCase(sendInvoiceEmail.fulfilled, (s, a) => {
        s.submitting = false;
        const { id, invoice } = a.payload;
        if (invoice) {
          const idx = s.invoices.findIndex((i) => i.id === invoice.id);
          if (idx !== -1) s.invoices[idx] = invoice;
          if (s.selectedInvoice?.id === invoice.id) s.selectedInvoice = invoice;
        } else {
          const idx = s.invoices.findIndex((i) => i.id === id);
          if (idx !== -1 && s.invoices[idx].status === "Draft") {
            s.invoices[idx].status = "Sent";
          }
          if (s.selectedInvoice?.id === id && s.selectedInvoice.status === "Draft") {
            s.selectedInvoice.status = "Sent";
          }
        }
      })
      .addCase(sendInvoiceEmail.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* record payment */
    builder
      .addCase(recordInvoicePayment.pending, (s) => { s.submitting = true; s.error = null; })
      .addCase(recordInvoicePayment.fulfilled, (s, a) => {
        s.submitting = false;
        const { invoice } = a.payload;
        if (invoice) {
          const idx = s.invoices.findIndex((i) => i.id === invoice.id);
          if (idx !== -1) s.invoices[idx] = invoice;
          if (s.selectedInvoice?.id === invoice.id) s.selectedInvoice = invoice;
        }
      })
      .addCase(recordInvoicePayment.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* fetch invoice payments */
    builder
      .addCase(fetchInvoicePayments.pending, (s) => {
        s.paymentsLoading = true;
      })
      .addCase(fetchInvoicePayments.fulfilled, (s, a) => {
        s.paymentsLoading = false;
        s.invoicePayments = a.payload;
      })
      .addCase(fetchInvoicePayments.rejected, (s) => {
        s.paymentsLoading = false;
      });
  },
});

export const { clearError, clearSelectedInvoice, clearInvoicePayments } = invoicesSlice.actions;
export default invoicesSlice.reducer;