// src/store/slices/accounts/paymentsReceivedSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

/* ---------- helpers ---------- */

const BASE = "/accounts/payments-received";

const toDate = (v) => (v ? String(v).slice(0, 10) : "");

// camelCase formData → snake_case body
const buildPaymentPayload = (d) => ({
  customer_id: d.customerId ?? null,
  payment_number: d.paymentNumber ?? null,
  payment_date: d.paymentDate ?? null,
  amount_received: Number(d.amountReceived) || 0,
  currency: d.currency || "INR",
  bank_charges: Number(d.bankCharges) || 0,
  payment_mode: d.paymentMode || "Cash",
  deposit_to: d.depositTo || null,
  reference_number: d.reference || null,
  is_tds_deducted: Boolean(d.tdsDeducted),
  tds_amount: Number(d.tdsAmount) || 0,
  // ── NEW ──
  post_dated_date: d.postDatedDate ?? null,
  bank_details: d.bankDetails ?? {},
  // ── end new ──
  invoices: (d.invoices || []).map((inv) => ({
    invoice_number: inv.invoiceNumber ?? inv.invoice_number ?? null,
    invoice_date: inv.invoiceDate ?? inv.invoice_date ?? null,
    invoice_amount: Number(inv.invoiceAmount ?? inv.invoice_amount) || 0,
    amount_due: Number(inv.amountDue ?? inv.amount_due) || 0,
    applied_amount: Number(inv.appliedAmount ?? inv.applied_amount) || 0,
  })),
  internal_notes: d.notes ?? d.internal_notes ?? null,
  attachments: d.attachments ?? [],
  status: (d.status || "draft").toLowerCase(),
});

// snake_case → camelCase (what the UI expects)
// snake_case → camelCase (what the UI expects)
const fromBackendPayment = (p) => {
  if (!p) return p;
  return {
    id: p.id,
    paymentNumber: p.payment_number ?? p.paymentNumber ?? "",
    customerId: p.customer_id ?? p.customer?.id ?? null,
    customerName:
      p.customer?.display_name ??
      p.customer?.company_name ??
      p.customer_name ??
      p.customerName ??
      "",
    customerEmail: p.customer?.email ?? p.customer_email ?? "",
    paymentDate: toDate(p.payment_date ?? p.paymentDate),
    amountReceived: Number(p.amount_received ?? p.amountReceived ?? 0),
    currency: p.currency ?? "INR",
    bankCharges: Number(p.bank_charges ?? p.bankCharges ?? 0),
    paymentMode: p.payment_mode ?? p.paymentMode ?? "Cash",
    depositTo: p.deposit_to ?? p.depositTo ?? "",
    reference: p.reference_number ?? p.reference ?? "",
    tdsDeducted: Boolean(p.is_tds_deducted ?? p.tdsDeducted),
    tdsAmount: Number(p.tds_amount ?? p.tdsAmount ?? 0),
    notes: p.internal_notes ?? p.notes ?? "",
    attachments: p.attachments ?? [],
    status: p.status
      ? p.status.charAt(0).toUpperCase() + p.status.slice(1)
      : "Draft",

    // ── NEW: fields the form needs on edit ──
    postDatedDate: toDate(p.post_dated_date ?? p.postDatedDate),
    bankDetails: p.bank_details ?? p.bankDetails ?? {},

    invoices: (p.invoices || []).map((inv, idx) => ({
      id: inv.id ?? `inv-${idx}`,
      invoiceNumber: inv.invoice_number ?? inv.invoiceNumber ?? "",
      invoiceDate: toDate(inv.invoice_date ?? inv.invoiceDate),
      invoiceAmount: Number(inv.invoice_amount ?? inv.invoiceAmount ?? 0),
      amountDue: Number(inv.amount_due ?? inv.amountDue ?? 0),
      appliedAmount: Number(inv.applied_amount ?? inv.appliedAmount ?? 0),
    })),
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

/* ---------- thunks ---------- */

export const fetchPayments = createAsyncThunk(
  "paymentsReceived/fetchPayments",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, { params });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator)
        ? paginator
        : paginator?.data ?? [];
      return {
        list: list.map(fromBackendPayment),
        meta: {
          current_page: paginator?.current_page ?? 1,
          per_page: paginator?.per_page ?? list.length,
          total: paginator?.total ?? list.length,
          last_page: paginator?.last_page ?? 1,
        },
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch payments"));
    }
  }
);

