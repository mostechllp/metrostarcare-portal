import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

const BASE = "/accounts/budgets";

/* ---------- helpers ---------- */

const apiError = (err, fallback) => {
  const data = err.response?.data;
  const firstFieldError = data?.errors && Object.values(data.errors).flat()[0];
  return firstFieldError || data?.message || err.message || fallback;
};

const apiErrorPayload = (err, fallback) => {
  const data = err.response?.data;
  return {
    message: apiError(err, fallback),
    errors: data?.errors || {},
  };
};

const toBool = (val) => {
  if (typeof val === "string") {
    const normalized = val.trim().toLowerCase();
    return normalized !== "" && normalized !== "0" && normalized !== "false" && normalized !== "null";
  }
  return Boolean(val);
};

const fromBackendLine = (line, idx = 0) => {
  if (!line) return null;
  const amounts = line.amounts ?? line.period_amounts ?? line.values ?? {};
  return {
    id: line.id ?? `bline-${idx}`,
    accountId: line.account_id ?? line.account?.id ?? line.accountId ?? null,
    accountName:
      line.account_name ??
      line.account?.name ??
      line.account?.account_name ??
      line.name ??
      "",
    accountCode: line.account_code ?? line.account?.code ?? "",
    category: line.category ?? line.account_category ?? line.group ?? "Expense",
    type: line.type ?? line.account_type ?? "",
    amounts: typeof amounts === "object" && amounts !== null ? amounts : {},
    total: Number(
      line.total ??
        Object.values(amounts || {}).reduce((sum, v) => sum + (Number(v) || 0), 0)
    ),
  };
};

const fromBackendBudget = (b) => {
  if (!b) return null;
  const lines = Array.isArray(b.lines)
    ? b.lines.map(fromBackendLine).filter(Boolean)
    : [];

  const periodColumns = Array.isArray(b.period_columns)
    ? b.period_columns
    : Array.isArray(b.columns)
      ? b.columns
      : Array.isArray(b.periods)
        ? b.periods
        : [];

  const accountIds = Array.isArray(b.account_ids)
    ? b.account_ids.map(Number)
    : lines.map((l) => l.accountId).filter(Boolean).map(Number);

  return {
    id: b.id,
    name: b.name ?? "",
    fiscalYear: b.fiscal_year ?? b.fiscalYear ?? "",
    period: b.period ?? b.budget_period ?? "Monthly",
    includeBalanceSheet: toBool(b.include_balance_sheet ?? b.includeBalanceSheet),
    description: b.description ?? "",
    currency: b.currency ?? b.currency_code ?? "INR",
    periodColumns,
    lines,
    accountIds,
    totals: b.totals ?? b.pnl_totals ?? b.summary ?? null,
    budgetData: b.budget_data ?? b.budgetData ?? null,
    createdAt: b.created_at ?? null,
    updatedAt: b.updated_at ?? null,
  };
};

const toBackendPayload = (formData) => ({
  name: formData.name?.trim() || "",
  fiscal_year: formData.fiscalYear || formData.fiscal_year || "",
  period: formData.period || "Monthly",
  include_balance_sheet: Boolean(
    formData.includeBalanceSheet ?? formData.include_balance_sheet
  ),
  ...(formData.description ? { description: formData.description.trim() } : {}),
  ...(Array.isArray(formData.accountIds)
    ? { account_ids: formData.accountIds.map(Number) }
    : Array.isArray(formData.account_ids)
      ? { account_ids: formData.account_ids.map(Number) }
      : {}),
  ...(Array.isArray(formData.lines)
    ? {
        lines: formData.lines.map((l) => ({
          account_id: Number(l.accountId ?? l.account_id),
          amounts: l.amounts || {},
        })),
      }
    : {}),
});

const extractListAndSummary = (body) => {
  const root =
    body?.data && !Array.isArray(body.data) && typeof body.data === "object"
      ? body.data
      : body;

  const rawList = Array.isArray(root)
    ? root
    : Array.isArray(root?.budgets)
      ? root.budgets
      : Array.isArray(root?.data)
        ? root.data
        : [];

  const meta = root?.pagination || root?.meta || root || {};
  const pagination = {
    currentPage: Number(meta.current_page ?? 1),
    lastPage: Number(meta.last_page ?? 1),
    total: Number(meta.total ?? rawList.length),
    perPage: Number(meta.per_page ?? (rawList.length || 25)),
  };

  const periodCounts =
    root?.period_counts ??
    root?.summary ??
    body?.period_counts ??
    body?.summary ??
    null;

  return {
    budgets: rawList.map(fromBackendBudget).filter(Boolean),
    pagination,
    periodCounts,
  };
};

