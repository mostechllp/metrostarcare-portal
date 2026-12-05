// src/store/slices/accounts/recurringExpensesSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

/* ---------- helpers ---------- */

const BASE = "/accounts/purchases/recurring-expenses";

const toDate = (v) => (v ? String(v).slice(0, 10) : "");
const toNumber = (v) => Number(v) || 0;
const toBool = (v) => Boolean(v);

const capitalize = (s) =>
  s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : "";

/* ---- camelCase formData → snake_case payload ---- */

const buildProfilePayload = (d) => ({
  profile_name: d.profileName ?? null,
  repeat_every: d.repeatEvery ?? "Month",
  start_date: d.startDate ?? null,
  end_date: d.neverExpires ? null : d.endDate ?? null,
  never_expires: toBool(d.neverExpires),
  expense_account: d.expenseAccount ?? null,
  amount: toNumber(d.amount),
  paid_through: d.paidThrough ?? null,
  vendor: d.vendor ?? null,
  vendor_id: d.vendorId ?? null,
  customer_name: d.customerName ?? null,
  customer_id: d.customerId ?? null,
  is_billable: toBool(d.isBillable || d.customerName),
  status: capitalize(d.status || "Draft"),
  currency: d.currency || "INR",
  notes: d.notes ?? null,
});

/* ---- snake_case → camelCase (UI shape) ---- */

const fromBackendProfile = (p) => {
  if (!p) return p;
  return {
    id: p.id,
    profileName: p.profile_name ?? p.profileName ?? "",
    expenseAccount: p.expense_account ?? p.expenseAccount ?? "",
    amount: toNumber(p.amount),
    paidThrough: p.paid_through ?? p.paidThrough ?? "",
    repeatEvery: capitalize(p.repeat_every ?? p.repeatEvery ?? "Month"),
    startDate: toDate(p.start_date ?? p.startDate),
    endDate: toDate(p.end_date ?? p.endDate),
    neverExpires: toBool(p.never_expires ?? p.neverExpires),
    nextDate: toDate(p.next_expense_date ?? p.nextDate ?? p.start_date),
    vendor: p.vendor_name ?? p.vendor?.name ?? p.vendor ?? "",
    vendorId: p.vendor_id ?? p.vendor?.id ?? null,
    customerName:
      p.customer_name ?? p.customer?.name ?? p.customerName ?? "",
    customerId: p.customer_id ?? p.customer?.id ?? null,
    isBillable: toBool(p.is_billable ?? p.isBillable),
    status: capitalize(p.status ?? "Draft"),
    currency: p.currency ?? "INR",
    notes: p.notes ?? "",
    childExpenses: (p.child_expenses ?? p.childExpenses ?? []).map(
      (e, idx) => ({
        id: e.id ?? `child-${idx}`,
        date: toDate(e.date ?? e.expense_date),
        expenseAccount: e.expense_account ?? e.expenseAccount ?? "",
        status: e.status ? capitalize(e.status) : "",
        paidThrough: e.paid_through ?? e.paidThrough ?? "",
        amount: toNumber(e.amount),
      })
    ),
    createdAt: p.created_at ?? null,
    updatedAt: p.updated_at ?? null,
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

/* ---------- thunks ---------- */

export const fetchRecurringProfiles = createAsyncThunk(
  "recurringExpenses/fetchRecurringProfiles",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, { params });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator)
        ? paginator
        : paginator?.data ?? [];
      return {
        list: list.map(fromBackendProfile),
        meta: {
          current_page: paginator?.current_page ?? 1,
          per_page: paginator?.per_page ?? list.length,
          total: paginator?.total ?? list.length,
          last_page: paginator?.last_page ?? 1,
        },
        summary: data?.summary ?? null,
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to fetch recurring profiles")
      );
    }
  }
);

