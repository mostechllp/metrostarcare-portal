// src/store/slices/accounts/creditNotesSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

/* ---------- helpers ---------- */

const BASE = "/accounts/revenue/credit-notes";

const toDate = (v) => (v ? String(v).slice(0, 10) : "");
const toNumber = (v) => Number(v) || 0;
const toBool = (v) => Boolean(v);

/* ---- camelCase formData → snake_case payload ---- */

const buildItemPayload = (item) => ({
  item_id: item.itemId ?? null,   // ✅
  item_name: item.name ?? item.itemName ?? null,
  description: item.description ?? null,
  account: item.account ?? null,
  qty: toNumber(item.qty),
  rate: toNumber(item.rate),
  currency: item.currency || "INR",
  tax: toNumber(item.tax),
  amount: toNumber(item.qty) * toNumber(item.rate),
});

const buildCreditNotePayload = (d) => ({
  customer_id: d.customerId ?? null,
  credit_note_number: d.creditNoteNumber ?? null,
  credit_note_date: d.date ?? null,
  reference_number: d.reference ?? null,
  status: (d.status || "draft").toLowerCase(),
  currency: d.currency || "INR",
  subject: d.subject ?? null,
  salesperson: d.salesperson ?? null,
  items: (d.items || []).map(buildItemPayload),
  discount: toNumber(d.discount),
  discount_type: d.discountType === "percentage" ? "percent" : "amount",
  adjustment: toNumber(d.adjustment),
  subtotal: toNumber(d.subtotal),
  tax_total: toNumber(d.taxTotal),
  total: toNumber(d.total),
  notes: d.notes ?? null,
  terms: d.terms ?? null,
});

/* ---- snake_case → camelCase (UI shape) ---- */

const fromBackendItem = (item, idx) => ({
  id: item.id ?? `item-${idx}`,
  itemId: item.item_id ?? item.itemId ?? null,          // ✅ add
  name: item.item_name ?? item.itemName ?? item.name ?? "",
  description: item.description ?? "",
  account: item.account ?? item.account_name ?? "Sales",
  qty: toNumber(item.qty ?? item.quantity),
  rate: toNumber(item.rate),
  currency: item.currency ?? "INR",
  tax: toNumber(item.tax ?? item.tax_rate ?? item.gst_percent),  // ✅ gst_percent
});

const fromBackendCreditNote = (n) => {
  if (!n) return n;

  const items = (n.items || []).map(fromBackendItem);
  const subtotal =
    toNumber(n.subtotal) || items.reduce((a, i) => a + i.qty * i.rate, 0);
  const taxTotal =
    toNumber(n.gst_total) ||                                        // ✅
    toNumber(n.tax_total) ||
    items.reduce((a, i) => a + i.qty * i.rate * (i.tax / 100), 0);

  const apiDiscountType = n.discount_type ?? n.discountType;

  return {
    id: n.id,
    creditNoteNumber: n.credit_note_number ?? n.creditNoteNumber ?? "",
    customerId: n.customer_id ?? n.customer?.id ?? null,
    customerName:
      n.customer?.display_name ??
      n.customer?.company_name ??
      n.customer_name ??
      n.customerName ??
      "",
    customerEmail: n.customer?.email ?? n.customer_email ?? "",
    date: toDate(n.credit_note_date ?? n.date),
    reference: n.reference_number ?? n.reference ?? "",
    status: n.status
      ? n.status.charAt(0).toUpperCase() + n.status.slice(1)
      : "Draft",
    currency: n.currency ?? "INR",
    subject: n.subject ?? "",

    // ✅ salesperson — API sends name/id, not a string in `salesperson`
    salesperson:
      n.salesperson_name ??
      n.salesperson?.name ??
      (n.salesperson_id != null ? String(n.salesperson_id) : "") ??
      "",
    salespersonId: n.salesperson_id ?? n.salesperson?.id ?? null,

    items,

    // ✅ discount — value lives in discount_value
    discount: toNumber(n.discount_value ?? n.discount),
    // ✅ normalize "percent" → "percentage" for the UI toggle
    discountType:
      apiDiscountType === "percent" || apiDiscountType === "percentage"
        ? "percentage"
        : apiDiscountType === "fixed" || apiDiscountType === "amount"
          ? "amount"
          : "percentage",
    adjustment: toNumber(n.adjustment),
    subtotal,
    taxTotal,
    total: toNumber(n.total) || subtotal + taxTotal,

    // ✅ notes / terms — API returns customer_notes / terms_and_conditions
    notes: n.customer_notes ?? n.notes ?? "",
    terms: n.terms_and_conditions ?? n.terms ?? "",

    creditsRemaining: toNumber(
      n.credits_remaining ?? n.creditsRemaining ?? n.total
    ),
    appliedInvoices: n.applied_invoices ?? n.appliedInvoices ?? [],
    createdAt: n.created_at ?? null,
    updatedAt: n.updated_at ?? null,
  };
};