export const fetchPaymentById = createAsyncThunk(
  "paymentsReceived/fetchPaymentById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendPayment(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch payment"));
    }
  }
);

export const createPayment = createAsyncThunk(
  "paymentsReceived/createPayment",
  async (paymentData, { rejectWithValue }) => {
    try {
      const payload = buildPaymentPayload(paymentData);
      const { data } = await apiClient.post(BASE, payload);
      return fromBackendPayment(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to create payment"));
    }
  }
);

export const updatePayment = createAsyncThunk(
  "paymentsReceived/updatePayment",
  async ({ id, ...paymentData }, { rejectWithValue }) => {
    try {
      const payload = buildPaymentPayload(paymentData);
      const { data } = await apiClient.put(`${BASE}/${id}`, payload);
      return fromBackendPayment(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update payment"));
    }
  }
);

export const deletePayment = createAsyncThunk(
  "paymentsReceived/deletePayment",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete payment"));
    }
  }
);

export const updatePaymentStatus = createAsyncThunk(
  "paymentsReceived/updatePaymentStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.put(`${BASE}/${id}`, {
        status: String(status).toLowerCase(),
      });
      return fromBackendPayment(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update status"));
    }
  }
);

// src/store/slices/accounts/paymentsReceivedSlice.js
export const fetchPaymentFormOptions = createAsyncThunk(
  "paymentsReceived/fetchPaymentFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const p = data.data ?? data;

      /* ---- normalize deposit accounts ---- */
      // API returns a flat `deposit_accounts: string[]`.
      // The UI expects `deposit_to_options` as [{ value, label }].
      // We keep it flat and expose it as an array the form can consume directly.
      const depositAccountsRaw =
        p.deposit_accounts ??              // actual API key
        p.deposit_to_options ??            // fallback (if backend changes)
        [];
      const deposit_to_options = Array.isArray(depositAccountsRaw)
        ? depositAccountsRaw.map((o) =>
            typeof o === "string"
              ? { value: o, label: o }
              : { value: o.value ?? o.id ?? o, label: o.label ?? o.name ?? String(o) }
          )
        : Object.entries(depositAccountsRaw).map(([value, label]) => ({
            value,
            label: String(label),
          }));

      return {
        next_payment_number: p.next_payment_number ?? "",
        payment_modes: Array.isArray(p.payment_modes)
          ? p.payment_modes
          : ["Cash", "Bank", "Cheque", "Credit"],
        deposit_to_options,                // flat [{ value, label }]
        currencies: Array.isArray(p.currencies) ? p.currencies : ["INR"],
        default_notes: p.default_notes ?? "",
        default_currency: p.default_currency ?? "INR",
        customers: (p.customers || []).map((c) =>
          typeof c === "string"
            ? { value: c, label: c, email: "", baseCurrency: "INR" }
            : {
                value: c.id ?? c.value,
                label: c.display_name ?? c.name ?? c.label,
                email: c.email ?? "",
                baseCurrency: c.base_currency ?? c.baseCurrency ?? "INR",
              }
        ),
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch form options"));
    }
  }
);

export const fetchPaymentCustomers = createAsyncThunk(
  "paymentsReceived/fetchPaymentCustomers",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/customers`);
      const list = data?.data ?? data ?? [];
      const arr = Array.isArray(list) ? list : list.data ?? [];
      return arr.map((c) =>
        typeof c === "string"
          ? { value: c, label: c }
          : {
              value: c.id ?? c.value,
              label: c.display_name ?? c.name ?? c.label,
              email: c.email ?? "",
              baseCurrency: c.base_currency ?? c.baseCurrency ?? "INR",
            }
      );
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch customers"));
    }
  }
);

export const exportPayments = createAsyncThunk(
  "paymentsReceived/exportPayments",
  async (params, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/export/excel`, {
        params,
        responseType: "blob",
      });
      return data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to export payments"));
    }
  }
);

