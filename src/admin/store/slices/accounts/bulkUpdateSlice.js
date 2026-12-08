import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

const BASE = "/accounts/bulk-update";

/* ---------- helpers ---------- */

const apiError = (err, fallback) => {
  const data = err.response?.data;
  const firstFieldError = data?.errors && Object.values(data.errors).flat()[0];
  return firstFieldError || data?.message || err.message || fallback;
};

const normalizeAccount = (a) => ({
  id: a.id,
  name: a.name ?? a.account_name ?? "",
  code: a.code ?? a.account_code ?? "",
  type: a.type ?? a.account_type ?? "",
  category: a.category ?? a.account_category ?? "",
});

const normalizeContact = (c, defaultType = "") => ({
  id: c.id,
  name: c.name ?? c.display_name ?? c.company_name ?? "",
  type: c.type ?? c.contact_type ?? defaultType,
});

const normalizeMatch = (m, idx = 0) => ({
  id: m.id ?? m.line_id ?? `match-${idx}`,
  transactionId: m.transaction_id ?? m.document_id ?? m.id,
  transactionType: m.transaction_type ?? m.type ?? "",
  transactionNumber: m.transaction_number ?? m.number ?? m.reference ?? "",
  date: (m.date ?? m.transaction_date ?? "").slice(0, 10),
  contactName: m.contact_name ?? m.contact?.name ?? "",
  accountId: m.account_id ?? m.account?.id ?? null,
  accountName: m.account_name ?? m.account?.name ?? "",
  description: m.description ?? m.notes ?? "",
  amount: Number(m.amount ?? m.total ?? 0),
  raw: m,
});

const normalizeHistoryBatch = (h) => ({
  id: h.id,
  sourceAccountName: h.source_account_name ?? h.from_account?.name ?? "",
  destinationAccountName: h.destination_account_name ?? h.to_account?.name ?? "",
  affectedCount: Number(h.affected_count ?? h.transactions_count ?? h.count ?? 0),
  totalAmount: Number(h.total_amount ?? 0),
  performedBy: h.performed_by ?? h.user?.name ?? h.user_name ?? "System",
  createdAt: h.created_at ?? null,
  items: Array.isArray(h.items)
    ? h.items
    : Array.isArray(h.affected_items)
      ? h.affected_items
      : Array.isArray(h.line_items)
        ? h.line_items
        : [],
});

/* ---------- thunks ---------- */

// 1. GET /accounts/bulk-update/form-options
export const fetchBulkUpdateFormOptions = createAsyncThunk(
  "bulkUpdate/fetchFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const payload = data?.data ?? data ?? {};

      const accounts = (payload.accounts ?? []).map(normalizeAccount);

      let contacts = [];
      if (Array.isArray(payload.contacts)) {
        contacts = payload.contacts.map((c) => normalizeContact(c));
      } else if (payload.contacts && typeof payload.contacts === "object") {
        const customers = (payload.contacts.customers ?? []).map((c) =>
          normalizeContact(c, "customer")
        );
        const vendors = (payload.contacts.vendors ?? []).map((v) =>
          normalizeContact(v, "vendor")
        );
        contacts = [...customers, ...vendors];
      }

      const transactionTypes = (
        payload.transaction_types ?? payload.transactionTypes ?? []
      ).map((t) =>
        typeof t === "string"
          ? { value: t, label: t }
          : { value: t.value ?? t.key ?? t.id ?? "", label: t.label ?? t.name ?? t.value ?? "" }
      );

      return { accounts, contacts, transactionTypes };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load bulk update options"));
    }
  }
);