const apiError = (err, fallback) => {
  const data = err.response?.data;
  const firstFieldError = data?.errors && Object.values(data.errors).flat()[0];
  return firstFieldError || data?.message || err.message || fallback;
};

/* ---------- thunks ---------- */

export const fetchCreditNotes = createAsyncThunk(
  "creditNotes/fetchCreditNotes",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, { params });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator) ? paginator : paginator?.data ?? [];
      return {
        list: list.map(fromBackendCreditNote),
        meta: {
          current_page: paginator?.current_page ?? 1,
          per_page: paginator?.per_page ?? list.length,
          total: paginator?.total ?? list.length,
          last_page: paginator?.last_page ?? 1,
        },
        summary: data?.summary ?? null, // optional KPI summary block
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch credit notes"));
    }
  }
);

export const fetchCreditNoteById = createAsyncThunk(
  "creditNotes/fetchCreditNoteById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendCreditNote(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch credit note"));
    }
  }
);

export const createCreditNote = createAsyncThunk(
  "creditNotes/createCreditNote",
  async (noteData, { rejectWithValue }) => {
    try {
      const payload = buildCreditNotePayload(noteData);
      const { data } = await apiClient.post(BASE, payload);
      return fromBackendCreditNote(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to create credit note"));
    }
  }
);

export const updateCreditNote = createAsyncThunk(
  "creditNotes/updateCreditNote",
  async ({ id, ...noteData }, { rejectWithValue }) => {
    try {
      const payload = buildCreditNotePayload(noteData);
      const { data } = await apiClient.put(`${BASE}/${id}`, payload);
      return fromBackendCreditNote(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update credit note"));
    }
  }
);

export const deleteCreditNote = createAsyncThunk(
  "creditNotes/deleteCreditNote",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete credit note"));
    }
  }
);

export const updateCreditNoteStatus = createAsyncThunk(
  "creditNotes/updateCreditNoteStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`${BASE}/${id}/status`, {
        status: String(status).toLowerCase(),
      });
      return fromBackendCreditNote(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update status"));
    }
  }
);

export const fetchCreditNoteFormOptions = createAsyncThunk(
  "creditNotes/fetchCreditNoteFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const p = data.data ?? data;
      return {
        next_credit_note_number: p.next_credit_note_number ?? "",
        currencies: Array.isArray(p.currencies) ? p.currencies : ["INR"],
        accounts: Array.isArray(p.accounts) ? p.accounts : [],
        // ✅ ADD items (this was missing entirely)
        items: (p.items || []).map((it) =>
          typeof it === "string"
            ? { value: it, label: it }
            : {
                value: it.id ?? it.value,
                label: it.name ?? it.label ?? "",
                rate: Number(it.selling_price ?? it.rate ?? 0),
                description: it.sales_description ?? it.description ?? "",
                currency: it.selling_currency ?? it.currency ?? "INR",
                account: it.sales_account ?? it.account ?? "",
                tax: Number(it.tax ?? 0),
              }
        ),
        default_notes: p.default_notes ?? p.defaults?.customer_notes ?? "",
        default_terms: p.default_terms ?? p.defaults?.terms_and_conditions ?? "",
        default_currency:
          p.default_currency ?? p.defaults?.currency ?? "INR",
        salespersons: Array.isArray(p.salespersons) ? p.salespersons : [],
        customers: (p.customers || []).map((c) =>
          typeof c === "string"
            ? { value: c, label: c }
            : {
                value: c.id ?? c.value,
                label: c.display_name ?? c.name ?? c.label,
                email: c.email ?? "",
                baseCurrency: c.base_currency ?? c.baseCurrency ?? "INR",
              }
        ),
        // also carry over account defaults so we can seed the first row
        defaults: p.defaults ?? null,
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch form options"));
    }
  }
);

