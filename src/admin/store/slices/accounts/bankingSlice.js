// src/store/slices/accounts/bankingSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

/* ---------- helpers ---------- */

const BASE = "/admin/accounts/banking/accounts";

const toNumber = (v) => Number(v) || 0;

const capitalize = (s) =>
  s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : "";

/* ---- camelCase formData → snake_case payload ---- */

const buildAccountPayload = (d) => ({
  account_type: d.accountType ?? "Bank",             // "Bank" | "Credit Card"
  account_name: d.accountName ?? null,
  account_code: d.accountCode ?? null,
  currency: d.currency || "INR",
  account_number: d.accountNumber ?? null,
  bank_name: d.bankName ?? null,
  ifsc: d.ifsc ?? null,
  users: d.users ?? null,                            // string | array — backend decides
  description: d.description ?? null,
  make_primary: Boolean(d.makePrimary),
});

/* ---- snake_case → camelCase (UI shape) ---- */

const fromBackendAccount = (a) => {
  if (!a) return a;

  const typeRaw = a.account_type ?? a.type ?? "bank";
  const type =
    String(typeRaw).toLowerCase() === "credit card" ||
    String(typeRaw).toLowerCase() === "credit_card"
      ? "Credit Card"
      : capitalize(typeRaw); // "Bank" | "Cash" | "Other Current Asset" ...

  return {
    id: a.id,
    accountType: type,
    name: a.account_name ?? a.name ?? "",
    accountCode: a.account_code ?? a.accountCode ?? "",
    currency: a.currency ?? "INR",
    accountNumber: a.account_number ?? a.accountNumber ?? "",
    bankName: a.bank_name ?? a.bankName ?? "",
    ifsc: a.ifsc ?? "",
    users: a.users ?? "",
    description: a.description ?? "",
    isPrimary: Boolean(a.is_primary ?? a.isPrimary),
    status: a.status ? capitalize(a.status) : "Active",
    amountInBank: toNumber(
      a.amount_in_bank ?? a.amountInBank ?? a.balance ?? 0
    ),
    amountInBooks: toNumber(a.amount_in_books ?? a.amountInBooks ?? 0),
    uncategorized: toNumber(a.uncategorized ?? 0),
    pendingChecks: toNumber(a.pending_checks ?? a.pendingChecks ?? 0),
    createdAt: a.created_at ?? null,
    updatedAt: a.updated_at ?? null,
  };
};

/* ---- error extraction ---- */

const apiError = (err, fallback) => {
  const data = err.response?.data;
  const firstFieldError =
    data?.errors && Object.values(data.errors).flat()[0];
  return firstFieldError || data?.message || err.message || fallback;
};

/* ---------- thunks ---------- */

export const fetchBankAccounts = createAsyncThunk(
  "banking/fetchBankAccounts",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, { params });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator)
        ? paginator
        : paginator?.data ?? [];
      return {
        list: list.map(fromBackendAccount),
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
        apiError(err, "Failed to fetch bank accounts")
      );
    }
  }
);

export const fetchBankAccountById = createAsyncThunk(
  "banking/fetchBankAccountById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendAccount(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to fetch bank account")
      );
    }
  }
);

export const addBankAccount = createAsyncThunk(
  "banking/addBankAccount",
  async (formData, { rejectWithValue }) => {
    try {
      const payload = buildAccountPayload(formData);
      const { data } = await apiClient.post(BASE, payload);
      return fromBackendAccount(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to add account"));
    }
  }
);

export const updateBankAccount = createAsyncThunk(
  "banking/updateBankAccount",
  async ({ id, ...formData }, { rejectWithValue }) => {
    try {
      const payload = buildAccountPayload(formData);
      const { data } = await apiClient.put(`${BASE}/${id}`, payload);
      return fromBackendAccount(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update account"));
    }
  }
);

export const toggleBankAccountStatus = createAsyncThunk(
  "banking/toggleBankAccountStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`${BASE}/${id}/status`, {
        status,
      });
      return fromBackendAccount(data.data ?? data ?? { id, status });
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to update account status")
      );
    }
  }
);