export const fetchRecurringFormOptions = createAsyncThunk(
  "recurringExpenses/fetchRecurringFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const p = data.data ?? data;

      const mapOptions = (arr = []) =>
        (arr || []).map((a) =>
          typeof a === "string"
            ? { value: a, label: a }
            : { value: a.id ?? a.value, label: a.name ?? a.label ?? "" }
        );

      return {
        expenseAccounts: mapOptions(p.expense_accounts),
        paidThroughAccounts: mapOptions(p.paid_through_accounts),
        vendors: (p.vendors || []).map((v) =>
          typeof v === "string"
            ? { value: v, label: v }
            : {
                value: v.id ?? v.value,
                label: v.name ?? v.display_name ?? v.vendor_name ?? v.label,
              }
        ),
        customers: (p.customers || []).map((c) =>
          typeof c === "string"
            ? { value: c, label: c }
            : {
                value: c.id ?? c.value,
                label: c.name ?? c.display_name ?? c.label,
              }
        ),
        repeatEvery: Array.isArray(p.repeat_every) && p.repeat_every.length
          ? p.repeat_every
          : ["Day", "Week", "Month", "Year"],
        currencies: Array.isArray(p.currencies) ? p.currencies : ["INR"],
        statuses: Array.isArray(p.statuses) && p.statuses.length
          ? p.statuses
          : ["Active", "Stopped", "Draft"],
        defaultCurrency: p.default_currency ?? "INR",
        loaded: true,
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to load recurring form options")
      );
    }
  }
);

export const fetchRecurringProfileById = createAsyncThunk(
  "recurringExpenses/fetchRecurringProfileById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendProfile(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to fetch recurring profile")
      );
    }
  }
);

export const addRecurringProfile = createAsyncThunk(
  "recurringExpenses/addRecurringProfile",
  async (formData, { rejectWithValue }) => {
    try {
      const payload = buildProfilePayload(formData);
      const { data } = await apiClient.post(BASE, payload);
      return fromBackendProfile(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to create recurring profile")
      );
    }
  }
);

export const updateRecurringProfile = createAsyncThunk(
  "recurringExpenses/updateRecurringProfile",
  async ({ id, ...formData }, { rejectWithValue }) => {
    try {
      const payload = buildProfilePayload(formData);
      const { data } = await apiClient.put(`${BASE}/${id}`, payload);
      return fromBackendProfile(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to update recurring profile")
      );
    }
  }
);

export const updateRecurringProfileStatus = createAsyncThunk(
  "recurringExpenses/updateRecurringProfileStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`${BASE}/${id}/status`, {
        status: capitalize(status),
      });
      return fromBackendProfile(data.data ?? data ?? { id, status });
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to update profile status")
      );
    }
  }
);

export const deleteRecurringProfile = createAsyncThunk(
  "recurringExpenses/deleteRecurringProfile",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to delete recurring profile")
      );
    }
  }
);

