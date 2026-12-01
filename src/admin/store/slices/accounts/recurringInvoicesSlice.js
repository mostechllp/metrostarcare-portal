// src/store/slices/accounts/recurringInvoicesSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

const BASE = "/accounts/sales/recurring";

/* ---------- helpers ---------- */

const fromBackendProfile = (p) => {
  if (!p) return p;
  return {
    id: p.id,
    profileName: p.profile_name ?? p.profileName ?? "",
    customerId: p.customer_id ?? p.customer?.id ?? p.customerId ?? null,
customerName:
  p.customer?.display_name ??
  p.customer?.company_name ??
  p.customer_name ??
  p.customerName ??
  "",
customerEmail: p.customer?.email ?? p.customer_email ?? p.customerEmail ?? "",
    orderNumber: p.order_number ?? p.orderNumber ?? "",
    repeatEvery: p.repeat_every ?? p.repeatEvery ?? "Month",
    startDate: p.start_date ?? p.startDate ?? "",
    endDate: p.end_date ?? p.endDate ?? "",
    neverExpires: Boolean(p.never_expires ?? p.neverExpires ?? true),
    paymentTerms: p.payment_terms ?? p.paymentTerms ?? "",
    salesperson: p.salesperson ?? "",
    subject: p.subject ?? "",
    status: p.status ?? "Active",
    currency: p.currency ?? "INR",
    notes: p.notes ?? "",
    terms: p.terms ?? "",
    discount: Number(p.discount ?? 0),
    discountType: p.discount_type ?? p.discountType ?? "percentage",
    adjustment: Number(p.adjustment ?? 0),
    subtotal: Number(p.subtotal ?? 0),
    taxTotal: Number(p.tax_total ?? p.taxTotal ?? 0),
    total: Number(p.total ?? 0),
    items: (p.items ?? []).map((it) => ({
      id: it.id ?? `item-${Math.random().toString(36).slice(2)}`,
      itemId: it.item_id ?? it.itemId ?? null,
      name: it.name ?? it.item_name ?? "",
      description: it.description ?? "",
      qty: Number(it.qty ?? it.quantity ?? 0),
      rate: Number(it.rate ?? it.selling_price ?? 0),
      currency: it.currency ?? p.currency ?? "INR",
      tax: Number(it.tax ?? it.tax_rate ?? 0),
    })),
    childInvoices: (p.child_invoices ?? p.childInvoices ?? []).map((inv) => ({
      id: inv.id,
      invoiceNumber: inv.invoice_number ?? inv.invoiceNumber ?? "",
      date: inv.date ?? inv.invoice_date ?? "",
      amount: Number(inv.amount ?? inv.total ?? 0),
      status: inv.status ?? "Draft",
    })),
    createdAt: p.created_at ?? p.createdAt ?? null,
    updatedAt: p.updated_at ?? p.updatedAt ?? null,
  };
};

const toBackendPayload = (d) => ({
  profile_name: d.profileName,
  customer_id: d.customerId || null,
  customer_name: d.customerName || null,
  customer_email: d.customerEmail || null,
  order_number: d.orderNumber || null,
  repeat_every: d.repeatEvery,
  start_date: d.startDate,
  end_date: d.neverExpires ? null : d.endDate,
  never_expires: d.neverExpires ? 1 : 0,
  payment_terms: d.paymentTerms,
  salesperson: d.salesperson || null,
  subject: d.subject || null,
  status: d.status,
  currency: d.currency,
  notes: d.notes || null,
  terms: d.terms || null,
  discount: Number(d.discount) || 0,
  discount_type: d.discountType || "percentage",
  adjustment: Number(d.adjustment) || 0,
  subtotal: Number(d.subtotal) || 0,
  tax_total: Number(d.taxTotal) || 0,
  total: Number(d.total) || 0,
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
});

/* ---------- thunks ---------- */