export const exportPaymentsPdf = createAsyncThunk(
  "paymentsReceived/exportPaymentsPdf",
  async (params, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/export/pdf`, {
        params,
        responseType: "blob",
      });
      return data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to export payments PDF"));
    }
  }
);

export const importPayments = createAsyncThunk(
  "paymentsReceived/importPayments",
  async (formData, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(
        "/accounts/payments-received/import",
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      return data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to import payments"));
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  payments: [],
  selectedPayment: null,
  pagination: { currentPage: 1, perPage: 25, total: 0, lastPage: 1 },
  formOptions: {
    next_payment_number: "",
    payment_modes: ["Cash", "Bank", "Cheque", "Credit"],
    deposit_to_options: [],    
    currencies: ["INR"],
    default_notes: "",
    default_currency: "INR",
    customers: [],
    loaded: false,
  },
  customers: [],
  loading: false,
  submitting: false,
  optionsLoading: false,
  error: null,
};

const paymentsReceivedSlice = createSlice({
  name: "paymentsReceived",
  initialState,
  reducers: {
    clearError: (s) => {
      s.error = null;
    },
    clearSelectedPayment: (s) => {
      s.selectedPayment = null;
    },
  },
  extraReducers: (builder) => {
    /* fetch list */
    builder
      .addCase(fetchPayments.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchPayments.fulfilled, (s, a) => {
        s.loading = false;
        s.payments = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
      })
      .addCase(fetchPayments.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* fetch one */
    builder
      .addCase(fetchPaymentById.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchPaymentById.fulfilled, (s, a) => {
        s.loading = false;
        s.selectedPayment = a.payload || null;
      })
      .addCase(fetchPaymentById.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(createPayment.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(createPayment.fulfilled, (s, a) => {
        s.submitting = false;
        s.payments.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(createPayment.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updatePayment.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(updatePayment.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.payments.findIndex((p) => p.id === a.payload.id);
        if (idx !== -1) s.payments[idx] = a.payload;
        if (s.selectedPayment?.id === a.payload.id)
          s.selectedPayment = a.payload;
      })
      .addCase(updatePayment.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deletePayment.pending, (s) => {
        s.submitting = true;
      })
      .addCase(deletePayment.fulfilled, (s, a) => {
        s.submitting = false;
        s.payments = s.payments.filter((p) => p.id !== a.payload);
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (s.selectedPayment?.id === a.payload) s.selectedPayment = null;
      })
      .addCase(deletePayment.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* status update */
    builder
      .addCase(updatePaymentStatus.pending, (s) => {
        s.submitting = true;
      })
      .addCase(updatePaymentStatus.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.payments.findIndex((p) => p.id === a.payload.id);
        if (idx !== -1) s.payments[idx] = a.payload;
        if (s.selectedPayment?.id === a.payload.id)
          s.selectedPayment = a.payload;
      })
      .addCase(updatePaymentStatus.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* form options */
    builder
      .addCase(fetchPaymentFormOptions.pending, (s) => {
        s.optionsLoading = true;
      })
      .addCase(fetchPaymentFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.formOptions = { ...a.payload, loaded: true };
      })
      .addCase(fetchPaymentFormOptions.rejected, (s) => {
        s.optionsLoading = false;
      });

    /* customers */
    builder
      .addCase(fetchPaymentCustomers.fulfilled, (s, a) => {
        s.customers = a.payload;
      })
      .addCase(fetchPaymentCustomers.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* import – mark submitting so UI disables buttons */
    builder
      .addCase(importPayments.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(importPayments.fulfilled, (s) => {
        s.submitting = false;
      })
      .addCase(importPayments.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });
  },
});

export const { clearError, clearSelectedPayment } =
  paymentsReceivedSlice.actions;
export default paymentsReceivedSlice.reducer;