import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

const BASE = "/accounts/transaction-locking";

/* ---------- helpers ---------- */

const apiError = (err, fallback) => {
  const data = err.response?.data;
  const firstFieldError = data?.errors && Object.values(data.errors).flat()[0];
  return firstFieldError || data?.message || err.message || fallback;
};

const toBool = (val) => {
  if (typeof val === "string") {
    const normalized = val.trim().toLowerCase();
    return normalized !== "" && normalized !== "0" && normalized !== "false" && normalized !== "null";
  }
  return Boolean(val);
};

const normalizeModule = (m) => {
  if (!m) {
    return {
      locked: false,
      date: null,
      reason: "",
      partialUnlock: null,
    };
  }
  const locked = toBool(m.is_locked ?? m.locked ?? Boolean(m.lock_date ?? m.date));
  const partialFrom = (m.partial_unlock_from ?? m.partial_unlock?.from_date ?? "").slice(0, 10);
  const partialTo = (m.partial_unlock_to ?? m.partial_unlock?.to_date ?? "").slice(0, 10);
  const hasPartial = Boolean(partialFrom || partialTo || m.has_partial_unlock);

  return {
    locked,
    date: (m.lock_date ?? m.date ?? "").slice(0, 10) || null,
    reason: m.reason ?? m.lock_reason ?? "",
    partialUnlock: hasPartial
      ? {
          fromDate: partialFrom,
          toDate: partialTo,
          reason: m.partial_unlock_reason ?? m.partial_unlock?.reason ?? "",
        }
      : null,
  };
};

const normalizeModulesMap = (rawModules = {}) => {
  if (Array.isArray(rawModules)) {
    const map = {
      sales: normalizeModule(null),
      purchases: normalizeModule(null),
      banking: normalizeModule(null),
      accountant: normalizeModule(null),
    };
    rawModules.forEach((m) => {
      const key = String(m.module ?? m.key ?? m.name ?? "").toLowerCase();
      if (key in map) map[key] = normalizeModule(m);
    });
    return map;
  }

  return {
    sales: normalizeModule(rawModules.sales),
    purchases: normalizeModule(rawModules.purchases),
    banking: normalizeModule(rawModules.banking),
    accountant: normalizeModule(rawModules.accountant),
  };
};

const normalizeHistoryLog = (log, idx = 0) => ({
  id: log.id ?? `tlog-${idx}`,
  module: log.module ?? "all",
  action: log.action ?? log.event ?? "",
  lockDate: (log.lock_date ?? log.date ?? "").slice(0, 10),
  fromDate: (log.from_date ?? "").slice(0, 10),
  toDate: (log.to_date ?? "").slice(0, 10),
  reason: log.reason ?? "",
  performedBy: log.performed_by ?? log.user_name ?? log.user?.name ?? "System",
  createdAt: log.created_at ?? null,
});

/* ---------- thunks ---------- */

// 1. GET /accounts/transaction-locking
export const fetchTransactionLocking = createAsyncThunk(
  "transactionLocking/fetchIndex",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE);
      const payload = data?.data ?? data ?? {};
      const modules = normalizeModulesMap(payload.modules ?? payload.locks ?? payload);
      const rawSettings = payload.settings ?? {};
      const settings = {
        lockMode: rawSettings.lock_mode ?? rawSettings.lockMode ?? payload.lock_mode ?? "individual",
        restrictNegativeStock: toBool(
          rawSettings.restrict_negative_stock ??
            rawSettings.restrictNegativeStock ??
            payload.restrict_negative_stock
        ),
      };
      const recentLogs = (payload.recent_logs ?? payload.logs ?? payload.history ?? []).map(
        normalizeHistoryLog
      );
      return { modules, settings, recentLogs };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load transaction locking status"));
    }
  }
);

// 2. POST /accounts/transaction-locking/lock
export const lockTransactions = createAsyncThunk(
  "transactionLocking/lock",
  async ({ module, lock_date, reason }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/lock`, {
        module,
        lock_date,
        reason,
      });
      return data?.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to lock transactions"));
    }
  }
);

// 3. PUT /accounts/transaction-locking/edit
export const editTransactionLock = createAsyncThunk(
  "transactionLocking/edit",
  async ({ module, lock_date, reason }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.put(`${BASE}/edit`, {
        module,
        lock_date,
        reason,
      });
      return data?.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update lock date"));
    }
  }
);

// 4. POST /accounts/transaction-locking/unlock
export const unlockTransactions = createAsyncThunk(
  "transactionLocking/unlock",
  async ({ module, reason }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/unlock`, { module, reason });
      return data?.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to unlock transactions"));
    }
  }
);

// 5. POST /accounts/transaction-locking/partial-unlock
export const partialUnlockTransactions = createAsyncThunk(
  "transactionLocking/partialUnlock",
  async ({ module, from_date, to_date, reason }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/partial-unlock`, {
        module,
        from_date,
        to_date,
        reason,
      });
      return data?.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to apply partial unlock"));
    }
  }
);

// 6. POST /accounts/transaction-locking/cancel-partial-unlock
export const cancelPartialUnlock = createAsyncThunk(
  "transactionLocking/cancelPartialUnlock",
  async ({ module }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/cancel-partial-unlock`, { module });
      return data?.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to cancel partial unlock"));
    }
  }
);