export const generateRecurringExpense = createAsyncThunk(
  "recurringExpenses/generateRecurringExpense",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/generate-expense`);
      const raw = data?.data ?? data ?? {};
      return {
        profileId: id,
        expense: raw.expense ? fromBackendProfile(raw.expense) : null,
        profile: raw.profile ? fromBackendProfile(raw.profile) : null,
        message: data?.message || "Expense generated",
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to generate expense")
      );
    }
  }
);

/* ---------- export / import ---------- */

export const exportRecurringProfiles = createAsyncThunk(
  "recurringExpenses/exportRecurringProfiles",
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
          `recurring_expenses_${dateStr}.${format === "pdf" ? "pdf" : format}`
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export recurring profiles")
      );
    }
  }
);

export const downloadRecurringImportTemplate = createAsyncThunk(
  "recurringExpenses/downloadRecurringImportTemplate",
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
          `recurring-expenses-template.${format}`
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to download import template")
      );
    }
  }
);

export const importRecurringProfiles = createAsyncThunk(
  "recurringExpenses/importRecurringProfiles",
  async (file, { rejectWithValue }) => {
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await apiClient.post(`${BASE}/import`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.data ?? data ?? {};
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to import recurring profiles")
      );
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  profiles: [],
  selectedProfile: null,
  pagination: { currentPage: 1, perPage: 25, total: 0, lastPage: 1 },
  summary: null,
  formOptions: {
    expenseAccounts: [],
    paidThroughAccounts: [],
    vendors: [],
    customers: [],
    repeatEvery: ["Day", "Week", "Month", "Year"],
    currencies: ["INR"],
    statuses: ["Active", "Stopped", "Draft"],
    defaultCurrency: "INR",
    loaded: false,
  },
  loading: false,
  detailLoading: false,
  optionsLoading: false,
  submitting: false,
  exporting: false,
  importing: false,
  generating: false,
  error: null,
};

const recurringExpensesSlice = createSlice({
  name: "recurringExpenses",
  initialState,
  reducers: {
    clearError: (s) => {
      s.error = null;
    },
    clearSelectedProfile: (s) => {
      s.selectedProfile = null;
    },
  },
  extraReducers: (builder) => {
    /* list */
    builder
      .addCase(fetchRecurringProfiles.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchRecurringProfiles.fulfilled, (s, a) => {
        s.loading = false;
        s.profiles = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
        s.summary = a.payload.summary;
      })
      .addCase(fetchRecurringProfiles.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* form options */
    builder
      .addCase(fetchRecurringFormOptions.pending, (s) => {
        s.optionsLoading = true;
      })
      .addCase(fetchRecurringFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.formOptions = { ...a.payload, loaded: true };
      })
      .addCase(fetchRecurringFormOptions.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      });

    /* single */
    builder
      .addCase(fetchRecurringProfileById.pending, (s) => {
        s.detailLoading = true;
        s.error = null;
      })
      .addCase(fetchRecurringProfileById.fulfilled, (s, a) => {
        s.detailLoading = false;
        s.selectedProfile = a.payload || null;
        const idx = s.profiles.findIndex((p) => p.id === a.payload?.id);
        if (idx !== -1) s.profiles[idx] = a.payload;
      })
      .addCase(fetchRecurringProfileById.rejected, (s, a) => {
        s.detailLoading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(addRecurringProfile.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(addRecurringProfile.fulfilled, (s, a) => {
        s.submitting = false;
        s.profiles.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(addRecurringProfile.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updateRecurringProfile.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(updateRecurringProfile.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.profiles.findIndex((p) => p.id === a.payload.id);
        if (idx !== -1) s.profiles[idx] = a.payload;
        if (s.selectedProfile?.id === a.payload.id) {
          s.selectedProfile = a.payload;
        }
      })
      .addCase(updateRecurringProfile.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* status */
    builder
      .addCase(updateRecurringProfileStatus.fulfilled, (s, a) => {
        const idx = s.profiles.findIndex((p) => p.id === a.payload.id);
        if (idx !== -1) {
          s.profiles[idx] = { ...s.profiles[idx], ...a.payload };
        }
        if (s.selectedProfile?.id === a.payload.id) {
          s.selectedProfile = { ...s.selectedProfile, ...a.payload };
        }
      })
      .addCase(updateRecurringProfileStatus.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deleteRecurringProfile.pending, (s) => {
        s.submitting = true;
      })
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

    /* generate expense */
    builder
      .addCase(generateRecurringExpense.pending, (s) => {
        s.generating = true;
        s.error = null;
      })
      .addCase(generateRecurringExpense.fulfilled, (s, a) => {
        s.generating = false;
        const { profileId, profile } = a.payload;
        if (profile) {
          const idx = s.profiles.findIndex((p) => p.id === profileId);
          if (idx !== -1) s.profiles[idx] = profile;
          if (s.selectedProfile?.id === profileId) {
            s.selectedProfile = profile;
          }
        }
      })
      .addCase(generateRecurringExpense.rejected, (s, a) => {
        s.generating = false;
        s.error = a.payload;
      });

    /* export */
    builder
      .addCase(exportRecurringProfiles.pending, (s) => {
        s.exporting = true;
      })
      .addCase(exportRecurringProfiles.fulfilled, (s) => {
        s.exporting = false;
      })
      .addCase(exportRecurringProfiles.rejected, (s, a) => {
        s.exporting = false;
        s.error = a.payload;
      });

    /* import */
    builder
      .addCase(importRecurringProfiles.pending, (s) => {
        s.importing = true;
        s.error = null;
      })
      .addCase(importRecurringProfiles.fulfilled, (s) => {
        s.importing = false;
      })
      .addCase(importRecurringProfiles.rejected, (s, a) => {
        s.importing = false;
        s.error = a.payload;
      });

    builder
      .addCase(downloadRecurringImportTemplate.rejected, (s, a) => {
        s.error = a.payload;
      });
  },
});

export const { clearError, clearSelectedProfile } =
  recurringExpensesSlice.actions;
export default recurringExpensesSlice.reducer;