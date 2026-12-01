// src/store/slices/accounts/deliveryChallansSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

/* ---------- helpers ---------- */

// Map internal camelCase form data → backend snake_case body
const buildChallanPayload = (data) => {
  return {
    customer_id: data.customerId ?? null,
    challan_number: data.challanNumber ?? null,
    challan_date: data.date ?? null,
    challan_type: data.challanType || "Job work",
    subject: data.subject || null,
    currency: data.currency || "INR",
    items: (data.items || []).map((item) => ({
      item_id: item.itemId ?? null,
      item_name: item.name ?? item.itemName ?? null,
      description: item.description ?? null,
      quantity: Number(item.qty ?? item.quantity) || 0,
      rate: Number(item.rate) || 0,
      currency: item.currency || "INR",
      gst_rate: Number(item.tax ?? item.gst_rate) || 0,
    })),
    customer_notes: data.notes ?? null,
    terms_and_conditions: data.terms ?? null,
    status: (data.status || "draft").toLowerCase(),
  };
};

// Map API snake_case challan → internal camelCase shape the UI expects
const fromBackendChallan = (c) => {
  if (!c) return c;
  return {
    id: c.id,
    challanNumber: c.challan_number ?? c.challanNumber ?? "",
    customerId: c.customer_id ?? c.customer?.id ?? null,
    customerName:
      c.customer?.display_name ??
      c.customer?.company_name ??
      c.customer_name ??
      c.customerName ??
      "",
    customerEmail: c.customer?.email ?? c.customer_email ?? "",
    date: c.challan_date ?? c.date ?? "",
    challanType: c.challan_type ?? c.challanType ?? "",
    subject: c.subject ?? "",
    currency: c.currency ?? "INR",
    status: c.status
      ? c.status.charAt(0).toUpperCase() + c.status.slice(1)
      : "Draft",
    items: (c.items || []).map((it, idx) => ({
      id: it.id ?? `item-${idx}`,
      itemId: it.item_id ?? null,
      name: it.item_name ?? it.name ?? "",
      description: it.description ?? "",
      qty: Number(it.quantity ?? it.qty) || 0,
      rate: Number(it.rate) || 0,
      currency: it.currency ?? "INR",
      tax: Number(it.gst_rate ?? it.tax) || 0,
    })),
    notes: c.customer_notes ?? c.notes ?? "",
    terms: c.terms_and_conditions ?? c.terms ?? "",
    subtotal: Number(c.subtotal) || 0,
    taxTotal: Number(c.tax_total ?? c.taxTotal) || 0,
    total: Number(c.total) || 0,
    createdAt: c.created_at ?? null,
    updatedAt: c.updated_at ?? null,
  };
};

/* ---------- thunks ---------- */

export const fetchChallans = createAsyncThunk(
  "deliveryChallans/fetchChallans",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get("/accounts/delivery-challans", {
        params,
      });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator)
        ? paginator
        : (paginator?.data ?? []);
      return {
        list: list.map(fromBackendChallan),
        meta: {
          current_page: paginator?.current_page ?? 1,
          per_page: paginator?.per_page ?? list.length,
          total: paginator?.total ?? list.length,
          last_page: paginator?.last_page ?? 1,
        },
      };
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message ||
          err.message ||
          "Failed to fetch delivery challans",
      );
    }
  },
);

export const fetchChallanById = createAsyncThunk(
  "deliveryChallans/fetchChallanById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`/accounts/delivery-challans/${id}`);
      return fromBackendChallan(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || err.message || "Failed to fetch challan",
      );
    }
  },
);

export const createChallan = createAsyncThunk(
  "deliveryChallans/createChallan",
  async (challanData, { rejectWithValue }) => {
    try {
      const payload = buildChallanPayload(challanData);
      const { data } = await apiClient.post(
        "/accounts/delivery-challans",
        payload,
      );
      return fromBackendChallan(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message ||
          err.message ||
          "Failed to create challan",
      );
    }
  },
);

export const updateChallan = createAsyncThunk(
  "deliveryChallans/updateChallan",
  async ({ id, ...challanData }, { rejectWithValue }) => {
    try {
      const payload = buildChallanPayload(challanData);
      const { data } = await apiClient.put(
        `/accounts/delivery-challans/${id}`,
        payload,
      );
      return fromBackendChallan(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message ||
          err.message ||
          "Failed to update challan",
      );
    }
  },
);

