// src/store/slices/accounts/quotesSlice.js
import { createSlice, createAsyncThunk, nanoid } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

/* ---------- helpers ---------- */

const BASE = "/accounts/revenue/quotes";

const toDate = (v) => (v ? String(v).slice(0, 10) : "");

const fromBackendQuote = (q) => {
  if (!q) return q;
  const apiDiscountType = q.discount_type ?? q.discountType;
  const rawAttachments = q.attachments ?? q.documents ?? [];
  return {
    id: q.id,
    quoteNumber: q.quote_number ?? q.quoteNumber ?? "",
    referenceNumber: q.reference_number ?? q.referenceNumber ?? "",
    customerId: q.customer_id ?? q.customerId ?? null,
    customerName: q.customer_name ?? q.customer?.display_name ?? "",
    customerEmail: q.customer?.email ?? q.customer_email ?? "",
    date: toDate(q.quote_date ?? q.date),
    expiryDate: toDate(q.expiry_date ?? q.expiryDate),
    status: q.status ?? "draft",
    currency: q.currency ?? "INR",
    notes: q.customer_notes ?? q.notes ?? "",
    terms: q.terms_and_conditions ?? q.terms ?? "",
    discount: Number(q.discount_value ?? q.discount ?? 0),
    discountType:
      apiDiscountType === "fixed" || apiDiscountType === "amount"
        ? "amount"
        : "percentage",
    adjustment: Number(q.adjustment ?? 0),
    subtotal: Number(q.subtotal ?? 0),
    taxTotal: Number(q.gst_total ?? q.tax_total ?? 0),
    total: Number(q.total ?? 0),
    items: (q.items ?? []).map((it) => ({
      id: it.id ?? `item-${nanoid()}`,
      itemId: it.item_id ?? it.itemId ?? null,
      name: it.item_name ?? it.name ?? it.item?.name ?? "",
      description: it.description ?? "",
      qty: Number(it.quantity ?? it.qty ?? 0),
      rate: Number(it.rate ?? 0),
      currency: it.currency ?? q.currency ?? "INR",
      tax: Number(it.gst_percent ?? it.tax ?? 0),
    })),
    createdAt: q.created_at ?? null,
    updatedAt: q.updated_at ?? null,
    salesOrderId:
      q.sales_order_id ?? q.salesOrderId ?? q.converted_sales_order_id ?? null,
    salesOrderNumber: q.sales_order_number ?? q.salesOrderNumber ?? null,
    isConvertedToSalesOrder: Boolean(
      q.is_converted_to_sales_order ??
      q.isConvertedToSalesOrder ??
      q.sales_order_id ??
      q.sales_order_number,
    ),
    convertedAt: q.converted_at ?? q.convertedAt ?? null,

    // Invoice conversion
    invoiceId: q.invoice_id ?? q.invoiceId ?? null,
    invoiceNumber: q.invoice_number ?? q.invoiceNumber ?? null,
    isConvertedToInvoice: Boolean(
      q.is_converted_to_invoice ??
      q.isConvertedToInvoice ??
      q.invoice_id ??
      q.invoice_number,
    ),
    attachments: rawAttachments, 
  };
};

const toBackendPayload = (d) => {
  const discountType = d.discountType === "amount" ? "fixed" : "percent";
  return {
    quote_number: d.quoteNumber,
    reference_number: d.referenceNumber || null,
    customer_id: d.customerId || null,
    customer_name: d.customerName || null,
    date: d.date,
    quote_date: d.date,
    expiry_date: d.expiryDate,
    status: d.status,
    currency: d.currency,
    notes: d.notes || null,
    customer_notes: d.notes || null,
    terms: d.terms || null,
    terms_and_conditions: d.terms || null,
    discount: Number(d.discount) || 0,
    discount_value: Number(d.discount) || 0,
    discount_type: discountType,
    adjustment: Number(d.adjustment) || 0,
    subtotal: Number(d.subtotal) || 0,
    tax_total: Number(d.taxTotal) || 0,
    gst_total: Number(d.taxTotal) || 0,
    total: Number(d.total) || 0,
    items: (d.items || []).map((it) => ({
      id:
        typeof it.id === "string" && it.id.startsWith("item-")
          ? undefined
          : it.id,
      item_id: it.itemId || null,
      item_name: it.name,
      description: it.description || null,
      qty: Number(it.qty) || 0,
      quantity: Number(it.qty) || 0,
      rate: Number(it.rate) || 0,
      currency: it.currency || d.currency || "INR",
      tax: Number(it.tax) || 0,
      gst_percent: Number(it.tax) || 0,
      amount: (Number(it.qty) || 0) * (Number(it.rate) || 0),
    })),
    attachment_document_id: d.attachment_document_id ?? null,
  };
};

