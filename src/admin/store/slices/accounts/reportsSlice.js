// src/store/slices/accounts/reportsSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

const PNL_BASE = "/admin/accounts/reports/profit-and-loss";
const ACCOUNTANT_BASE = "/admin/accounts/reports";

/* ---------- helpers ---------- */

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
  const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i);
  if (match && match[1]) return match[1].replace(/['"]/g, "").trim();
  return fallback;
};

// Strip undefined / null / "" so we don't send empty params
const cleanParams = (params = {}) => {
  const out = {};
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") out[k] = v;
  });
  return out;
};

// Generic JSON fetch helper for the new reports
const fetchReportJson = async (url, params = {}) => {
  const { data } = await apiClient.get(url, { params: cleanParams(params) });
  return data.data ?? data;
};

// Generic blob download helper (general /export endpoint)
const fetchReportBlob = async (url, params = {}, fallbackName) => {
  const res = await apiClient.get(url, {
    params: cleanParams(params),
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
  return {
    blob: res.data,
    filename: extractFilename(res.headers, fallbackName),
  };
};

/* =====================================================================
   PROFIT & LOSS (existing)
   ===================================================================== */

export const fetchPnlFormOptions = createAsyncThunk(
  "reports/fetchPnlFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${PNL_BASE}/form-options`);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load report options"));
    }
  }
);

export const fetchProfitAndLoss = createAsyncThunk(
  "reports/fetchProfitAndLoss",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await fetchReportJson(PNL_BASE, params);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch Profit & Loss data"));
    }
  }
);

export const exportPnlPdf = createAsyncThunk(
  "reports/exportPnlPdf",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await fetchReportBlob(
        `${PNL_BASE}/export/pdf`,
        params,
        "profit-and-loss.pdf"
      );
    } catch (err) {
      return rejectWithValue(await extractBlobError(err, "Failed to export PDF"));
    }
  }
);

export const exportPnlExcel = createAsyncThunk(
  "reports/exportPnlExcel",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await fetchReportBlob(
        `${PNL_BASE}/export/excel`,
        params,
        "profit-and-loss.xlsx"
      );
    } catch (err) {
      return rejectWithValue(await extractBlobError(err, "Failed to export Excel"));
    }
  }
);

export const exportPnlGeneric = createAsyncThunk(
  "reports/exportPnlGeneric",
  async (params = {}, { rejectWithValue }) => {
    try {
      const format = params.format || "csv";
      return await fetchReportBlob(
        `${PNL_BASE}/export`,
        params,
        `profit-and-loss.${format}`
      );
    } catch (err) {
      return rejectWithValue(await extractBlobError(err, "Failed to export file"));
    }
  }
);

/* =====================================================================
   ACCOUNTANT REPORTS (existing 4)
   ===================================================================== */

export const fetchAccountantFormOptions = createAsyncThunk(
  "reports/fetchAccountantFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${ACCOUNTANT_BASE}/accountant/form-options`);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load report options"));
    }
  }
);

export const fetchAccountTypeSummary = createAsyncThunk(
  "reports/fetchAccountTypeSummary",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await fetchReportJson(`${ACCOUNTANT_BASE}/account-type-summary`, params);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch Account Type Summary"));
    }
  }
);

export const fetchGeneralLedger = createAsyncThunk(
  "reports/fetchGeneralLedger",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await fetchReportJson(`${ACCOUNTANT_BASE}/general-ledger`, params);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch General Ledger"));
    }
  }
);

export const fetchDetailedGeneralLedger = createAsyncThunk(
  "reports/fetchDetailedGeneralLedger",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await fetchReportJson(`${ACCOUNTANT_BASE}/detailed-general-ledger`, params);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch Detailed General Ledger"));
    }
  }
);

export const fetchTrialBalance = createAsyncThunk(
  "reports/fetchTrialBalance",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await fetchReportJson(`${ACCOUNTANT_BASE}/trial-balance`, params);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch Trial Balance"));
    }
  }
);

export const exportAccountantReport = createAsyncThunk(
  "reports/exportAccountantReport",
  async ({ endpoint, params = {}, format = "xlsx" }, { rejectWithValue }) => {
    try {
      const fmt = format === "excel" ? "xlsx" : format;
      const url = `${ACCOUNTANT_BASE}/${endpoint}/export`;
      return await fetchReportBlob(url, { ...params, format: fmt }, `${endpoint}.${fmt}`);
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, `Failed to export ${endpoint} as ${format}`)
      );
    }
  }
);