// 7. PUT /accounts/transaction-locking/settings
export const updateLockSettings = createAsyncThunk(
  "transactionLocking/updateSettings",
  async ({ lock_mode, restrict_negative_stock }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.put(`${BASE}/settings`, {
        lock_mode,
        restrict_negative_stock: Boolean(restrict_negative_stock),
      });
      const res = data?.data?.settings ?? data?.data ?? data ?? {};
      return {
        lockMode: res.lock_mode ?? lock_mode,
        restrictNegativeStock: toBool(
          res.restrict_negative_stock ?? restrict_negative_stock
        ),
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update settings"));
    }
  }
);

// 8. POST /accounts/transaction-locking/check
export const checkTransactionLock = createAsyncThunk(
  "transactionLocking/check",
  async ({ module, transaction_date }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/check`, {
        module,
        transaction_date,
      });
      const res = data?.data ?? data ?? {};
      return {
        isLocked: toBool(res.is_locked ?? res.locked),
        message: res.message ?? data?.message ?? "",
        module,
        transactionDate: transaction_date,
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to check lock status"));
    }
  }
);

// 9. GET /accounts/transaction-locking/history
export const fetchLockHistory = createAsyncThunk(
  "transactionLocking/fetchHistory",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/history`, { params });
      const root =
        data?.data && !Array.isArray(data.data) && typeof data.data === "object"
          ? data.data
          : data;
      const rawList = Array.isArray(root)
        ? root
        : Array.isArray(root?.history)
          ? root.history
          : Array.isArray(root?.logs)
            ? root.logs
            : Array.isArray(root?.data)
              ? root.data
              : [];
      const meta = root?.pagination || root?.meta || root || {};
      return {
        history: rawList.map(normalizeHistoryLog),
        pagination: {
          currentPage: Number(meta.current_page ?? 1),
          lastPage: Number(meta.last_page ?? 1),
          total: Number(meta.total ?? rawList.length),
          perPage: Number(meta.per_page ?? 20),
        },
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load locking history"));
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  modules: {
    sales: normalizeModule(null),
    purchases: normalizeModule(null),
    banking: normalizeModule(null),
    accountant: normalizeModule(null),
  },
  settings: {
    lockMode: "individual",
    restrictNegativeStock: false,
  },
  history: [],
  historyPagination: {
    currentPage: 1,
    lastPage: 1,
    total: 0,
    perPage: 20,
  },
  checkResult: null,
  loading: false,
  actionLoading: false,
  loadingHistory: false,
  error: null,
};

const transactionLockingSlice = createSlice({
  name: "transactionLocking",
  initialState,
  reducers: {
    clearLockCheck: (state) => {
      state.checkResult = null;
    },
    clearLockError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTransactionLocking.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTransactionLocking.fulfilled, (state, action) => {
        state.loading = false;
        state.modules = action.payload.modules;
        state.settings = action.payload.settings;
        if (action.payload.recentLogs?.length && state.history.length === 0) {
          state.history = action.payload.recentLogs;
        }
      })
      .addCase(fetchTransactionLocking.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      .addCase(lockTransactions.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(lockTransactions.fulfilled, (state) => {
        state.actionLoading = false;
      })
      .addCase(lockTransactions.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      .addCase(editTransactionLock.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(editTransactionLock.fulfilled, (state) => {
        state.actionLoading = false;
      })
      .addCase(editTransactionLock.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      .addCase(unlockTransactions.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(unlockTransactions.fulfilled, (state) => {
        state.actionLoading = false;
      })
      .addCase(unlockTransactions.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      .addCase(partialUnlockTransactions.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(partialUnlockTransactions.fulfilled, (state) => {
        state.actionLoading = false;
      })
      .addCase(partialUnlockTransactions.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      .addCase(cancelPartialUnlock.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(cancelPartialUnlock.fulfilled, (state) => {
        state.actionLoading = false;
      })
      .addCase(cancelPartialUnlock.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      .addCase(updateLockSettings.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(updateLockSettings.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.settings = action.payload;
      })
      .addCase(updateLockSettings.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      .addCase(checkTransactionLock.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(checkTransactionLock.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.checkResult = action.payload;
      })
      .addCase(checkTransactionLock.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      .addCase(fetchLockHistory.pending, (state) => {
        state.loadingHistory = true;
      })
      .addCase(fetchLockHistory.fulfilled, (state, action) => {
        state.loadingHistory = false;
        state.history = action.payload.history;
        state.historyPagination = action.payload.pagination;
      })
      .addCase(fetchLockHistory.rejected, (state, action) => {
        state.loadingHistory = false;
        state.error = action.payload;
      });
  },
});

export const { clearLockCheck, clearLockError } = transactionLockingSlice.actions;
export default transactionLockingSlice.reducer;
