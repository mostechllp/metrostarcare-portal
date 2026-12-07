import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

const BASE = "/accounts/chart-of-accounts";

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

const inferBalanceType = (typeOrCategory = "") => {
  const lower = String(typeOrCategory).toLowerCase();
  if (
    lower.includes("asset") ||
    lower.includes("cash") ||
    lower.includes("bank") ||
    lower.includes("receivable") ||
    lower.includes("expense") ||
    lower.includes("cost of goods") ||
    lower.includes("stock")
  ) {
    return "Dr";
  }
  return "Cr";
};

const toBool = (val) => {
  if (typeof val === "string") {
    const normalized = val.trim().toLowerCase();
    return normalized !== "" && normalized !== "0" && normalized !== "false" && normalized !== "null";
  }
  return Boolean(val);
};

const fromBackendAccount = (acc) => {
  if (!acc) return null;
  const type = acc.type ?? acc.account_type ?? "";
  const category = acc.category ?? acc.account_category ?? "";
  const statusRaw = acc.status ?? (acc.is_active === false ? "inactive" : "active");
  const isActive =
    acc.is_active !== undefined
      ? toBool(acc.is_active)
      : String(statusRaw).toLowerCase() === "active";

  return {
    id: acc.id,
    name: acc.name ?? acc.account_name ?? "",
    code: acc.code ?? acc.account_code ?? "",
    type,
    category,
    parentId: acc.parent_id ?? acc.parentId ?? acc.parent?.id ?? null,
    parent:
      acc.parent_name ??
      acc.parent?.name ??
      (typeof acc.parent === "string" ? acc.parent : ""),
    description: acc.description ?? "",
    balance: Number(acc.closing_balance ?? acc.balance ?? 0),
    balanceType: acc.balance_type ?? acc.balanceType ?? inferBalanceType(type || category),
    status: String(statusRaw).toLowerCase(),
    isActive,
    watchlist: toBool(acc.watchlist ?? acc.is_watchlist),
    isSystem: toBool(acc.is_system ?? acc.isSystem),
    hasSubAccounts: toBool(
      acc.has_sub_accounts ??
        ((acc.sub_accounts_count ?? 0) > 0 ||
          (Array.isArray(acc.sub_accounts) && acc.sub_accounts.length > 0))
    ),
    subAccounts: Array.isArray(acc.sub_accounts)
      ? acc.sub_accounts.map(fromBackendAccount).filter(Boolean)
      : [],
    transactions: Array.isArray(acc.transactions) ? acc.transactions : [],
    documentsCount: Number(acc.documents_count ?? acc.documentsCount ?? 0),
    createdAt: acc.created_at ?? null,
    updatedAt: acc.updated_at ?? null,
  };
};

const toBackendPayload = (formData) => ({
  account_name: formData.name?.trim() || "",
  account_type: formData.type,
  ...(formData.category ? { category: formData.category } : {}),
  account_code: formData.code?.trim() || null,
  parent_id: formData.parent_id || formData.parentId || null,
  description: formData.description?.trim() || null,
  watchlist: Boolean(formData.watchlist),
});

const extractListAndPagination = (body) => {
  // Supports { data: [...], meta: {...} }, { data: { data: [...], current_page, ... } }, or [...]
  const root = body?.data && !Array.isArray(body.data) && Array.isArray(body.data.data)
    ? body.data
    : body;

  const rawList = Array.isArray(root)
    ? root
    : Array.isArray(root?.data)
      ? root.data
      : Array.isArray(root?.accounts)
        ? root.accounts
        : [];

  const meta = root?.meta || root || {};
  const pagination = {
    currentPage: Number(meta.current_page ?? 1),
    lastPage: Number(meta.last_page ?? 1),
    total: Number(meta.total ?? rawList.length),
    perPage: Number(meta.per_page ?? (rawList.length || 25)),
  };

  const summary = body?.summary ?? root?.summary ?? null;

  return {
    accounts: rawList.map(fromBackendAccount).filter(Boolean),
    pagination,
    summary,
  };
};

/* ---------- thunks ---------- */

// 1. GET /accounts/chart-of-accounts
export const fetchAccounts = createAsyncThunk(
  "chartOfAccounts/fetchAccounts",
  async (params = {}, { rejectWithValue }) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(
        ([, v]) => v !== "" && v !== null && v !== undefined && v !== "all"
      )
    );
    console.log("[COA API] GET /accounts/chart-of-accounts request:", cleanParams);
    try {
      const { data } = await apiClient.get(BASE, { params: cleanParams });
      console.log("[COA API] GET /accounts/chart-of-accounts response:", data);
      return extractListAndPagination(data);
    } catch (err) {
      console.log("[COA API] GET /accounts/chart-of-accounts error:", err.response?.data || err.message);
      return rejectWithValue(apiError(err, "Failed to fetch chart of accounts"));
    }
  }
);