/* =====================================================================
   NEW REPORTS — base for these is configurable
   ===================================================================== */

const NEW_REPORTS_BASE = "/admin/accounts/reports";

/* ----- 1. Profit and Loss (Schedule III) ----- */
const PNL_S3_SLUG = "profit-and-loss-schedule-iii";

export const fetchPnlSchedule3FormOptions = createAsyncThunk(
  "reports/fetchPnlSchedule3FormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${NEW_REPORTS_BASE}/${PNL_S3_SLUG}/form-options`);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load P&L Schedule III options"));
    }
  }
);

export const fetchPnlSchedule3 = createAsyncThunk(
  "reports/fetchPnlSchedule3",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await fetchReportJson(`${NEW_REPORTS_BASE}/${PNL_S3_SLUG}`, params);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch P&L Schedule III"));
    }
  }
);

export const exportPnlSchedule3 = createAsyncThunk(
  "reports/exportPnlSchedule3",
  async ({ params = {}, format = "pdf" } = {}, { rejectWithValue }) => {
    try {
      const fmt = format === "excel" ? "xlsx" : format;
      return await fetchReportBlob(
        `${NEW_REPORTS_BASE}/${PNL_S3_SLUG}/export`,
        { ...params, format: fmt },
        `${PNL_S3_SLUG}.${fmt}`
      );
    } catch (err) {
      return rejectWithValue(await extractBlobError(err, "Failed to export P&L Schedule III"));
    }
  }
);

/* ----- 2. Cash Flow Statement ----- */
const CASH_FLOW_SLUG = "cash-flow-statement";

export const fetchCashFlowFormOptions = createAsyncThunk(
  "reports/fetchCashFlowFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${NEW_REPORTS_BASE}/${CASH_FLOW_SLUG}/form-options`);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load Cash Flow options"));
    }
  }
);

export const fetchCashFlowStatement = createAsyncThunk(
  "reports/fetchCashFlowStatement",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await fetchReportJson(`${NEW_REPORTS_BASE}/${CASH_FLOW_SLUG}`, params);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch Cash Flow Statement"));
    }
  }
);

export const exportCashFlowStatement = createAsyncThunk(
  "reports/exportCashFlowStatement",
  async ({ params = {}, format = "pdf" } = {}, { rejectWithValue }) => {
    try {
      const fmt = format === "excel" ? "xlsx" : format;
      return await fetchReportBlob(
        `${NEW_REPORTS_BASE}/${CASH_FLOW_SLUG}/export`,
        { ...params, format: fmt },
        `${CASH_FLOW_SLUG}.${fmt}`
      );
    } catch (err) {
      return rejectWithValue(await extractBlobError(err, "Failed to export Cash Flow"));
    }
  }
);

/* ----- 3. Balance Sheet ----- */
const BALANCE_SHEET_SLUG = "balance-sheet";

export const fetchBalanceSheetFormOptions = createAsyncThunk(
  "reports/fetchBalanceSheetFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${NEW_REPORTS_BASE}/${BALANCE_SHEET_SLUG}/form-options`);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load Balance Sheet options"));
    }
  }
);

export const fetchBalanceSheet = createAsyncThunk(
  "reports/fetchBalanceSheet",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await fetchReportJson(`${NEW_REPORTS_BASE}/${BALANCE_SHEET_SLUG}`, params);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch Balance Sheet"));
    }
  }
);

export const exportBalanceSheet = createAsyncThunk(
  "reports/exportBalanceSheet",
  async ({ params = {}, format = "pdf" } = {}, { rejectWithValue }) => {
    try {
      const fmt = format === "excel" ? "xlsx" : format;
      return await fetchReportBlob(
        `${NEW_REPORTS_BASE}/${BALANCE_SHEET_SLUG}/export`,
        { ...params, format: fmt },
        `${BALANCE_SHEET_SLUG}.${fmt}`
      );
    } catch (err) {
      return rejectWithValue(await extractBlobError(err, "Failed to export Balance Sheet"));
    }
  }
);

/* ----- 4. Horizontal Balance Sheet ----- */
const HORIZONTAL_BS_SLUG = "horizontal-balance-sheet";

export const fetchHorizontalBalanceSheetFormOptions = createAsyncThunk(
  "reports/fetchHorizontalBalanceSheetFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${NEW_REPORTS_BASE}/${HORIZONTAL_BS_SLUG}/form-options`);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load Horizontal Balance Sheet options"));
    }
  }
);