const apiError = (err, fallback) => {
  const data = err.response?.data;
  const firstFieldError = data?.errors && Object.values(data.errors).flat()[0];
  return firstFieldError || data?.message || err.message || fallback;
};

/* ---------- thunks ---------- */

export const fetchQuotes = createAsyncThunk(
  "quotes/fetchQuotes",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, { params });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator)
        ? paginator
        : (paginator?.data ?? []);
      return {
        list: list.map(fromBackendQuote),
        meta: {
          current_page: paginator?.current_page ?? 1,
          per_page: paginator?.per_page ?? list.length,
          total: paginator?.total ?? list.length,
          last_page: paginator?.last_page ?? 1,
        },
      };
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || err.message || "Failed to fetch quotes",
      );
    }
  },
);

export const fetchQuoteById = createAsyncThunk(
  "quotes/fetchQuoteById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendQuote(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || err.message || "Failed to fetch quote",
      );
    }
  },
);

export const fetchQuoteFormOptions = createAsyncThunk(
  "quotes/fetchQuoteFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const p = data.data ?? data;
      return {
        customers: (p.customers || []).map((c) =>
          typeof c === "string"
            ? { value: c, label: c }
            : {
                value: c.id ?? c.value,
                label: c.name ?? c.display_name ?? c.label,
              },
        ),
        items: (p.items || []).map((it) =>
          typeof it === "string"
            ? { value: it, label: it }
            : {
                value: it.id ?? it.value,
                label: it.name ?? it.label,
                rate: it.selling_price ?? it.rate ?? 0,
                description: it.sales_description ?? it.description ?? "",
                currency: it.selling_currency ?? it.currency ?? "INR",
                tax: it.tax ?? 0,
              },
        ),
        currencies: Array.isArray(p.currencies) ? p.currencies : ["INR"],
        statuses: Array.isArray(p.statuses)
          ? p.statuses
          : ["draft", "sent", "accepted", "declined", "expired"],
        terms: Array.isArray(p.terms) ? p.terms : [],
      };
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message ||
          err.message ||
          "Failed to fetch form options",
      );
    }
  },
);

export const fetchCustomerDetails = createAsyncThunk(
  "quotes/fetchCustomerDetails",
  async (customerId, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(
        `${BASE}/customer-details/${customerId}`,
      );
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message ||
          err.message ||
          "Failed to fetch customer details",
      );
    }
  },
);

export const createQuote = createAsyncThunk(
  "quotes/createQuote",
  async (quoteData, { rejectWithValue }) => {
    try {
      const payload = toBackendPayload(quoteData);
      const { data } = await apiClient.post(BASE, payload);
      return fromBackendQuote(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to create quote"));
    }
  },
);

export const updateQuote = createAsyncThunk(
  "quotes/updateQuote",
  async ({ id, ...quoteData }, { rejectWithValue }) => {
    try {
      const payload = toBackendPayload(quoteData);
      const { data } = await apiClient.patch(`${BASE}/${id}`, payload);
      return fromBackendQuote(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update quote"));
    }
  },
);

export const deleteQuote = createAsyncThunk(
  "quotes/deleteQuote",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || err.message || "Failed to delete quote",
      );
    }
  },
);

export const updateQuoteStatus = createAsyncThunk(
  "quotes/updateQuoteStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      // ✅ Use the dedicated /status endpoint per API spec
      const { data } = await apiClient.patch(`${BASE}/${id}/status`, {
        status,
      });
      return fromBackendQuote(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message ||
          err.message ||
          "Failed to update quote status",
      );
    }
  },
);

/* ---------- number preferences ---------- */

