// src/store/slices/accounts/dashboardSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

const BASE = "/admin/accounts/dashboard";

/* ---------- helpers ---------- */
const apiError = (err, fallback) => {
  const data = err.response?.data;
  const firstFieldError = data?.errors && Object.values(data.errors).flat()[0];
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
  const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i);
  if (match && match[1]) return match[1].replace(/['"]/g, "").trim();
  return fallback;
};

const cleanParams = (params = {}) => {
  const out = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") out[k] = v;
  });
  return out;
};

/* ---------- normalizers ---------- */
const num = (v) => Number(v) || 0;

const normalizeStats = (kpis) => {
  if (!kpis) return null;
  return {
    totalReceivables: num(kpis.total_receivables),
    currentReceivable: num(kpis.current_receivable),
    overdueReceivable: num(kpis.overdue_receivable),
    trends: {
      receivables: num(kpis.receivables_trend),
      payables: num(kpis.payables_trend),
      cash: num(kpis.cash_trend),
      profit: num(kpis.revenue_trend),
    },
    totalPayables: num(kpis.total_payables),
    currentPayable: num(kpis.current_payable),
    overduePayable: num(kpis.overdue_payable),
    cashPosition: num(kpis.cash_position),
    netRevenue: num(kpis.net_revenue),
  };
};

const normalizeInvoices = (inv) =>
  inv
    ? {
        paid: num(inv.paid),
        outstanding: num(inv.outstanding),
        dueSoon: num(inv.due_soon),
        overdue: num(inv.overdue),
        total: num(inv.total),
        period: inv.period,
      }
    : null;

const normalizeBills = (b) =>
  b
    ? {
        paid: num(b.paid),
        outstanding: num(b.outstanding),
        dueSoon: num(b.due_soon),
        overdue: num(b.overdue),
        total: num(b.total),
        period: b.period,
      }
    : null;

const normalizeReceivables = (r) =>
  r
    ? {
        total: num(r.total),
        aging: Array.isArray(r.buckets) ? r.buckets : [],
      }
    : null;

const normalizeBankAccounts = (b) =>
  b
    ? {
        accounts: Array.isArray(b.accounts)
          ? b.accounts.map((a) => ({
              id: a.id,
              name: a.account_name || a.name || "Account",
              bankName: a.bank_name || "",
              currency: a.currency || "",
              balance: num(a.statement_balance),
            }))
          : [],
        selectedBankId: b.selected_bank_id,
        statementBalance: num(b.statement_balance),
        labels: Array.isArray(b.labels) ? b.labels : [],
        values: Array.isArray(b.values) ? b.values.map(num) : [],
      }
    : null;

const normalizeCashflow = (c) =>
  c
    ? {
        period: c.period,
        total: num(c.total),
        labels: Array.isArray(c.labels) ? c.labels : [],
        series: [
          {
            name: "Inflow",
            color: "#1baf7a",
            values: Array.isArray(c.inflow) ? c.inflow.map(num) : [],
          },
          {
            name: "Outflow",
            color: "#eda100",
            values: Array.isArray(c.outflow) ? c.outflow.map(num) : [],
          },
        ],
      }
    : null;

const normalizeProfitLoss = (p) =>
  p
    ? {
        period: p.period,
        total: num(p.total),
        labels: Array.isArray(p.labels) ? p.labels : [],
        series: [
          {
            name: "Inflow",
            color: "#2a78d6",
            values: Array.isArray(p.inflow) ? p.inflow.map(num) : [],
          },
          {
            name: "Expense",
            color: "#eda100",
            values: Array.isArray(p.expense) ? p.expense.map(num) : [],
          },
        ],
      }
    : null;

/* =====================================================================
   THUNKS
   ===================================================================== */

export const fetchAccountsDashboard = createAsyncThunk(
  "accountsDashboard/fetch",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, {
        params: cleanParams(params),
      });
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load dashboard"));
    }
  }
);