/* ---------- thunks ---------- */

// 1. GET /accounts/budgets
export const fetchBudgets = createAsyncThunk(
  "budgets/fetchBudgets",
  async (params = {}, { rejectWithValue }) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(
        ([, v]) => v !== "" && v !== null && v !== undefined && v !== "all"
      )
    );
    try {
      const { data } = await apiClient.get(BASE, { params: cleanParams });
      return extractListAndSummary(data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch budgets"));
    }
  }
);

// 2. GET /accounts/budgets/form-options
export const fetchBudgetFormOptions = createAsyncThunk(
  "budgets/fetchBudgetFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const payload = data?.data ?? data ?? {};

      const fiscalYears = payload.fiscal_years ?? payload.fiscalYears ?? [];
      const periods =
        payload.periods ??
        payload.budget_periods ??
        ["Monthly", "Quarterly", "Half-Yearly", "Yearly"];

      // Accounts grouped by category (object or array)
      const rawGrouped =
        payload.grouped_accounts ?? payload.accounts_by_category ?? payload.accounts ?? {};
      let groupedAccounts = [];
      if (Array.isArray(rawGrouped)) {
        groupedAccounts = rawGrouped;
      } else if (rawGrouped && typeof rawGrouped === "object") {
        groupedAccounts = Object.entries(rawGrouped).map(([category, items]) => ({
          category,
          accounts: Array.isArray(items)
            ? items.map((a) => ({
                id: a.id,
                name: a.name ?? a.account_name ?? "",
                code: a.code ?? a.account_code ?? "",
                type: a.type ?? a.account_type ?? "",
                category: a.category ?? category,
              }))
            : [],
        }));
      }

      return {
        fiscalYears,
        periods,
        groupedAccounts,
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load budget form options"));
    }
  }
);

// 3. POST /accounts/budgets
export const createBudget = createAsyncThunk(
  "budgets/createBudget",
  async (formData, { rejectWithValue }) => {
    const payload = toBackendPayload(formData);
    try {
      const { data } = await apiClient.post(BASE, payload);
      const raw = data?.data?.budget ?? data?.data ?? data?.budget ?? data;
      return fromBackendBudget(raw);
    } catch (err) {
      return rejectWithValue(apiErrorPayload(err, "Failed to create budget"));
    }
  }
);

export const addBudget = createBudget;

// 4. GET /accounts/budgets/{budget}
export const fetchBudgetById = createAsyncThunk(
  "budgets/fetchBudgetById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      const raw = data?.data?.budget ?? data?.data ?? data?.budget ?? data;
      return fromBackendBudget(raw);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load budget details"));
    }
  }
);

// 5. PUT /accounts/budgets/{budget}
export const updateBudget = createAsyncThunk(
  "budgets/updateBudget",
  async ({ id, formData }, { rejectWithValue }) => {
    const payload = toBackendPayload(formData);
    try {
      const { data } = await apiClient.put(`${BASE}/${id}`, payload);
      const raw = data?.data?.budget ?? data?.data ?? data?.budget ?? data;
      return fromBackendBudget(raw);
    } catch (err) {
      return rejectWithValue(apiErrorPayload(err, "Failed to update budget"));
    }
  }
);

// 6. DELETE /accounts/budgets/{budget}
export const deleteBudget = createAsyncThunk(
  "budgets/deleteBudget",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete budget"));
    }
  }
);

// 7. POST /accounts/budgets/{budget}/autofill
export const autofillBudget = createAsyncThunk(
  "budgets/autofillBudget",
  async ({ id, payload }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/autofill`, payload);
      const raw = data?.data?.budget ?? data?.data ?? data?.budget ?? data;
      return fromBackendBudget(raw);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to auto-fill budget"));
    }
  }
);

// 8. POST /accounts/budgets/{budget}/clone
export const cloneBudget = createAsyncThunk(
  "budgets/cloneBudget",
  async ({ id, payload = {} }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/clone`, payload);
      const raw = data?.data?.budget ?? data?.data ?? data?.budget ?? data;
      return fromBackendBudget(raw);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to clone budget"));
    }
  }
);