export const fetchHorizontalBalanceSheet = createAsyncThunk(
  "reports/fetchHorizontalBalanceSheet",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await fetchReportJson(`${NEW_REPORTS_BASE}/${HORIZONTAL_BS_SLUG}`, params);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch Horizontal Balance Sheet"));
    }
  }
);

export const exportHorizontalBalanceSheet = createAsyncThunk(
  "reports/exportHorizontalBalanceSheet",
  async ({ params = {}, format = "pdf" } = {}, { rejectWithValue }) => {
    try {
      const fmt = format === "excel" ? "xlsx" : format;
      return await fetchReportBlob(
        `${NEW_REPORTS_BASE}/${HORIZONTAL_BS_SLUG}/export`,
        { ...params, format: fmt },
        `${HORIZONTAL_BS_SLUG}.${fmt}`
      );
    } catch (err) {
      return rejectWithValue(await extractBlobError(err, "Failed to export Horizontal Balance Sheet"));
    }
  }
);

/* ----- 5. Balance Sheet (Schedule III) ----- */
const BALANCE_SHEET_S3_SLUG = "balance-sheet-schedule-iii";

export const fetchBalanceSheetSchedule3FormOptions = createAsyncThunk(
  "reports/fetchBalanceSheetSchedule3FormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${NEW_REPORTS_BASE}/${BALANCE_SHEET_S3_SLUG}/form-options`);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load Balance Sheet Schedule III options"));
    }
  }
);

export const fetchBalanceSheetSchedule3 = createAsyncThunk(
  "reports/fetchBalanceSheetSchedule3",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await fetchReportJson(`${NEW_REPORTS_BASE}/${BALANCE_SHEET_S3_SLUG}`, params);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch Balance Sheet Schedule III"));
    }
  }
);

export const exportBalanceSheetSchedule3 = createAsyncThunk(
  "reports/exportBalanceSheetSchedule3",
  async ({ params = {}, format = "pdf" } = {}, { rejectWithValue }) => {
    try {
      const fmt = format === "excel" ? "xlsx" : format;
      return await fetchReportBlob(
        `${NEW_REPORTS_BASE}/${BALANCE_SHEET_S3_SLUG}/export`,
        { ...params, format: fmt },
        `${BALANCE_SHEET_S3_SLUG}.${fmt}`
      );
    } catch (err) {
      return rejectWithValue(await extractBlobError(err, "Failed to export Balance Sheet Schedule III"));
    }
  }
);

/* ----- 6. Cash Flow Forecasting ----- */
const CASH_FLOW_FORECAST_SLUG = "cash-flow-forecasting";

export const fetchCashFlowForecastFormOptions = createAsyncThunk(
  "reports/fetchCashFlowForecastFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${NEW_REPORTS_BASE}/${CASH_FLOW_FORECAST_SLUG}/form-options`);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load Cash Flow Forecasting options"));
    }
  }
);

export const fetchCashFlowForecasting = createAsyncThunk(
  "reports/fetchCashFlowForecasting",
  async (params = {}, { rejectWithValue }) => {
    try {
      return await fetchReportJson(`${NEW_REPORTS_BASE}/${CASH_FLOW_FORECAST_SLUG}`, params);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch Cash Flow Forecast"));
    }
  }
);

export const exportCashFlowForecasting = createAsyncThunk(
  "reports/exportCashFlowForecasting",
  async ({ params = {}, format = "pdf" } = {}, { rejectWithValue }) => {
    try {
      const fmt = format === "excel" ? "xlsx" : format;
      return await fetchReportBlob(
        `${NEW_REPORTS_BASE}/${CASH_FLOW_FORECAST_SLUG}/export`,
        { ...params, format: fmt },
        `${CASH_FLOW_FORECAST_SLUG}.${fmt}`
      );
    } catch (err) {
      return rejectWithValue(await extractBlobError(err, "Failed to export Cash Flow Forecast"));
    }
  }
);

/* =====================================================================
   SLICE
   ===================================================================== */

const initialState = {
  // Existing
  pnlData: null,
  pnlOptions: null,
  accountantOptions: null,
  accountTypeSummaryData: null,
  generalLedgerData: null,
  detailedLedgerData: null,
  trialBalanceData: null,

  // New reports — data
  pnlSchedule3Data: null,
  cashFlowStatementData: null,
  balanceSheetData: null,
  horizontalBalanceSheetData: null,
  balanceSheetSchedule3Data: null,
  cashFlowForecastingData: null,

  // New reports — options
  pnlSchedule3Options: null,
  cashFlowOptions: null,
  balanceSheetOptions: null,
  horizontalBalanceSheetOptions: null,
  balanceSheetSchedule3Options: null,
  cashFlowForecastOptions: null,

  // UI
  loading: false,
  exporting: false,
  optionsLoading: false,
  error: null,
};

