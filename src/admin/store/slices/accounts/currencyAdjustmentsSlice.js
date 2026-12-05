import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

const BASE = "/accounts/currency-adjustments";

const apiError = (err, fallback) => {
  const data = err?.response?.data;
  if (data?.errors && typeof data.errors === "object") {
    const first = Object.values(data.errors).flat()[0];
    if (first) return String(first);
  }
  return data?.message || err?.message || fallback;
};

const fromBackendAdjustment = (a = {}) => {
  const code = a.currency_code ?? a.currencyCode ?? "";
  const name = a.currency_name ?? a.currencyName ?? "";
  const displayCurrency =
    a.currency_display ??
    a.currency ??
    (code && name ? `${code} - ${name}` : name || code || "—");

  return {
    id: a.id,
    date: a.adjustment_date ? String(a.adjustment_date).slice(0, 10) : a.date ? String(a.date).slice(0, 10) : "",
    currencyCode: code,
    currencyName: name,
    currency: displayCurrency,
    exchangeRate: a.exchange_rate ?? a.exchangeRate ?? "",
    gainLoss: Number(a.gain_loss ?? a.unrealized_gain_loss ?? a.gainLoss ?? 0),
    notes: a.notes ?? "",
    createdAt: a.created_at ?? a.createdAt ?? null,
  };
};

const toBackendPayload = (d = {}) => {
  const code = (d.currencyCode ?? d.currency_code ?? "").trim().toUpperCase();
  return {
    currency_name: (d.currencyName ?? d.currency_name ?? "").trim(),
    ...(code ? { currency_code: code } : {}),
    adjustment_date: d.date ?? d.adjustment_date ?? "",
    exchange_rate: Number(d.exchangeRate ?? d.exchange_rate),
    notes: (d.notes ?? "").trim(),
  };
};

export const fetchCurrencyAdjustments = createAsyncThunk(
  "currencyAdjustments/fetchAll",
  async ({ period = "all", page = 1, per_page = 15 } = {}, { rejectWithValue }) => {
    try {
      const params = {
        ...(period && period !== "all" ? { period } : {}),
        page,
        per_page,
      };
      const { data } = await apiClient.get(BASE, { params });
      console.log("[CurrencyAdjustments API] GET /accounts/currency-adjustments:", {
        params,
        response: data,
      });

      const listNode = Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.data?.data)
          ? data.data.data
          : Array.isArray(data)
            ? data
            : [];

      const meta = data?.meta ?? data?.data ?? {};
      const currentPage = Number(meta.current_page ?? data?.current_page ?? page) || 1;
      const lastPage = Number(meta.last_page ?? data?.last_page ?? 1) || 1;
      const perPage = Number(meta.per_page ?? data?.per_page ?? per_page) || per_page;
      const total = Number(meta.total ?? data?.total ?? listNode.length) || 0;

      return {
        items: listNode.map(fromBackendAdjustment),
        pagination: { currentPage, lastPage, perPage, total },
        summary: data?.summary ?? data?.data?.summary ?? null,
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load currency adjustments"));
    }
  }
);

export const fetchCurrencyAdjustmentFormOptions = createAsyncThunk(
  "currencyAdjustments/fetchFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      console.log(
        "[CurrencyAdjustments API] GET /accounts/currency-adjustments/form-options:",
        data
      );

      const payload = data?.data ?? data ?? {};
      const baseCurrency =
        payload.base_currency ?? payload.baseCurrency ?? "INR";

      const rawList = Array.isArray(payload.foreign_currencies)
        ? payload.foreign_currencies
        : Array.isArray(payload.currencies)
          ? payload.currencies
          : [];

      const currencies = rawList
        .map((c) => {
          if (typeof c === "string") {
            const parts = c.split("-");
            const code = parts[0]?.trim().toUpperCase();
            const name = parts.slice(1).join("-").trim() || code;
            return {
              value: code,
              code,
              name,
              label: code && name && code !== name ? `${code} — ${name}` : c,
              exchangeRate: "",
            };
          }
          const code = (
            c.currency_code ??
            c.code ??
            c.value ??
            ""
          )
            .toString()
            .trim()
            .toUpperCase();
          const name = (
            c.currency_name ??
            c.name ??
            c.label ??
            code
          )
            .toString()
            .trim();
          const rate =
            c.exchange_rate ?? c.latest_rate ?? c.rate ?? "";
          return {
            value: code || name,
            code,
            name,
            label: code && name && code !== name ? `${code} — ${name}` : name || code,
            exchangeRate: rate !== null && rate !== undefined && rate !== "" ? String(rate) : "",
          };
        })
        .filter((c) => c.code && c.code !== baseCurrency.toUpperCase());

      return {
        baseCurrency,
        currencies,
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to load currency adjustment form options")
      );
    }
  }
);