export const fetchNumberPreferences = createAsyncThunk(
  "quotes/fetchNumberPreferences",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/number-preferences`);
      const p = data.data ?? data;
      return {
        autoGenerate: p.auto_generate ?? p.autoGenerate ?? true,
        prefix: p.prefix ?? "QT-",
        nextNumber: p.next_number ?? p.nextNumber ?? "000002",
        restartFiscalYear:
          p.restart_fiscal_year ?? p.restartFiscalYear ?? false,
      };
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message ||
          err.message ||
          "Failed to fetch number preferences",
      );
    }
  },
);

export const saveNumberPreferences = createAsyncThunk(
  "quotes/saveNumberPreferences",
  async (prefs, { rejectWithValue }) => {
    try {
      const payload = {
        auto_generate: prefs.autoGenerate,
        prefix: prefs.prefix,
        next_number: prefs.nextNumber,
        restart_fiscal_year: prefs.restartFiscalYear,
      };
      const { data } = await apiClient.put(
        `${BASE}/number-preferences`,
        payload,
      );
      const p = data.data ?? data;
      return {
        autoGenerate: p.auto_generate ?? p.autoGenerate ?? true,
        prefix: p.prefix ?? "QT-",
        nextNumber: p.next_number ?? p.nextNumber ?? "000002",
        restartFiscalYear:
          p.restart_fiscal_year ?? p.restartFiscalYear ?? false,
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to save number preferences"),
      );
    }
  },
);

/* ---------- export / import / pdf ---------- */

export const exportQuotes = createAsyncThunk(
  "quotes/exportQuotes",
  async ({ format = "csv", ...params }, { rejectWithValue }) => {
    try {
      const endpoint =
        format === "pdf" ? `${BASE}/export/pdf` : `${BASE}/export/excel`;

      const query = {
        ...params,
        ...(format !== "pdf" ? { format } : {}),
      };

      const { data } = await apiClient.get(endpoint, {
        params: query,
        responseType: "blob",
      });
      return data; // Blob
    } catch (err) {
      // If server returned a JSON error inside a blob, try to parse it
      if (err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const json = JSON.parse(text);
          return rejectWithValue(json.message || "Export failed");
        } catch {
          /* ignore */
        }
      }
      return rejectWithValue(
        err.response?.data?.message || err.message || "Export failed",
      );
    }
  },
);

export const importQuotes = createAsyncThunk(
  "quotes/importQuotes",
  async (formData, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/import`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Import failed"));
    }
  },
);

export const downloadQuotePdf = createAsyncThunk(
  "quotes/downloadQuotePdf",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}/pdf`, {
        responseType: "blob",
      });
      return data;
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || err.message || "Failed to download PDF",
      );
    }
  },
);

/* ---------- email preview / send email / convert ---------- */

export const fetchQuoteEmailPreview = createAsyncThunk(
  "quotes/fetchQuoteEmailPreview",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}/email-preview`);
      return data?.data ?? data ?? {};
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load email preview"));
    }
  },
);

export const sendQuoteEmail = createAsyncThunk(
  "quotes/sendQuoteEmail",
  async (
    { id, to, cc, subject, message, attach_pdf = true },
    { rejectWithValue },
  ) => {
    try {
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
        payload,
      );
      const rawQuote =
        data?.data?.quote ??
        (data?.data?.id ? data.data : null) ??
        (data?.quote?.id ? data.quote : null) ??
        (data?.id ? data : null);

      return {
        id,
        quote: rawQuote ? fromBackendQuote(rawQuote) : null,
        message: data?.message || "Quote sent via email",
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to send quote email"));
    }
  },
);

export const convertQuoteToSalesOrder = createAsyncThunk(
  "quotes/convertQuoteToSalesOrder",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(
        `${BASE}/${id}/convert-to-sales-order`,
      );
      const raw = data?.data ?? data ?? {};
      const rawQuote = raw.quote?.id
        ? raw.quote
        : raw.id && (raw.quote_number || raw.quoteNumber)
          ? raw
          : null;
      const salesOrder =
        raw.sales_order ??
        raw.salesOrder ??
        (raw.id && !(raw.quote_number || raw.quoteNumber) ? raw : null);
      const salesOrderId =
        salesOrder?.id ?? raw.sales_order_id ?? raw.salesOrderId ?? null;

      return {
        id,
        quote: rawQuote ? fromBackendQuote(rawQuote) : null,
        salesOrder,
        salesOrderId,
        message: data?.message || "Quote converted to Sales Order",
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to convert quote to sales order"),
      );
    }
  },
);