export const fetchCustomerDetails = createAsyncThunk(
  "creditNotes/fetchCustomerDetails",
  async (customerId, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/customer-details/${customerId}`);
      const p = data.data ?? data;
      return {
        id: p.id ?? customerId,
        name: p.display_name ?? p.name ?? "",
        email: p.email ?? "",
        baseCurrency: p.base_currency ?? p.baseCurrency ?? "INR",
        unusedCredits: toNumber(p.unused_credits ?? p.unusedCredits),
        billingAddress: p.billing_address ?? p.billingAddress ?? null,
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch customer details"));
    }
  }
);

export const fetchNumberPreferences = createAsyncThunk(
  "creditNotes/fetchNumberPreferences",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/number-preferences`);
      const p = data.data ?? data;
      return {
        autoGenerate: toBool(p.auto_generate ?? p.autoGenerate ?? true),
        prefix: p.prefix ?? "CN-",
        nextNumber: p.next_number ?? p.nextNumber ?? "000001",
        restartFiscalYear: toBool(p.restart_fiscal_year ?? p.restartFiscalYear),
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch number preferences"));
    }
  }
);

export const updateNumberPreferences = createAsyncThunk(
  "creditNotes/updateNumberPreferences",
  async (prefs, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.put(`${BASE}/number-preferences`, {
        auto_generate: toBool(prefs.autoGenerate),
        prefix: prefs.prefix,
        next_number: prefs.nextNumber,
        restart_fiscal_year: toBool(prefs.restartFiscalYear),
      });
      const p = data.data ?? data;
      return {
        autoGenerate: toBool(p.auto_generate ?? prefs.autoGenerate),
        prefix: p.prefix ?? prefs.prefix,
        nextNumber: p.next_number ?? prefs.nextNumber,
        restartFiscalYear: toBool(p.restart_fiscal_year ?? prefs.restartFiscalYear),
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update number preferences"));
    }
  }
);

export const exportCreditNotes = createAsyncThunk(
  "creditNotes/exportCreditNotes",
  async (params, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/export/excel`, {
        params,
        responseType: "blob",
      });
      return data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to export credit notes"));
    }
  }
);

export const exportCreditNotesPdf = createAsyncThunk(
  "creditNotes/exportCreditNotesPdf",
  async (params, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/export/pdf`, {
        params,
        responseType: "blob",
      });
      return data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to export credit notes PDF"));
    }
  }
);

export const importCreditNotes = createAsyncThunk(
  "creditNotes/importCreditNotes",
  async (formData, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/import`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to import credit notes"));
    }
  }
);

export const downloadCreditNotePdf = createAsyncThunk(
  "creditNotes/downloadCreditNotePdf",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}/pdf`, {
        responseType: "blob",
      });
      return { id, blob: data };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to download PDF"));
    }
  }
);

/* ---------- email preview / send email ---------- */