export const exportAccountsDashboard = createAsyncThunk(
  "accountsDashboard/export",
  async ({ params = {}, format = "pdf" } = {}, { rejectWithValue }) => {
    try {
      const fmt = format === "excel" ? "xlsx" : format;
      const res = await apiClient.get(`${BASE}/export`, {
        params: cleanParams({ ...params, format: fmt }),
        responseType: "blob",
      });

      const contentType = res.headers?.["content-type"] || "";
      if (contentType.includes("application/json")) {
        const text = await res.data.text();
        try {
          const json = JSON.parse(text);
          throw new Error(
            json?.message ||
              (json?.errors && Object.values(json.errors).flat()[0]) ||
              "Export failed"
          );
        } catch (e) {
          throw new Error(e.message || "Export failed");
        }
      }

      const filename = extractFilename(
        res.headers,
        `accounts-dashboard.${fmt}`
      );
      return { blob: res.data, filename };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export dashboard")
      );
    }
  }
);

/* =====================================================================
   SLICE
   ===================================================================== */

const initialState = {
  data: null,
  stats: null,
  invoices: null,
  bills: null,
  receivables: null,
  payables: null,
  bankAccounts: null,
  cashflow: null,
  profitLoss: null,
  meta: null,

  loading: false,
  exporting: false,
  error: null,
  lastFetched: null,
  filters: {},
};

const dashboardSlice = createSlice({
  name: "accountsDashboard",
  initialState,
  reducers: {
    setDashboardFilters: (s, a) => {
      s.filters = { ...s.filters, ...a.payload };
    },
    clearDashboard: (s) => {
      Object.assign(s, initialState);
    },
    clearDashboardError: (s) => {
      s.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAccountsDashboard.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchAccountsDashboard.fulfilled, (s, a) => {
        s.loading = false;
        s.lastFetched = new Date().toISOString();
        s.data = a.payload;

        const p = a.payload || {};

        s.meta = {
          companyName: p.company_name,
          baseCurrency: p.base_currency,
          dateRange: p.date_range,
          startDate: p.start_date,
          endDate: p.end_date,
        };

        s.stats = normalizeStats(p.kpis);
        s.invoices = normalizeInvoices(p.invoices);
        s.bills = normalizeBills(p.bills);
        s.receivables = normalizeReceivables(p.receivables_aging);
        s.payables = null; // not present in payload
        s.bankAccounts = normalizeBankAccounts(p.bank_accounts);
        s.cashflow = normalizeCashflow(p.net_cashflow);
        s.profitLoss = normalizeProfitLoss(p.profit_and_loss);
      })
      .addCase(fetchAccountsDashboard.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      })

      .addCase(exportAccountsDashboard.pending, (s) => {
        s.exporting = true;
        s.error = null;
      })
      .addCase(exportAccountsDashboard.fulfilled, (s) => {
        s.exporting = false;
      })
      .addCase(exportAccountsDashboard.rejected, (s, a) => {
        s.exporting = false;
        s.error = a.payload;
      });
  },
});

export const {
  setDashboardFilters,
  clearDashboard,
  clearDashboardError,
} = dashboardSlice.actions;

/* ---------- selectors ---------- */
export const selectDashboard = (s) => s.accountsDashboard;
export const selectDashboardLoading = (s) => s.accountsDashboard.loading;
export const selectDashboardError = (s) => s.accountsDashboard.error;
export const selectDashboardStats = (s) => s.accountsDashboard.stats;
export const selectDashboardInvoices = (s) => s.accountsDashboard.invoices;
export const selectDashboardBills = (s) => s.accountsDashboard.bills;
export const selectDashboardReceivables = (s) => s.accountsDashboard.receivables;
export const selectDashboardBankAccounts = (s) => s.accountsDashboard.bankAccounts;
export const selectDashboardCashflow = (s) => s.accountsDashboard.cashflow;
export const selectDashboardProfitLoss = (s) => s.accountsDashboard.profitLoss;

export default dashboardSlice.reducer;