export const fetchRecurringFormOptions = createAsyncThunk(
  "recurring/fetchFormOptions",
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
          value: s.name ?? s.label ?? "",
          label: s.name ?? s.label ?? "",
          email: s.email ?? "",
        })),
        currencies: (p.currencies || ["INR"]).map((c) =>
          typeof c === "string" ? { value: c, label: c } : c
        ),
        paymentTerms: (p.payment_terms || []).map((t) =>
          typeof t === "string" ? { value: t, label: t } : t
        ),
        repeatEveryOptions: (p.repeat_every || ["Week", "Month", "Year"]).map(
          (r) => (typeof r === "string" ? { value: r, label: r } : r)
        ),
        statuses: p.statuses || ["Active", "Stopped", "Expired", "Draft"],
      };
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const fetchRecurringProfiles = createAsyncThunk(
  "recurring/fetchProfiles",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, { params });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator) ? paginator : paginator?.data ?? [];
      return {
        list: list.map(fromBackendProfile),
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

export const fetchRecurringProfileById = createAsyncThunk(
  "recurring/fetchProfileById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendProfile(data.data ?? data);
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const createRecurringProfile = createAsyncThunk(
  "recurring/createProfile",
  async (profileData, { rejectWithValue }) => {
    try {
      const payload = toBackendPayload(profileData);
      const { data } = await apiClient.post(BASE, payload);
      return fromBackendProfile(data.data ?? data);
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const updateRecurringProfile = createAsyncThunk(
  "recurring/updateProfile",
  async ({ id, ...profileData }, { rejectWithValue }) => {
    try {
      const payload = toBackendPayload(profileData);
      const { data } = await apiClient.put(`${BASE}/${id}`, payload);
      return fromBackendProfile(data.data ?? data);
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const deleteRecurringProfile = createAsyncThunk(
  "recurring/deleteProfile",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const updateRecurringStatus = createAsyncThunk(
  "recurring/updateStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`${BASE}/${id}/status`, { status });
      return fromBackendProfile(data.data ?? data);
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const generateChildInvoice = createAsyncThunk(
  "recurring/generateInvoice",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/generate-invoice`);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || err.message);
    }
  }
);

export const exportRecurringProfiles = createAsyncThunk(
  "recurring/exportProfiles",
  async ({ format = "csv", ...params }, { rejectWithValue }) => {
    try {
      // Map to the specific endpoints from your API screenshot
      const endpoint =
        format === "pdf"
          ? `${BASE}/export/pdf`
          : `${BASE}/export/excel`;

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

export const importRecurringProfiles = createAsyncThunk(
  "recurring/importProfiles",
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

/* ---------- slice ---------- */

const initialState = {
  profiles: [],
  selectedProfile: null,
  formOptions: {
    customers: [],
    items: [],
    salespersons: [],
    currencies: [],
    paymentTerms: [],
    repeatEveryOptions: [],
    statuses: [],
    loaded: false,
  },
  pagination: { currentPage: 1, perPage: 15, total: 0, lastPage: 1 },
  loading: false,
  submitting: false,
  optionsLoading: false,
  error: null,
};

const recurringInvoicesSlice = createSlice({
  name: "recurringInvoices",
  initialState,
  reducers: {
    clearError: (s) => { s.error = null; },
    clearSelectedProfile: (s) => { s.selectedProfile = null; },
  },
  extraReducers: (builder) => {
    /* form options */
    builder
      .addCase(fetchRecurringFormOptions.pending, (s) => { s.optionsLoading = true; })
      .addCase(fetchRecurringFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.formOptions = { ...a.payload, loaded: true };
      })
      .addCase(fetchRecurringFormOptions.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      });

    /* fetch list */
    builder
      .addCase(fetchRecurringProfiles.pending, (s) => { s.loading = true; s.error = null; })
      .addCase(fetchRecurringProfiles.fulfilled, (s, a) => {
        s.loading = false;
        s.profiles = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
      })
      .addCase(fetchRecurringProfiles.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* fetch one */
    builder
      .addCase(fetchRecurringProfileById.pending, (s) => { s.loading = true; s.error = null; })
      .addCase(fetchRecurringProfileById.fulfilled, (s, a) => {
        s.loading = false;
        s.selectedProfile = a.payload;
      })
      .addCase(fetchRecurringProfileById.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(createRecurringProfile.pending, (s) => { s.submitting = true; s.error = null; })
      .addCase(createRecurringProfile.fulfilled, (s, a) => {
        s.submitting = false;
        s.profiles.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(createRecurringProfile.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updateRecurringProfile.pending, (s) => { s.submitting = true; s.error = null; })
      .addCase(updateRecurringProfile.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.profiles.findIndex((p) => p.id === a.payload.id);
        if (idx !== -1) s.profiles[idx] = a.payload;
        if (s.selectedProfile?.id === a.payload.id) s.selectedProfile = a.payload;
      })
      .addCase(updateRecurringProfile.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deleteRecurringProfile.pending, (s) => { s.submitting = true; s.error = null; })
      .addCase(deleteRecurringProfile.fulfilled, (s, a) => {
        s.submitting = false;
        s.profiles = s.profiles.filter((p) => p.id !== a.payload);
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (s.selectedProfile?.id === a.payload) s.selectedProfile = null;
      })
      .addCase(deleteRecurringProfile.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update status */
    builder
      .addCase(updateRecurringStatus.pending, (s) => { s.submitting = true; })
      .addCase(updateRecurringStatus.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.profiles.findIndex((p) => p.id === a.payload.id);
        if (idx !== -1) s.profiles[idx] = a.payload;
        if (s.selectedProfile?.id === a.payload.id) s.selectedProfile = a.payload;
      })
      .addCase(updateRecurringStatus.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* generate invoice */
    builder
      .addCase(generateChildInvoice.pending, (s) => { s.submitting = true; s.error = null; })
      .addCase(generateChildInvoice.fulfilled, (s) => {
        s.submitting = false;
        // Optionally re-fetch the profile to get the new child invoice
      })
      .addCase(generateChildInvoice.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });
  },
});

export const { clearError, clearSelectedProfile } = recurringInvoicesSlice.actions;
export default recurringInvoicesSlice.reducer;