// 2. GET /accounts/chart-of-accounts/form-options
export const fetchFormOptions = createAsyncThunk(
  "chartOfAccounts/fetchFormOptions",
  async (_, { rejectWithValue }) => {
    console.log("[COA API] GET /accounts/chart-of-accounts/form-options request");
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      console.log("[COA API] GET /accounts/chart-of-accounts/form-options response:", data);
      const payload = data?.data ?? data ?? {};
      const rawGrouped = payload.grouped_types ?? payload.grouped_categories ?? payload.categories ?? {};
      const groupedTypes = Array.isArray(rawGrouped)
        ? rawGrouped
        : Object.entries(rawGrouped).map(([label, types]) => ({
            label,
            types: Array.isArray(types) ? types : [],
          }));
      const categories = groupedTypes.map((g) => g.label || g.name || g.category).filter(Boolean);

      return {
        types: payload.account_types ?? payload.types ?? [],
        categories,
        groupedTypes,
        parentAccounts: (payload.parent_accounts ?? payload.parents ?? [])
          .map(fromBackendAccount)
          .filter(Boolean),
      };
    } catch (err) {
      console.log(
        "[COA API] GET /accounts/chart-of-accounts/form-options error:",
        err.response?.data || err.message
      );
      return rejectWithValue(apiError(err, "Failed to load form options"));
    }
  }
);

// 3. POST /accounts/chart-of-accounts
export const addAccount = createAsyncThunk(
  "chartOfAccounts/addAccount",
  async (formData, { rejectWithValue }) => {
    const payload = toBackendPayload(formData);
    console.log("[COA API] POST /accounts/chart-of-accounts request:", payload);
    try {
      const { data } = await apiClient.post(BASE, payload);
      console.log("[COA API] POST /accounts/chart-of-accounts response:", data);
      const raw = data?.data ?? data?.account ?? data;
      return fromBackendAccount(raw);
    } catch (err) {
      console.log("[COA API] POST /accounts/chart-of-accounts error:", err.response?.data || err.message);
      return rejectWithValue(apiErrorPayload(err, "Failed to create account"));
    }
  }
);

// 4. GET /accounts/chart-of-accounts/{chartOfAccount}
export const fetchAccountById = createAsyncThunk(
  "chartOfAccounts/fetchAccountById",
  async (id, { rejectWithValue }) => {
    console.log(`[COA API] GET /accounts/chart-of-accounts/${id} request`);
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      console.log(`[COA API] GET /accounts/chart-of-accounts/${id} response:`, data);
      const raw = data?.data ?? data?.account ?? data;
      return fromBackendAccount(raw);
    } catch (err) {
      console.log(
        `[COA API] GET /accounts/chart-of-accounts/${id} error:`,
        err.response?.data || err.message
      );
      return rejectWithValue(apiError(err, "Failed to load account details"));
    }
  }
);

// 5. PUT /accounts/chart-of-accounts/{chartOfAccount}
export const updateAccount = createAsyncThunk(
  "chartOfAccounts/updateAccount",
  async ({ id, formData }, { rejectWithValue }) => {
    const payload = toBackendPayload(formData);
    console.log(`[COA API] PUT /accounts/chart-of-accounts/${id} request:`, payload);
    try {
      const { data } = await apiClient.put(`${BASE}/${id}`, payload);
      console.log(`[COA API] PUT /accounts/chart-of-accounts/${id} response:`, data);
      const raw = data?.data ?? data?.account ?? data;
      return fromBackendAccount(raw);
    } catch (err) {
      console.log(
        `[COA API] PUT /accounts/chart-of-accounts/${id} error:`,
        err.response?.data || err.message
      );
      return rejectWithValue(apiErrorPayload(err, "Failed to update account"));
    }
  }
);

// 6. PATCH /accounts/chart-of-accounts/{chartOfAccount}/status
export const toggleAccountStatus = createAsyncThunk(
  "chartOfAccounts/toggleAccountStatus",
  async ({ id, status }, { rejectWithValue }) => {
    const payload = status ? { status } : {};
    console.log(`[COA API] PATCH /accounts/chart-of-accounts/${id}/status request:`, payload);
    try {
      const { data } = await apiClient.patch(`${BASE}/${id}/status`, payload);
      console.log(`[COA API] PATCH /accounts/chart-of-accounts/${id}/status response:`, data);
      const raw = data?.data ?? data?.account ?? data;
      return raw?.id ? fromBackendAccount(raw) : { id, status: raw?.status };
    } catch (err) {
      console.log(
        `[COA API] PATCH /accounts/chart-of-accounts/${id}/status error:`,
        err.response?.data || err.message
      );
      return rejectWithValue(apiError(err, "Failed to update account status"));
    }
  }
);