// 9. GET /accounts/budgets/{budget}/export
export const exportBudgetCsv = createAsyncThunk(
  "budgets/exportBudgetCsv",
  async ({ id, fileName }, { rejectWithValue }) => {
    try {
      const response = await apiClient.get(`${BASE}/${id}/export`, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", fileName || `budget-${id}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to export budget CSV"));
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  budgets: [],
  pagination: {
    currentPage: 1,
    lastPage: 1,
    total: 0,
    perPage: 25,
  },
  periodCounts: null,
  formOptions: {
    fiscalYears: [],
    periods: ["Monthly", "Quarterly", "Half-Yearly", "Yearly"],
    groupedAccounts: [],
  },
  selectedBudget: null,
  loading: false,
  loadingOptions: false,
  loadingDetail: false,
  submitting: false,
  actionLoading: false,
  error: null,
  fieldErrors: {},
};

const upsertBudget = (list, updated) => {
  if (!updated?.id) return list;
  const idx = list.findIndex((b) => String(b.id) === String(updated.id));
  if (idx === -1) return [updated, ...list];
  const next = [...list];
  next[idx] = { ...next[idx], ...updated };
  return next;
};

const budgetsSlice = createSlice({
  name: "budgets",
  initialState,
  reducers: {
    clearSelectedBudget: (state) => {
      state.selectedBudget = null;
    },
    clearBudgetErrors: (state) => {
      state.error = null;
      state.fieldErrors = {};
    },
  },
  extraReducers: (builder) => {
    builder
      // fetchBudgets
      .addCase(fetchBudgets.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchBudgets.fulfilled, (state, action) => {
        state.loading = false;
        state.budgets = action.payload.budgets;
        state.pagination = action.payload.pagination;
        state.periodCounts = action.payload.periodCounts;
      })
      .addCase(fetchBudgets.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // fetchBudgetFormOptions
      .addCase(fetchBudgetFormOptions.pending, (state) => {
        state.loadingOptions = true;
      })
      .addCase(fetchBudgetFormOptions.fulfilled, (state, action) => {
        state.loadingOptions = false;
        state.formOptions = action.payload;
      })
      .addCase(fetchBudgetFormOptions.rejected, (state, action) => {
        state.loadingOptions = false;
        state.error = action.payload;
      })

      // createBudget
      .addCase(createBudget.pending, (state) => {
        state.submitting = true;
        state.error = null;
        state.fieldErrors = {};
      })
      .addCase(createBudget.fulfilled, (state, action) => {
        state.submitting = false;
        if (action.payload) {
          state.budgets = upsertBudget(state.budgets, action.payload);
        }
      })
      .addCase(createBudget.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload?.message || action.payload;
        state.fieldErrors = action.payload?.errors || {};
      })

      // fetchBudgetById
      .addCase(fetchBudgetById.pending, (state) => {
        state.loadingDetail = true;
        state.error = null;
      })
      .addCase(fetchBudgetById.fulfilled, (state, action) => {
        state.loadingDetail = false;
        state.selectedBudget = action.payload;
        state.budgets = upsertBudget(state.budgets, action.payload);
      })
      .addCase(fetchBudgetById.rejected, (state, action) => {
        state.loadingDetail = false;
        state.error = action.payload;
      })

      // updateBudget
      .addCase(updateBudget.pending, (state) => {
        state.submitting = true;
        state.error = null;
        state.fieldErrors = {};
      })
      .addCase(updateBudget.fulfilled, (state, action) => {
        state.submitting = false;
        if (action.payload) {
          state.budgets = upsertBudget(state.budgets, action.payload);
          if (String(state.selectedBudget?.id) === String(action.payload.id)) {
            state.selectedBudget = action.payload;
          }
        }
      })
      .addCase(updateBudget.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload?.message || action.payload;
        state.fieldErrors = action.payload?.errors || {};
      })

      // deleteBudget
      .addCase(deleteBudget.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(deleteBudget.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.budgets = state.budgets.filter((b) => String(b.id) !== String(action.payload));
        if (String(state.selectedBudget?.id) === String(action.payload)) {
          state.selectedBudget = null;
        }
      })
      .addCase(deleteBudget.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      // autofillBudget
      .addCase(autofillBudget.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(autofillBudget.fulfilled, (state, action) => {
        state.actionLoading = false;
        if (action.payload) {
          state.selectedBudget = action.payload;
          state.budgets = upsertBudget(state.budgets, action.payload);
        }
      })
      .addCase(autofillBudget.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      // cloneBudget
      .addCase(cloneBudget.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(cloneBudget.fulfilled, (state, action) => {
        state.actionLoading = false;
        if (action.payload) {
          state.budgets = upsertBudget(state.budgets, action.payload);
        }
      })
      .addCase(cloneBudget.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      });
  },
});

export const { clearSelectedBudget, clearBudgetErrors } = budgetsSlice.actions;
export default budgetsSlice.reducer;