export const fetchCreditNoteEmailPreview = createAsyncThunk(
  "creditNotes/fetchCreditNoteEmailPreview",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}/email-preview`);
      return data?.data ?? data ?? {};
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load email preview"));
    }
  }
);

export const sendCreditNoteEmail = createAsyncThunk(
  "creditNotes/sendCreditNoteEmail",
  async (
    { id, to, cc, subject, message, attach_pdf = true },
    { rejectWithValue }
  ) => {
    try {
      // Normalise cc into an array of non-empty strings (same shape as quotes)
      const ccList = Array.isArray(cc)
        ? cc.map((s) => String(s).trim()).filter(Boolean)
        : typeof cc === "string"
          ? cc
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean)
          : [];

      const payload = { attach_pdf: Boolean(attach_pdf) };
      if (to && String(to).trim()) payload.to = String(to).trim();
      if (ccList.length > 0) payload.cc = ccList;
      if (subject && String(subject).trim())
        payload.subject = String(subject).trim();
      if (message && String(message).trim())
        payload.message = String(message).trim();

      const { data } = await apiClient.post(
        `${BASE}/${id}/send-email`,
        payload
      );

      // Same resilient shape as the quotes version:
      // the API may return { quote }, { credit_note }, { data: {...} }, or just { id }
      const rawNote =
        data?.data?.credit_note ??
        data?.credit_note ??
        (data?.data?.id ? data.data : null) ??
        (data?.credit_note?.id ? data.credit_note : null) ??
        (data?.id ? data : null);

      return {
        id,
        creditNote: rawNote ? fromBackendCreditNote(rawNote) : null,
        message: data?.message || "Credit note sent via email",
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to send credit note email")
      );
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  creditNotes: [],
  selectedNote: null,
  pagination: { currentPage: 1, perPage: 25, total: 0, lastPage: 1 },
  summary: null,
  formOptions: {
    next_credit_note_number: "",
    currencies: ["INR"],
    accounts: [],
    items: [],  
    default_notes: "",
    default_terms: "",
    default_currency: "INR",
    salespersons: [],
    customers: [],
    defaults: null,
    loaded: false,
  },
  customerDetails: null,
  numberPreferences: {
    autoGenerate: true,
    prefix: "CN-",
    nextNumber: "000001",
    restartFiscalYear: false,
    loaded: false,
  },
  emailPreview: null,
  emailPreviewLoading: false,
  emailPreviewError: null,
  sendingEmail: false,
  loading: false,
  submitting: false,
  optionsLoading: false,
  pdfLoading: false,
  error: null,
};

const creditNotesSlice = createSlice({
  name: "creditNotes",
  initialState,
  reducers: {
    clearError: (s) => {
      s.error = null;
    },
    clearSelectedNote: (s) => {
      s.selectedNote = null;
    },
    clearCustomerDetails: (s) => {
      s.customerDetails = null;
    },
        clearEmailPreview: (s) => {
      s.emailPreview = null;
      s.emailPreviewError = null;
      s.emailPreviewLoading = false;
    },
  },
  extraReducers: (builder) => {
    /* fetch list */
    builder
      .addCase(fetchCreditNotes.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchCreditNotes.fulfilled, (s, a) => {
        s.loading = false;
        s.creditNotes = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
        s.summary = a.payload.summary;
      })
      .addCase(fetchCreditNotes.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* fetch one */
    builder
      .addCase(fetchCreditNoteById.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchCreditNoteById.fulfilled, (s, a) => {
        s.loading = false;
        s.selectedNote = a.payload || null;
      })
      .addCase(fetchCreditNoteById.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(createCreditNote.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(createCreditNote.fulfilled, (s, a) => {
        s.submitting = false;
        s.creditNotes.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(createCreditNote.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updateCreditNote.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(updateCreditNote.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.creditNotes.findIndex((n) => n.id === a.payload.id);
        if (idx !== -1) s.creditNotes[idx] = a.payload;
        if (s.selectedNote?.id === a.payload.id) s.selectedNote = a.payload;
      })
      .addCase(updateCreditNote.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deleteCreditNote.pending, (s) => {
        s.submitting = true;
      })
      .addCase(deleteCreditNote.fulfilled, (s, a) => {
        s.submitting = false;
        s.creditNotes = s.creditNotes.filter((n) => n.id !== a.payload);
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (s.selectedNote?.id === a.payload) s.selectedNote = null;
      })
      .addCase(deleteCreditNote.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* status */
    builder
      .addCase(updateCreditNoteStatus.pending, (s) => {
        s.submitting = true;
      })
      .addCase(updateCreditNoteStatus.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.creditNotes.findIndex((n) => n.id === a.payload.id);
        if (idx !== -1) s.creditNotes[idx] = a.payload;
        if (s.selectedNote?.id === a.payload.id) s.selectedNote = a.payload;
      })
      .addCase(updateCreditNoteStatus.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* form options */
    builder
      .addCase(fetchCreditNoteFormOptions.pending, (s) => {
        s.optionsLoading = true;
      })
      .addCase(fetchCreditNoteFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.formOptions = { ...a.payload, loaded: true };
      })
      .addCase(fetchCreditNoteFormOptions.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      });

    /* customer details */
    builder
      .addCase(fetchCustomerDetails.pending, (s) => {
        s.error = null;
      })
      .addCase(fetchCustomerDetails.fulfilled, (s, a) => {
        s.customerDetails = a.payload;
      })
      .addCase(fetchCustomerDetails.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* number preferences */
    builder
      .addCase(fetchNumberPreferences.fulfilled, (s, a) => {
        s.numberPreferences = { ...a.payload, loaded: true };
      })
      .addCase(updateNumberPreferences.fulfilled, (s, a) => {
        s.numberPreferences = { ...a.payload, loaded: true };
      });

    /* pdf download */
    builder
      .addCase(downloadCreditNotePdf.pending, (s) => {
        s.pdfLoading = true;
      })
      .addCase(downloadCreditNotePdf.fulfilled, (s) => {
        s.pdfLoading = false;
      })
      .addCase(downloadCreditNotePdf.rejected, (s) => {
        s.pdfLoading = false;
      });

    /* import */
    builder
      .addCase(importCreditNotes.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(importCreditNotes.fulfilled, (s) => {
        s.submitting = false;
      })
      .addCase(importCreditNotes.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });
          /* email preview */
    builder
      .addCase(fetchCreditNoteEmailPreview.pending, (s) => {
        s.emailPreviewLoading = true;
        s.emailPreviewError = null;
      })
      .addCase(fetchCreditNoteEmailPreview.fulfilled, (s, a) => {
        s.emailPreviewLoading = false;
        s.emailPreview = a.payload;
      })
      .addCase(fetchCreditNoteEmailPreview.rejected, (s, a) => {
        s.emailPreviewLoading = false;
        s.emailPreviewError = a.payload;
      });

    /* send email */
    builder
      .addCase(sendCreditNoteEmail.pending, (s) => {
        s.sendingEmail = true;
        s.error = null;
      })
      .addCase(sendCreditNoteEmail.fulfilled, (s, a) => {
        s.sendingEmail = false;
        const { id, creditNote } = a.payload;
        if (creditNote) {
          const idx = s.creditNotes.findIndex((n) => n.id === creditNote.id);
          if (idx !== -1) s.creditNotes[idx] = creditNote;
          if (s.selectedNote?.id === creditNote.id) {
            s.selectedNote = creditNote;
          }
        } else {
          // Optimistic fallback: mark Draft → Open (mirrors quotes Draft → Sent)
          const markOpenIfDraft = (target) => {
            if (!target) return;
            if (String(target.status).toLowerCase() === "draft") {
              target.status = "Open";
            }
          };
          const idx = s.creditNotes.findIndex((n) => n.id === id);
          if (idx !== -1) markOpenIfDraft(s.creditNotes[idx]);
          if (s.selectedNote?.id === id) markOpenIfDraft(s.selectedNote);
        }
      })
      .addCase(sendCreditNoteEmail.rejected, (s, a) => {
        s.sendingEmail = false;
        s.error = a.payload;
      });
  },
});

export const { clearError, clearSelectedNote, clearCustomerDetails, clearEmailPreview, } =
  creditNotesSlice.actions;
export default creditNotesSlice.reducer;