export const setPrimaryBankAccount = createAsyncThunk(
  "banking/setPrimaryBankAccount",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`${BASE}/${id}/primary`);
      return fromBackendAccount(data.data ?? data ?? { id, is_primary: true });
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to set primary account")
      );
    }
  }
);

export const deleteBankAccount = createAsyncThunk(
  "banking/deleteBankAccount",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete account"));
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  accounts: [],
  selectedAccount: null,
  pagination: { currentPage: 1, perPage: 25, total: 0, lastPage: 1 },
  summary: null,
  loading: false,
  detailLoading: false,
  submitting: false,
  deleting: false,
  error: null,
};

const bankingSlice = createSlice({
  name: "banking",
  initialState,
  reducers: {
    clearError: (s) => {
      s.error = null;
    },
    clearSelectedAccount: (s) => {
      s.selectedAccount = null;
    },
    clearAccounts: (s) => {
      s.accounts = [];
      s.pagination = initialState.pagination;
      s.summary = null;
    },
  },
  extraReducers: (builder) => {
    /* list */
    builder
      .addCase(fetchBankAccounts.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchBankAccounts.fulfilled, (s, a) => {
        s.loading = false;
        s.accounts = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
        s.summary = a.payload.summary;
      })
      .addCase(fetchBankAccounts.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* single */
    builder
      .addCase(fetchBankAccountById.pending, (s) => {
        s.detailLoading = true;
        s.error = null;
      })
      .addCase(fetchBankAccountById.fulfilled, (s, a) => {
        s.detailLoading = false;
        s.selectedAccount = a.payload || null;
        const idx = s.accounts.findIndex((x) => x.id === a.payload?.id);
        if (idx !== -1) s.accounts[idx] = a.payload;
      })
      .addCase(fetchBankAccountById.rejected, (s, a) => {
        s.detailLoading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(addBankAccount.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(addBankAccount.fulfilled, (s, a) => {
        s.submitting = false;
        s.accounts.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(addBankAccount.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updateBankAccount.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(updateBankAccount.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.accounts.findIndex((x) => x.id === a.payload.id);
        if (idx !== -1) s.accounts[idx] = a.payload;
        if (s.selectedAccount?.id === a.payload.id) {
          s.selectedAccount = a.payload;
        }
      })
      .addCase(updateBankAccount.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* toggle status */
    builder
      .addCase(toggleBankAccountStatus.pending, (s) => {
        s.submitting = true;
      })
      .addCase(toggleBankAccountStatus.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.accounts.findIndex((x) => x.id === a.payload.id);
        if (idx !== -1) s.accounts[idx] = a.payload;
        if (s.selectedAccount?.id === a.payload.id) {
          s.selectedAccount = a.payload;
        }
      })
      .addCase(toggleBankAccountStatus.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* set primary */
    builder
      .addCase(setPrimaryBankAccount.pending, (s) => {
        s.submitting = true;
      })
      .addCase(setPrimaryBankAccount.fulfilled, (s, a) => {
        s.submitting = false;
        // Backend is authoritative — but to be safe, clear other primaries locally too.
        s.accounts = s.accounts.map((acc) =>
          acc.id === a.payload.id
            ? { ...acc, isPrimary: true }
            : { ...acc, isPrimary: false }
        );
        if (s.selectedAccount) {
          s.selectedAccount = {
            ...s.selectedAccount,
            isPrimary: s.selectedAccount.id === a.payload.id,
          };
        }
      })
      .addCase(setPrimaryBankAccount.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deleteBankAccount.pending, (s) => {
        s.deleting = true;
        s.error = null;
      })
      .addCase(deleteBankAccount.fulfilled, (s, a) => {
        s.deleting = false;
        s.accounts = s.accounts.filter((acc) => acc.id !== a.payload);
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (s.selectedAccount?.id === a.payload) s.selectedAccount = null;
      })
      .addCase(deleteBankAccount.rejected, (s, a) => {
        s.deleting = false;
        s.error = a.payload;
      });
  },
});

export const {
  clearError,
  clearSelectedAccount,
  clearAccounts,
} = bankingSlice.actions;

export default bankingSlice.reducer;