// 7. DELETE /accounts/chart-of-accounts/{chartOfAccount}
export const deleteAccount = createAsyncThunk(
  "chartOfAccounts/deleteAccount",
  async (id, { rejectWithValue }) => {
    console.log(`[COA API] DELETE /accounts/chart-of-accounts/${id} request`);
    try {
      const { data } = await apiClient.delete(`${BASE}/${id}`);
      console.log(`[COA API] DELETE /accounts/chart-of-accounts/${id} response:`, data);
      return id;
    } catch (err) {
      console.log(
        `[COA API] DELETE /accounts/chart-of-accounts/${id} error:`,
        err.response?.data || err.message
      );
      return rejectWithValue(apiError(err, "Failed to delete account"));
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  accounts: [],
  pagination: {
    currentPage: 1,
    lastPage: 1,
    total: 0,
    perPage: 25,
  },
  summary: null,
  formOptions: {
    types: [],
    categories: [],
    groupedTypes: [],
    parentAccounts: [],
  },
  selectedAccount: null,
  loading: false,
  loadingOptions: false,
  loadingDetail: false,
  submitting: false,
  error: null,
  fieldErrors: {},
};

const chartOfAccountsSlice = createSlice({
  name: "chartOfAccounts",
  initialState,
  reducers: {
    clearSelectedAccount: (state) => {
      state.selectedAccount = null;
    },
    clearErrors: (state) => {
      state.error = null;
      state.fieldErrors = {};
    },
  },
  extraReducers: (builder) => {
    builder
      // fetchAccounts
      .addCase(fetchAccounts.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAccounts.fulfilled, (state, action) => {
        state.loading = false;
        state.accounts = action.payload.accounts;
        state.pagination = action.payload.pagination;
        if (action.payload.summary) {
          state.summary = action.payload.summary;
        }
      })
      .addCase(fetchAccounts.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || "Failed to fetch accounts";
      })

      // fetchFormOptions
      .addCase(fetchFormOptions.pending, (state) => {
        state.loadingOptions = true;
      })
      .addCase(fetchFormOptions.fulfilled, (state, action) => {
        state.loadingOptions = false;
        state.formOptions = action.payload;
      })
      .addCase(fetchFormOptions.rejected, (state) => {
        state.loadingOptions = false;
      })

      // addAccount
      .addCase(addAccount.pending, (state) => {
        state.submitting = true;
        state.error = null;
        state.fieldErrors = {};
      })
      .addCase(addAccount.fulfilled, (state, action) => {
        state.submitting = false;
        if (action.payload) {
          state.accounts.unshift(action.payload);
          state.pagination.total += 1;
        }
      })
      .addCase(addAccount.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload?.message || "Failed to create account";
        state.fieldErrors = action.payload?.errors || {};
      })

      // fetchAccountById
      .addCase(fetchAccountById.pending, (state) => {
        state.loadingDetail = true;
        state.error = null;
      })
      .addCase(fetchAccountById.fulfilled, (state, action) => {
        state.loadingDetail = false;
        state.selectedAccount = action.payload;
        if (action.payload) {
          const idx = state.accounts.findIndex((a) => a.id === action.payload.id);
          if (idx !== -1) state.accounts[idx] = action.payload;
        }
      })
      .addCase(fetchAccountById.rejected, (state, action) => {
        state.loadingDetail = false;
        state.error = action.payload || "Failed to load account details";
      })

      // updateAccount
      .addCase(updateAccount.pending, (state) => {
        state.submitting = true;
        state.error = null;
        state.fieldErrors = {};
      })
      .addCase(updateAccount.fulfilled, (state, action) => {
        state.submitting = false;
        if (action.payload) {
          const idx = state.accounts.findIndex((a) => a.id === action.payload.id);
          if (idx !== -1) state.accounts[idx] = action.payload;
          if (state.selectedAccount?.id === action.payload.id) {
            state.selectedAccount = action.payload;
          }
        }
      })
      .addCase(updateAccount.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload?.message || "Failed to update account";
        state.fieldErrors = action.payload?.errors || {};
      })

      // toggleAccountStatus
      .addCase(toggleAccountStatus.fulfilled, (state, action) => {
        const updated = action.payload;
        if (!updated?.id) return;
        const idx = state.accounts.findIndex((a) => a.id === updated.id);
        if (idx !== -1) {
          if (updated.name) {
            state.accounts[idx] = updated;
          } else {
            const nextStatus = updated.status || (state.accounts[idx].isActive ? "inactive" : "active");
            state.accounts[idx].status = String(nextStatus).toLowerCase();
            state.accounts[idx].isActive = state.accounts[idx].status === "active";
          }
        }
        if (state.selectedAccount?.id === updated.id) {
          if (updated.name) {
            state.selectedAccount = updated;
          } else {
            const nextStatus = updated.status || (state.selectedAccount.isActive ? "inactive" : "active");
            state.selectedAccount.status = String(nextStatus).toLowerCase();
            state.selectedAccount.isActive = state.selectedAccount.status === "active";
          }
        }
      })
      .addCase(toggleAccountStatus.rejected, (state, action) => {
        state.error = action.payload || "Failed to update status";
      })

      // deleteAccount
      .addCase(deleteAccount.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(deleteAccount.fulfilled, (state, action) => {
        state.submitting = false;
        state.accounts = state.accounts.filter((a) => a.id !== action.payload);
        state.pagination.total = Math.max(0, state.pagination.total - 1);
        if (state.selectedAccount?.id === action.payload) {
          state.selectedAccount = null;
        }
      })
      .addCase(deleteAccount.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload || "Failed to delete account";
      });
  },
});

export const { clearSelectedAccount, clearErrors } = chartOfAccountsSlice.actions;
export default chartOfAccountsSlice.reducer;
