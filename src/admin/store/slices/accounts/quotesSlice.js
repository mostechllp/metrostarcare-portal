// src/store/slices/accounts/quotesSlice.js
import { createSlice, createAsyncThunk, nanoid } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

/* ---------- helpers ---------- */

const BASE = "/accounts/revenue/quotes";

const toDate = (v) => (v ? String(v).slice(0, 10) : "");

const fromBackendQuote = (q) => {
  if (!q) return q;
  const apiDiscountType = q.discount_type ?? q.discountType;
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
          : ["Draft", "Sent", "Accepted", "Declined", "Expired"],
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
      const { data } = await apiClient.patch(`${BASE}/${id}`, { status });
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
      statuses: ["Draft", "Sent", "Accepted", "Declined", "Expired"],
      terms: [],
      loaded: false,
    },
    customerDetails: null,
    pagination: { currentPage: 1, perPage: 25, total: 0, lastPage: 1 },
    loading: false,
    submitting: false,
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
  },
});

export const { clearError, clearSelectedQuote, clearCustomerDetails } =
  quotesSlice.actions;
export default quotesSlice.reducer;