export const addAdjustment = createAsyncThunk(
  "currencyAdjustments/addAdjustment",
  async (formData, { rejectWithValue }) => {
    try {
      const payload = toBackendPayload(formData);
      console.log(
        "[CurrencyAdjustments API] POST /accounts/currency-adjustments request:",
        payload
      );
      const { data } = await apiClient.post(BASE, payload);
      console.log(
        "[CurrencyAdjustments API] POST /accounts/currency-adjustments response:",
        data
      );
      const created = data?.data ?? data ?? {};
      return fromBackendAdjustment(created);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to create adjustment"));
    }
  }
);

export const deleteAdjustment = createAsyncThunk(
  "currencyAdjustments/deleteAdjustment",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.delete(`${BASE}/${id}`);
      console.log(
        `[CurrencyAdjustments API] DELETE /accounts/currency-adjustments/${id}:`,
        data
      );
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete adjustment"));
    }
  }
);

const initialState = {
  adjustments: [],
  formOptions: {
    baseCurrency: "INR",
    currencies: [],
    loaded: false,
  },
  pagination: {
    currentPage: 1,
    lastPage: 1,
    perPage: 15,
    total: 0,
  },
  summary: null,
  loading: false,
  optionsLoading: false,
  submitting: false,
  deleting: false,
  error: null,
};

const currencyAdjustmentsSlice = createSlice({
  name: "currencyAdjustments",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      /* fetch list */
      .addCase(fetchCurrencyAdjustments.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCurrencyAdjustments.fulfilled, (state, action) => {
        state.loading = false;
        state.adjustments = action.payload.items;
        state.pagination = action.payload.pagination;
        state.summary = action.payload.summary;
      })
      .addCase(fetchCurrencyAdjustments.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      /* fetch form options */
      .addCase(fetchCurrencyAdjustmentFormOptions.pending, (state) => {
        state.optionsLoading = true;
      })
      .addCase(fetchCurrencyAdjustmentFormOptions.fulfilled, (state, action) => {
        state.optionsLoading = false;
        state.formOptions = {
          baseCurrency: action.payload.baseCurrency,
          currencies: action.payload.currencies,
          loaded: true,
        };
      })
      .addCase(fetchCurrencyAdjustmentFormOptions.rejected, (state, action) => {
        state.optionsLoading = false;
        state.error = action.payload;
      })

      /* create */
      .addCase(addAdjustment.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(addAdjustment.fulfilled, (state, action) => {
        state.submitting = false;
        state.adjustments.unshift(action.payload);
        state.pagination.total = (state.pagination.total || 0) + 1;
      })
      .addCase(addAdjustment.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload;
      })

      /* delete */
      .addCase(deleteAdjustment.pending, (state) => {
        state.deleting = true;
        state.error = null;
      })
      .addCase(deleteAdjustment.fulfilled, (state, action) => {
        state.deleting = false;
        state.adjustments = state.adjustments.filter(
          (a) => String(a.id) !== String(action.payload)
        );
        state.pagination.total = Math.max(0, (state.pagination.total || 1) - 1);
      })
      .addCase(deleteAdjustment.rejected, (state, action) => {
        state.deleting = false;
        state.error = action.payload;
      });
  },
});

export const { clearError } = currencyAdjustmentsSlice.actions;
export default currencyAdjustmentsSlice.reducer;