// 2. POST /accounts/bulk-update/filter
export const filterBulkTransactions = createAsyncThunk(
  "bulkUpdate/filter",
  async (filters, { rejectWithValue }) => {
    const payload = {
      ...(filters.accountId ? { account_id: Number(filters.accountId) } : {}),
      ...(filters.contactId ? { contact_id: Number(filters.contactId) } : {}),
      ...(filters.contactType ? { contact_type: filters.contactType } : {}),
      ...(filters.transactionType ? { transaction_type: filters.transactionType } : {}),
      ...(filters.dateFrom ? { date_from: filters.dateFrom } : {}),
      ...(filters.dateTo ? { date_to: filters.dateTo } : {}),
      ...(filters.minAmount !== "" && filters.minAmount !== undefined
        ? { min_amount: Number(filters.minAmount) }
        : {}),
      ...(filters.maxAmount !== "" && filters.maxAmount !== undefined
        ? { max_amount: Number(filters.maxAmount) }
        : {}),
    };
    try {
      const { data } = await apiClient.post(`${BASE}/filter`, payload);
      const root = data?.data ?? data ?? {};
      const rawMatches = Array.isArray(root)
        ? root
        : Array.isArray(root.matches)
          ? root.matches
          : Array.isArray(root.transactions)
            ? root.transactions
            : Array.isArray(root.data)
              ? root.data
              : [];
      const destinationAccounts = (
        root.destination_accounts ?? root.destinationAccounts ?? []
      ).map(normalizeAccount);

      return {
        matches: rawMatches.map(normalizeMatch),
        destinationAccounts,
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to filter transactions"));
    }
  }
);

// 3. POST /accounts/bulk-update/execute
export const executeBulkUpdate = createAsyncThunk(
  "bulkUpdate/execute",
  async ({ destinationAccountId, items }, { rejectWithValue }) => {
    const payload = {
      destination_account_id: Number(destinationAccountId),
      items,
      transaction_ids: items.map((i) => i.id ?? i.transaction_id),
    };
    try {
      const { data } = await apiClient.post(`${BASE}/execute`, payload);
      return data?.data ?? data ?? {};
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to execute bulk update"));
    }
  }
);

// 4. GET /accounts/bulk-update/history
export const fetchBulkUpdateHistory = createAsyncThunk(
  "bulkUpdate/fetchHistory",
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
        history: rawList.map(normalizeHistoryBatch),
        pagination: {
          currentPage: Number(meta.current_page ?? 1),
          lastPage: Number(meta.last_page ?? 1),
          total: Number(meta.total ?? rawList.length),
          perPage: Number(meta.per_page ?? 20),
        },
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load bulk update history"));
    }
  }
);

// 5. GET /accounts/bulk-update/history/{bulkUpdateLog}
export const fetchBulkUpdateHistoryById = createAsyncThunk(
  "bulkUpdate/fetchHistoryById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/history/${id}`);
      const raw = data?.data?.log ?? data?.data ?? data?.log ?? data;
      return normalizeHistoryBatch(raw);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load batch details"));
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  formOptions: {
    accounts: [],
    contacts: [],
    transactionTypes: [],
  },
  matches: [],
  destinationAccounts: [],
  history: [],
  historyPagination: {
    currentPage: 1,
    lastPage: 1,
    total: 0,
    perPage: 20,
  },
  selectedBatch: null,
  loadingOptions: false,
  filtering: false,
  executing: false,
  loadingHistory: false,
  loadingBatchDetail: false,
  error: null,
};

const bulkUpdateSlice = createSlice({
  name: "bulkUpdate",
  initialState,
  reducers: {
    clearBulkMatches: (state) => {
      state.matches = [];
      state.destinationAccounts = [];
      state.error = null;
    },
    clearSelectedBatch: (state) => {
      state.selectedBatch = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchBulkUpdateFormOptions.pending, (state) => {
        state.loadingOptions = true;
      })
      .addCase(fetchBulkUpdateFormOptions.fulfilled, (state, action) => {
        state.loadingOptions = false;
        state.formOptions = action.payload;
      })
      .addCase(fetchBulkUpdateFormOptions.rejected, (state, action) => {
        state.loadingOptions = false;
        state.error = action.payload;
      })

      .addCase(filterBulkTransactions.pending, (state) => {
        state.filtering = true;
        state.error = null;
      })
      .addCase(filterBulkTransactions.fulfilled, (state, action) => {
        state.filtering = false;
        state.matches = action.payload.matches;
        state.destinationAccounts = action.payload.destinationAccounts;
      })
      .addCase(filterBulkTransactions.rejected, (state, action) => {
        state.filtering = false;
        state.error = action.payload;
      })

      .addCase(executeBulkUpdate.pending, (state) => {
        state.executing = true;
        state.error = null;
      })
      .addCase(executeBulkUpdate.fulfilled, (state) => {
        state.executing = false;
        state.matches = [];
      })
      .addCase(executeBulkUpdate.rejected, (state, action) => {
        state.executing = false;
        state.error = action.payload;
      })

      .addCase(fetchBulkUpdateHistory.pending, (state) => {
        state.loadingHistory = true;
      })
      .addCase(fetchBulkUpdateHistory.fulfilled, (state, action) => {
        state.loadingHistory = false;
        state.history = action.payload.history;
        state.historyPagination = action.payload.pagination;
      })
      .addCase(fetchBulkUpdateHistory.rejected, (state, action) => {
        state.loadingHistory = false;
        state.error = action.payload;
      })

      .addCase(fetchBulkUpdateHistoryById.pending, (state) => {
        state.loadingBatchDetail = true;
      })
      .addCase(fetchBulkUpdateHistoryById.fulfilled, (state, action) => {
        state.loadingBatchDetail = false;
        state.selectedBatch = action.payload;
      })
      .addCase(fetchBulkUpdateHistoryById.rejected, (state, action) => {
        state.loadingBatchDetail = false;
        state.error = action.payload;
      });
  },
});

export const { clearBulkMatches, clearSelectedBatch } = bulkUpdateSlice.actions;
export default bulkUpdateSlice.reducer;
