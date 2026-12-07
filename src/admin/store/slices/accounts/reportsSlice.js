// src/store/slices/accounts/reportsSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

const PNL_BASE = "/admin/accounts/reports/profit-and-loss";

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
  const match = disposition.match(
    /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i
  );
  if (match && match[1]) return match[1].replace(/['"]/g, "").trim();
  return fallback;
};

/* ---------- thunks ---------- */

// 1. GET /form-options
export const fetchPnlFormOptions = createAsyncThunk(
  "reports/fetchPnlFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${PNL_BASE}/form-options`);
      return data.data ?? data; // Assuming the response contains periods, comparison types, etc.
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load report options"));
    }
  }
);

// 2. GET / POST (Fetch report data)
export const fetchProfitAndLoss = createAsyncThunk(
  "reports/fetchProfitAndLoss",
  async (params = {}, { rejectWithValue }) => {
    try {
      // Depending on your backend, you might use GET with params or POST with body.
      // Assuming GET with query params based on standard REST.
      const { data } = await apiClient.get(PNL_BASE, { params });
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch Profit & Loss data"));
    }
  }
);

// 3. GET /export/pdf
export const exportPnlPdf = createAsyncThunk(
  "reports/exportPnlPdf",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`${PNL_BASE}/export/pdf`, {
        params,
        responseType: "blob",
      });
      return {
        blob: res.data,
        filename: extractFilename(res.headers, `profit-and-loss.pdf`),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export PDF")
      );
    }
  }
);

// 4. GET /export/excel
export const exportPnlExcel = createAsyncThunk(
  "reports/exportPnlExcel",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`${PNL_BASE}/export/excel`, {
        params,
        responseType: "blob",
      });
      return {
        blob: res.data,
        filename: extractFilename(res.headers, `profit-and-loss.xlsx`),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export Excel")
      );
    }
  }
);

// 5. GET /export (Generic)
export const exportPnlGeneric = createAsyncThunk(
  "reports/exportPnlGeneric",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`${PNL_BASE}/export`, {
        params,
        responseType: "blob",
      });
      const format = params.format || "csv";
      return {
        blob: res.data,
        filename: extractFilename(res.headers, `profit-and-loss.${format}`),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export file")
      );
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  pnlData: null,
  pnlOptions: null,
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
  },
  extraReducers: (builder) => {
    /* form options */
    builder
      .addCase(fetchPnlFormOptions.pending, (s) => {
        s.optionsLoading = true;
      })
      .addCase(fetchPnlFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.pnlOptions = a.payload;
      })
      .addCase(fetchPnlFormOptions.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      });

    /* fetch data */
    builder
      .addCase(fetchProfitAndLoss.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchProfitAndLoss.fulfilled, (s, a) => {
        s.loading = false;
        s.pnlData = a.payload;
      })
      .addCase(fetchProfitAndLoss.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* exports */
    builder
      .addCase(exportPnlPdf.pending, (s) => {
        s.exporting = true;
        s.error = null;
      })
      .addCase(exportPnlPdf.fulfilled, (s) => {
        s.exporting = false;
      })
      .addCase(exportPnlPdf.rejected, (s, a) => {
        s.exporting = false;
        s.error = a.payload;
      });

    builder
      .addCase(exportPnlExcel.pending, (s) => {
        s.exporting = true;
        s.error = null;
      })
      .addCase(exportPnlExcel.fulfilled, (s) => {
        s.exporting = false;
      })
      .addCase(exportPnlExcel.rejected, (s, a) => {
        s.exporting = false;
        s.error = a.payload;
      });

    builder
      .addCase(exportPnlGeneric.pending, (s) => {
        s.exporting = true;
        s.error = null;
      })
      .addCase(exportPnlGeneric.fulfilled, (s) => {
        s.exporting = false;
      })
      .addCase(exportPnlGeneric.rejected, (s, a) => {
        s.exporting = false;
        s.error = a.payload;
      });
  },
});

export const { clearPnlError, clearPnlData } = reportsSlice.actions;
export default reportsSlice.reducer;