export const convertQuoteToInvoice = createAsyncThunk(
  "quotes/convertQuoteToInvoice",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/convert-to-invoice`);
      const raw = data?.data ?? data ?? {};
      const rawQuote = raw.quote?.id
        ? raw.quote
        : raw.id && (raw.quote_number || raw.quoteNumber)
          ? raw
          : null;
      const invoice =
        raw.invoice ??
        raw.invoice_data ??
        (raw.id && !(raw.quote_number || raw.quoteNumber) ? raw : null);
      const invoiceId =
        invoice?.id ?? raw.invoice_id ?? raw.invoiceId ?? raw.data?.id ?? null;

      return {
        id,
        quote: rawQuote ? fromBackendQuote(rawQuote) : null,
        invoice,
        invoiceId,
        message: data?.message || "Quote converted to Invoice",
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to convert quote to invoice"),
      );
    }
  },
);

/* ---------- slice ---------- */

const quotesSlice = createSlice({
  name: "quotes",
  initialState: {
    quotes: [],
    selectedQuote: null,
    formOptions: {
      customers: [],
      items: [],
      currencies: ["INR"],
      statuses: ["draft", "sent", "accepted", "declined", "expired"],
      terms: [],
      loaded: false,
    },
    numberPreferences: null,
    customerDetails: null,
    emailPreview: null,
    emailPreviewLoading: false,
    emailPreviewError: null,
    pagination: { currentPage: 1, perPage: 25, total: 0, lastPage: 1 },
    loading: false,
    submitting: false,
    sendingEmail: false,
    converting: false,
    optionsLoading: false,
    error: null,
  },
  reducers: {
    clearError: (s) => {
      s.error = null;
    },
    clearSelectedQuote: (s) => {
      s.selectedQuote = null;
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
      .addCase(fetchQuotes.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchQuotes.fulfilled, (s, a) => {
        s.loading = false;
        s.quotes = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
      })
      .addCase(fetchQuotes.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* fetch one */
    builder
      .addCase(fetchQuoteById.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchQuoteById.fulfilled, (s, a) => {
        s.loading = false;
        s.selectedQuote = a.payload || null;
        const idx = s.quotes.findIndex((q) => q.id === a.payload?.id);
        if (idx !== -1) s.quotes[idx] = a.payload;
      })
      .addCase(fetchQuoteById.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* form options */
    builder
      .addCase(fetchQuoteFormOptions.pending, (s) => {
        s.optionsLoading = true;
      })
      .addCase(fetchQuoteFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.formOptions = { ...a.payload, loaded: true };
      })
      .addCase(fetchQuoteFormOptions.rejected, (s) => {
        s.optionsLoading = false;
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

    /* create */
    builder
      .addCase(createQuote.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(createQuote.fulfilled, (s, a) => {
        s.submitting = false;
        s.quotes.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(createQuote.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updateQuote.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(updateQuote.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.quotes.findIndex((q) => q.id === a.payload.id);
        if (idx !== -1) s.quotes[idx] = a.payload;
        if (s.selectedQuote?.id === a.payload.id) s.selectedQuote = a.payload;
      })
      .addCase(updateQuote.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deleteQuote.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(deleteQuote.fulfilled, (s, a) => {
        s.submitting = false;
        s.quotes = s.quotes.filter((q) => q.id !== a.payload);
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (s.selectedQuote?.id === a.payload) s.selectedQuote = null;
      })
      .addCase(deleteQuote.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* status update */
    builder
      .addCase(updateQuoteStatus.pending, (s) => {
        s.submitting = true;
      })
      .addCase(updateQuoteStatus.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.quotes.findIndex((q) => q.id === a.payload.id);
        if (idx !== -1) s.quotes[idx] = a.payload;
        if (s.selectedQuote?.id === a.payload.id) s.selectedQuote = a.payload;
      })
      .addCase(updateQuoteStatus.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });
    /* number preferences */
    builder
      .addCase(fetchNumberPreferences.fulfilled, (s, a) => {
        s.numberPreferences = a.payload;
      })
      .addCase(saveNumberPreferences.fulfilled, (s, a) => {
        s.numberPreferences = a.payload;
      });

    /* import */
    builder
      .addCase(importQuotes.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(importQuotes.fulfilled, (s) => {
        s.submitting = false;
      })
      .addCase(importQuotes.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* email preview */
    builder
      .addCase(fetchQuoteEmailPreview.pending, (s) => {
        s.emailPreviewLoading = true;
        s.emailPreviewError = null;
      })
      .addCase(fetchQuoteEmailPreview.fulfilled, (s, a) => {
        s.emailPreviewLoading = false;
        s.emailPreview = a.payload;
      })
      .addCase(fetchQuoteEmailPreview.rejected, (s, a) => {
        s.emailPreviewLoading = false;
        s.emailPreviewError = a.payload;
      });

    /* send email */
    builder
      .addCase(sendQuoteEmail.pending, (s) => {
        s.sendingEmail = true;
        s.error = null;
      })
      .addCase(sendQuoteEmail.fulfilled, (s, a) => {
        s.sendingEmail = false;
        const { id, quote } = a.payload;
        if (quote) {
          const idx = s.quotes.findIndex((q) => q.id === quote.id);
          if (idx !== -1) s.quotes[idx] = quote;
          if (s.selectedQuote?.id === quote.id) s.selectedQuote = quote;
        } else {
          const markSentIfDraft = (target) => {
            if (!target || String(target.status).toLowerCase() !== "draft")
              return;
            target.status = target.status === "Draft" ? "Sent" : "sent";
          };
          const idx = s.quotes.findIndex((q) => q.id === id);
          if (idx !== -1) markSentIfDraft(s.quotes[idx]);
          if (s.selectedQuote?.id === id) markSentIfDraft(s.selectedQuote);
        }
      })
      .addCase(sendQuoteEmail.rejected, (s, a) => {
        s.sendingEmail = false;
        s.error = a.payload;
      });

    /* convert to sales order */
    builder
      .addCase(convertQuoteToSalesOrder.pending, (s) => {
        s.converting = true;
        s.error = null;
      })
      .addCase(convertQuoteToSalesOrder.fulfilled, (s, a) => {
        s.converting = false;
        const { id, quote, salesOrderId } = a.payload;
        if (quote) {
          const idx = s.quotes.findIndex((q) => q.id === quote.id);
          if (idx !== -1) s.quotes[idx] = quote;
          if (s.selectedQuote?.id === quote.id) s.selectedQuote = quote;
        } else if (salesOrderId) {
          const patch = (t) => {
            if (!t) return;
            t.salesOrderId = salesOrderId;
            t.isConvertedToSalesOrder = true;
          };
          const idx = s.quotes.findIndex((q) => q.id === id);
          if (idx !== -1) patch(s.quotes[idx]);
          if (s.selectedQuote?.id === id) patch(s.selectedQuote);
        }
      })
      .addCase(convertQuoteToSalesOrder.rejected, (s, a) => {
        s.converting = false;
        s.error = a.payload;
      });
    /* convert to invoice */
    builder
      .addCase(convertQuoteToInvoice.pending, (s) => {
        s.converting = true;
        s.error = null;
      })
      .addCase(convertQuoteToInvoice.fulfilled, (s, a) => {
        s.converting = false;
        const { id, quote, invoiceId } = a.payload;

        // Prefer the server-returned quote (has fresh invoice_id/number)
        if (quote) {
          const idx = s.quotes.findIndex((q) => q.id === quote.id);
          if (idx !== -1) s.quotes[idx] = quote;
          if (s.selectedQuote?.id === quote.id) s.selectedQuote = quote;
          return;
        }

        // Fallback: patch locally so the menu immediately flips
        const patch = (target) => {
          if (!target) return;
          target.isConvertedToInvoice = true;
          if (invoiceId) target.invoiceId = invoiceId;
        };
        const idx = s.quotes.findIndex((q) => q.id === id);
        if (idx !== -1) patch(s.quotes[idx]);
        if (s.selectedQuote?.id === id) patch(s.selectedQuote);
      })
      .addCase(convertQuoteToInvoice.rejected, (s, a) => {
        s.converting = false;
        s.error = a.payload;
      });
  },
});

export const {
  clearError,
  clearSelectedQuote,
  clearCustomerDetails,
  clearEmailPreview,
} = quotesSlice.actions;
export default quotesSlice.reducer;