export const deleteChallan = createAsyncThunk(
  "deliveryChallans/deleteChallan",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`/accounts/delivery-challans/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message ||
          err.message ||
          "Failed to delete challan",
      );
    }
  },
);

export const fetchChallanFormOptions = createAsyncThunk(
  "deliveryChallans/fetchChallanFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(
        "/accounts/delivery-challans/form-options",
      );
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message ||
          err.message ||
          "Failed to fetch form options",
      );
    }
  },
);

export const fetchChallanCustomers = createAsyncThunk(
  "deliveryChallans/fetchChallanCustomers",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(
        "/accounts/delivery-challans/customers",
      );
      const list = data?.data ?? data ?? [];
      return Array.isArray(list) ? list : (list.data ?? []);
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message ||
          err.message ||
          "Failed to fetch customers",
      );
    }
  },
);

/* ---------- export / import thunks ---------- */

export const exportChallans = createAsyncThunk(
  "deliveryChallans/exportChallans",
  async (params, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(
        "/accounts/delivery-challans/export",
        {
          params,
          responseType: "blob", // important for file downloads
        },
      );
      return data;
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message ||
          err.message ||
          "Failed to export challans",
      );
    }
  },
);

export const importChallans = createAsyncThunk(
  "deliveryChallans/importChallans",
  async (formData, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(
        "/accounts/delivery-challans/import",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        },
      );
      return data;
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message ||
          err.message ||
          "Failed to import challans",
      );
    }
  },
);

/* ---------- slice ---------- */

const initialState = {
  challans: [],
  selectedChallan: null,
  pagination: { currentPage: 1, perPage: 25, total: 0, lastPage: 1 },
  formOptions: {
    next_challan_number: "",
    challan_types: [],
    customers: [],
    items: [],
    currencies: [],
    default_notes: "",
    default_terms: "",
    loaded: false,
  },
  customers: [],
  loading: false,
  submitting: false,
  optionsLoading: false,
  error: null,
};

const deliveryChallansSlice = createSlice({
  name: "deliveryChallans",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearSelectedChallan: (state) => {
      state.selectedChallan = null;
    },
  },
  extraReducers: (builder) => {
    /* fetch list */
    builder
      .addCase(fetchChallans.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchChallans.fulfilled, (s, a) => {
        s.loading = false;
        s.challans = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
      })
      .addCase(fetchChallans.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* fetch one */
    builder
      .addCase(fetchChallanById.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchChallanById.fulfilled, (s, a) => {
        s.loading = false;
        s.selectedChallan = a.payload || null;
      })
      .addCase(fetchChallanById.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(createChallan.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(createChallan.fulfilled, (s, a) => {
        s.submitting = false;
        s.challans.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(createChallan.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updateChallan.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(updateChallan.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.challans.findIndex((c) => c.id === a.payload.id);
        if (idx !== -1) s.challans[idx] = a.payload;
        if (s.selectedChallan?.id === a.payload.id)
          s.selectedChallan = a.payload;
      })
      .addCase(updateChallan.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deleteChallan.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(deleteChallan.fulfilled, (s, a) => {
        s.submitting = false;
        s.challans = s.challans.filter((c) => c.id !== a.payload);
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (s.selectedChallan?.id === a.payload) s.selectedChallan = null;
      })
      .addCase(deleteChallan.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* form options */
    builder
      .addCase(fetchChallanFormOptions.pending, (s) => {
        s.optionsLoading = true;
      })
      .addCase(fetchChallanFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        const p = a.payload || {};
        s.formOptions = {
          next_challan_number: p.next_challan_number ?? "",
          challan_types: Array.isArray(p.challan_types) ? p.challan_types : [],
          customers: Array.isArray(p.customers) ? p.customers : [],
          items: Array.isArray(p.items) ? p.items : [],
          currencies: Array.isArray(p.currencies) ? p.currencies : ["INR"],
          default_notes: p.default_notes ?? "",
          default_terms: p.default_terms ?? "",
          loaded: true,
        };
      })
      .addCase(fetchChallanFormOptions.rejected, (s) => {
        s.optionsLoading = false;
      });

    /* customers */
    builder
      .addCase(fetchChallanCustomers.pending, (s) => {
        s.loading = true;
      })
      .addCase(fetchChallanCustomers.fulfilled, (s, a) => {
        s.loading = false;
        s.customers = a.payload;
      })
      .addCase(fetchChallanCustomers.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });
    builder
      .addCase(importChallans.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(importChallans.fulfilled, (s) => {
        s.submitting = false;
      })
      .addCase(importChallans.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });
  },
});

export const { clearError, clearSelectedChallan } =
  deliveryChallansSlice.actions;
export default deliveryChallansSlice.reducer;