const reportsSlice = createSlice({
  name: "reports",
  initialState,
  reducers: {
    clearPnlError: (s) => {
      s.error = null;
    },
    clearPnlData: (s) => {
      s.pnlData = null;
    },
    clearAllReportData: (s) => {
      s.pnlData = null;
      s.accountTypeSummaryData = null;
      s.generalLedgerData = null;
      s.detailedLedgerData = null;
      s.trialBalanceData = null;
      s.pnlSchedule3Data = null;
      s.cashFlowStatementData = null;
      s.balanceSheetData = null;
      s.horizontalBalanceSheetData = null;
      s.balanceSheetSchedule3Data = null;
      s.cashFlowForecastingData = null;
      s.error = null;
    },
  },
  extraReducers: (builder) => {
    /* ---- Form options ---- */
    const addOptionsCases = (thunk, optionsKey) => {
      builder
        .addCase(thunk.pending, (s) => {
          s.optionsLoading = true;
        })
        .addCase(thunk.fulfilled, (s, a) => {
          s.optionsLoading = false;
          s[optionsKey] = a.payload;
        })
        .addCase(thunk.rejected, (s, a) => {
          s.optionsLoading = false;
          s.error = a.payload;
        });
    };

    addOptionsCases(fetchPnlFormOptions, "pnlOptions");
    addOptionsCases(fetchAccountantFormOptions, "accountantOptions");
    addOptionsCases(fetchPnlSchedule3FormOptions, "pnlSchedule3Options");
    addOptionsCases(fetchCashFlowFormOptions, "cashFlowOptions");
    addOptionsCases(fetchBalanceSheetFormOptions, "balanceSheetOptions");
    addOptionsCases(fetchHorizontalBalanceSheetFormOptions, "horizontalBalanceSheetOptions");
    addOptionsCases(fetchBalanceSheetSchedule3FormOptions, "balanceSheetSchedule3Options");
    addOptionsCases(fetchCashFlowForecastFormOptions, "cashFlowForecastOptions");

    /* ---- Fetch data ---- */
    const addFetchCases = (thunk, dataKey) => {
      builder
        .addCase(thunk.pending, (s) => {
          s.loading = true;
          s.error = null;
        })
        .addCase(thunk.fulfilled, (s, a) => {
          s.loading = false;
          s[dataKey] = a.payload;
        })
        .addCase(thunk.rejected, (s, a) => {
          s.loading = false;
          s.error = a.payload;
        });
    };

    addFetchCases(fetchProfitAndLoss, "pnlData");
    addFetchCases(fetchAccountTypeSummary, "accountTypeSummaryData");
    addFetchCases(fetchGeneralLedger, "generalLedgerData");
    addFetchCases(fetchDetailedGeneralLedger, "detailedLedgerData");
    addFetchCases(fetchTrialBalance, "trialBalanceData");
    addFetchCases(fetchPnlSchedule3, "pnlSchedule3Data");
    addFetchCases(fetchCashFlowStatement, "cashFlowStatementData");
    addFetchCases(fetchBalanceSheet, "balanceSheetData");
    addFetchCases(fetchHorizontalBalanceSheet, "horizontalBalanceSheetData");
    addFetchCases(fetchBalanceSheetSchedule3, "balanceSheetSchedule3Data");
    addFetchCases(fetchCashFlowForecasting, "cashFlowForecastingData");

    /* ---- Exports ---- */
    const addExportCases = (thunk) => {
      builder
        .addCase(thunk.pending, (s) => {
          s.exporting = true;
          s.error = null;
        })
        .addCase(thunk.fulfilled, (s) => {
          s.exporting = false;
        })
        .addCase(thunk.rejected, (s, a) => {
          s.exporting = false;
          s.error = a.payload;
        });
    };

    addExportCases(exportPnlPdf);
    addExportCases(exportPnlExcel);
    addExportCases(exportPnlGeneric);
    addExportCases(exportAccountantReport);
    addExportCases(exportPnlSchedule3);
    addExportCases(exportCashFlowStatement);
    addExportCases(exportBalanceSheet);
    addExportCases(exportHorizontalBalanceSheet);
    addExportCases(exportBalanceSheetSchedule3);
    addExportCases(exportCashFlowForecasting);
  },
});

export const { clearPnlError, clearPnlData, clearAllReportData } =
  reportsSlice.actions;
export default reportsSlice.reducer;