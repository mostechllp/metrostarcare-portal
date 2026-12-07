// src/store/slices/accounts/expensesSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

/* ---------- helpers ---------- */

const BASE = "/accounts/purchases/expenses";

const toDate = (v) => (v ? String(v).slice(0, 10) : "");
const toNumber = (v) => Number(v) || 0;
const toBool = (v) => Boolean(v);

/* ---- camelCase formData → snake_case payload ---- */

const buildExpensePayload = (d) => ({
  expense_type: d.expenseType ?? "standard",
  date: d.date ?? null,
  expense_account: d.expenseAccount ?? null,
  paid_through: d.paidThrough ?? null,
  amount: toNumber(d.amount),
  currency: d.currency || "INR",
  vendor: d.vendor ?? null,
  vendor_id: d.vendorId ?? null,
  invoice_number: d.invoiceNumber ?? null,
  notes: d.notes ?? null,
  customer_name: d.customerName ?? null,
  customer_id: d.customerId ?? null,
  is_billable: toBool(d.isBillable || d.customerName),
  status: (d.status || "Paid"),
  employee: d.employee ?? null,
  calculate_mileage_using: d.calculateMileageUsing ?? null,
  distance: toNumber(d.distance),
  rate_per_km: toNumber(d.ratePerKm),
  items: (d.items || []).map((it) => ({
    name: it.name ?? null,
    description: it.description ?? null,
    amount: toNumber(it.amount),
    account: it.account ?? null,
  })),
  attachment_document_id: d.attachment_document_id ?? null,
});

/* ---- snake_case → camelCase (UI shape) ---- */

const fromBackendExpense = (e) => {
  if (!e) return e;
  const statusRaw = e.status ? String(e.status).toLowerCase() : "paid";
  const status = statusRaw.charAt(0).toUpperCase() + statusRaw.slice(1);
  return {
    id: e.id,
    expenseType: e.expense_type ?? e.expenseType ?? "standard",
    date: toDate(e.date ?? e.expense_date),
    expenseAccount:
      e.expense_account ?? e.expenseAccount ?? e.account_name ?? "",
    amount: toNumber(e.amount),
    paidThrough:
      e.paid_through ?? e.paidThrough ?? e.paid_through_account ?? "",
    currency: e.currency ?? "INR",
    vendor: e.vendor_name ?? e.vendor?.name ?? e.vendor ?? "",
    vendorId: e.vendor_id ?? e.vendor?.id ?? null,
    invoiceNumber: e.invoice_number ?? e.invoiceNumber ?? "",
    notes: e.notes ?? "",
    customerName:
      e.customer_name ?? e.customerName ?? e.customer?.name ?? "",
    customerId: e.customer_id ?? e.customer?.id ?? null,
    isBillable: toBool(e.is_billable ?? e.isBillable),
    status,
    employee: e.employee ?? e.employee_name ?? "",
    calculateMileageUsing:
      e.calculate_mileage_using ?? e.calculateMileageUsing ?? null,
    distance: toNumber(e.distance),
    ratePerKm: toNumber(e.rate_per_km ?? e.ratePerKm),
    items: (e.items || []).map((it, idx) => ({
      id: it.id ?? `item-${idx}`,
      name: it.name ?? "",
      description: it.description ?? "",
      amount: toNumber(it.amount),
      account: it.account ?? it.account_name ?? "",
    })),
    attachments: e.attachments ?? [],
    createdAt: e.created_at ?? null,
    updatedAt: e.updated_at ?? null,
  };
};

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

const buildFormData = (payload, files = []) => {
  const fd = new FormData();
  Object.entries(payload).forEach(([key, val]) => {
    if (val === null || val === undefined) return;
    if (key === "items") {
      val.forEach((item, i) => {
        Object.entries(item).forEach(([ik, iv]) => {
          if (iv === null || iv === undefined) return;
          fd.append(`items[${i}][${ik}]`, iv);
        });
      });
    } else if (typeof val === "boolean") {
      fd.append(key, val ? "1" : "0");
    } else {
      fd.append(key, val);
    }
  });
  files.forEach((file) => fd.append("attachments[]", file));
  return fd;
};

/* ---------- thunks ---------- */

export const fetchExpenses = createAsyncThunk(
  "expenses/fetchExpenses",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, { params });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator)
        ? paginator
        : paginator?.data ?? [];
      return {
        list: list.map(fromBackendExpense),
        meta: {
          current_page: paginator?.current_page ?? 1,
          per_page: paginator?.per_page ?? list.length,
          total: paginator?.total ?? list.length,
          last_page: paginator?.last_page ?? 1,
        },
        summary: data?.summary ?? null,
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch expenses"));
    }
  }
);

export const fetchExpenseFormOptions = createAsyncThunk(
  "expenses/fetchExpenseFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const p = data.data ?? data;

      return {
        expenseAccounts: (p.expense_accounts || []).map((a) =>
          typeof a === "string"
            ? { value: a, label: a }
            : { value: a.id ?? a.value, label: a.name ?? a.label ?? "" }
        ),
        paidThroughAccounts: (p.paid_through_accounts || []).map((a) =>
          typeof a === "string"
            ? { value: a, label: a }
            : { value: a.id ?? a.value, label: a.name ?? a.label ?? "" }
        ),
        vendors: (p.vendors || []).map((v) =>
          typeof v === "string"
            ? { value: v, label: v }
            : {
                value: v.id ?? v.value,
                label: v.name ?? v.display_name ?? v.vendor_name ?? v.label,
              }
        ),
        customers: (p.customers || []).map((c) =>
          typeof c === "string"
            ? { value: c, label: c }
            : {
                value: c.id ?? c.value,
                label: c.name ?? c.display_name ?? c.label,
              }
        ),
        employees: (p.employees || []).map((e) =>
          typeof e === "string"
            ? { value: e, label: e }
            : {
                value: e.id ?? e.value,
                label: e.name ?? e.display_name ?? e.label,
              }
        ),
        currencies: Array.isArray(p.currencies) ? p.currencies : ["INR"],
        statuses: Array.isArray(p.statuses) && p.statuses.length
          ? p.statuses
          : ["Draft", "Paid"],
        expenseTypes: Array.isArray(p.expense_types) && p.expense_types.length
          ? p.expense_types
          : ["standard", "mileage"],
        mileageMethods: Array.isArray(p.mileage_methods) && p.mileage_methods.length
          ? p.mileage_methods
          : ["distance", "odometer"],
        defaultCurrency: p.default_currency ?? "INR",
        defaultRatePerKm: toNumber(p.default_rate_per_km ?? 3),
        loaded: true,
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to load expense form options")
      );
    }
  }
);

export const fetchExpenseById = createAsyncThunk(
  "expenses/fetchExpenseById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendExpense(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch expense"));
    }
  }
);

export const addExpense = createAsyncThunk(
  "expenses/addExpense",
  async ({ attachments, ...formData }, { rejectWithValue }) => {
    try {
      const payload = buildExpensePayload(formData);
      let body;
      const config = {};
      if (attachments?.length) {
        body = buildFormData(payload, attachments);
        config.headers = { "Content-Type": "multipart/form-data" };
      } else {
        body = payload;
      }
      const { data } = await apiClient.post(BASE, body, config);
      return fromBackendExpense(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to record expense"));
    }
  }
);

export const addBulkExpenses = createAsyncThunk(
  "expenses/addBulkExpenses",
  async (rows, { rejectWithValue }) => {
    try {
      const payload = {
        expenses: (rows || []).map((r) => buildExpensePayload(r)),
      };
      const { data } = await apiClient.post(`${BASE}/bulk`, payload);
      const raw = data?.data ?? data ?? {};
      const list = Array.isArray(raw) ? raw : raw.expenses ?? raw.list ?? [];
      return {
        list: list.map(fromBackendExpense),
        message: data?.message || "Expenses added",
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to bulk-add expenses")
      );
    }
  }
);

export const updateExpense = createAsyncThunk(
  "expenses/updateExpense",
  async ({ id, attachments, ...formData }, { rejectWithValue }) => {
    try {
      const payload = buildExpensePayload(formData);
      let body;
      const config = {};
      if (attachments?.length) {
        body = buildFormData(payload, attachments);
        body.append("_method", "PUT");
        config.headers = { "Content-Type": "multipart/form-data" };
      } else {
        body = payload;
      }
      const { data } = await apiClient.post(`${BASE}/${id}`, body, config);
      return fromBackendExpense(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update expense"));
    }
  }
);

export const deleteExpense = createAsyncThunk(
  "expenses/deleteExpense",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete expense"));
    }
  }
);

export const uploadExpenseReceipts = createAsyncThunk(
  "expenses/uploadExpenseReceipts",
  async ({ id, files }, { rejectWithValue }) => {
    try {
      const fd = new FormData();
      (files || []).forEach((f) => fd.append("attachments[]", f));
      const { data } = await apiClient.post(
        `${BASE}/${id}/attachments`,
        fd,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      const raw = data?.data ?? data ?? {};
      return {
        id,
        attachments: raw.attachments ?? raw ?? [],
        message: data?.message || "Receipts uploaded",
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to upload receipts")
      );
    }
  }
);

export const deleteExpenseReceipt = createAsyncThunk(
  "expenses/deleteExpenseReceipt",
  async ({ expenseId, attachmentId }, { rejectWithValue }) => {
    try {
      await apiClient.delete(
        `${BASE}/${expenseId}/attachments/${attachmentId}`
      );
      return { expenseId, attachmentId };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to delete receipt")
      );
    }
  }
);

export const downloadExpensePdf = createAsyncThunk(
  "expenses/downloadExpensePdf",
  async ({ id, preview = false }, { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`${BASE}/${id}/pdf`, {
        params: preview ? { preview: 1 } : {},
        responseType: "blob",
      });
      return {
        blob: res.data,
        preview,
        filename: extractFilename(res.headers, `expense-${id}.pdf`),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to download expense PDF")
      );
    }
  }
);

export const exportExpenses = createAsyncThunk(
  "expenses/exportExpenses",
  async ({ format = "csv", ...params }, { rejectWithValue }) => {
    try {
      const endpoint =
        format === "pdf"
          ? `${BASE}/export/pdf`
          : format === "xlsx" || format === "excel"
            ? `${BASE}/export/excel`
            : `${BASE}/export`;

      const query = {
        ...params,
        ...(format === "pdf"
          ? {}
          : { format: format === "excel" ? "xlsx" : format }),
      };

      const res = await apiClient.get(endpoint, {
        params: query,
        responseType: "blob",
      });
      const dateStr = new Date().toISOString().split("T")[0];
      return {
        blob: res.data,
        filename: extractFilename(
          res.headers,
          `expenses_${dateStr}.${format === "pdf" ? "pdf" : format}`
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export expenses")
      );
    }
  }
);

export const downloadImportTemplate = createAsyncThunk(
  "expenses/downloadImportTemplate",
  async (format = "csv", { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`${BASE}/import/template`, {
        params: { format },
        responseType: "blob",
      });
      return {
        blob: res.data,
        filename: extractFilename(
          res.headers,
          `expenses-import-template.${format}`
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to download import template")
      );
    }
  }
);

export const importExpenses = createAsyncThunk(
  "expenses/importExpenses",
  async (file, { rejectWithValue }) => {
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await apiClient.post(`${BASE}/import`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.data ?? data ?? {};
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to import expenses"));
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  expenses: [],
  selectedExpense: null,
  pagination: { currentPage: 1, perPage: 25, total: 0, lastPage: 1 },
  summary: null,
  formOptions: {
    expenseAccounts: [],
    paidThroughAccounts: [],
    vendors: [],
    customers: [],
    employees: [],
    currencies: ["INR"],
    statuses: ["Draft", "Paid"],
    expenseTypes: ["standard", "mileage"],
    mileageMethods: ["distance", "odometer"],
    defaultCurrency: "INR",
    defaultRatePerKm: 3,
    loaded: false,
  },
  loading: false,
  detailLoading: false,
  optionsLoading: false,
  submitting: false,
  exporting: false,
  importing: false,
  uploading: false,
  error: null,
};

const expensesSlice = createSlice({
  name: "expenses",
  initialState,
  reducers: {
    clearError: (s) => {
      s.error = null;
    },
    clearSelectedExpense: (s) => {
      s.selectedExpense = null;
    },
  },
  extraReducers: (builder) => {
    /* list */
    builder
      .addCase(fetchExpenses.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchExpenses.fulfilled, (s, a) => {
        s.loading = false;
        s.expenses = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
        s.summary = a.payload.summary;
      })
      .addCase(fetchExpenses.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* form options */
    builder
      .addCase(fetchExpenseFormOptions.pending, (s) => {
        s.optionsLoading = true;
      })
      .addCase(fetchExpenseFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.formOptions = { ...a.payload, loaded: true };
      })
      .addCase(fetchExpenseFormOptions.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      });

    /* single */
    builder
      .addCase(fetchExpenseById.pending, (s) => {
        s.detailLoading = true;
        s.error = null;
      })
      .addCase(fetchExpenseById.fulfilled, (s, a) => {
        s.detailLoading = false;
        s.selectedExpense = a.payload || null;
        const idx = s.expenses.findIndex((e) => e.id === a.payload?.id);
        if (idx !== -1) s.expenses[idx] = a.payload;
      })
      .addCase(fetchExpenseById.rejected, (s, a) => {
        s.detailLoading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(addExpense.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(addExpense.fulfilled, (s, a) => {
        s.submitting = false;
        s.expenses.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(addExpense.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* bulk create */
    builder
      .addCase(addBulkExpenses.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(addBulkExpenses.fulfilled, (s, a) => {
        s.submitting = false;
        if (a.payload.list?.length) {
          s.expenses = [...a.payload.list, ...s.expenses];
          s.pagination.total += a.payload.list.length;
        }
      })
      .addCase(addBulkExpenses.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updateExpense.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(updateExpense.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.expenses.findIndex((e) => e.id === a.payload.id);
        if (idx !== -1) s.expenses[idx] = a.payload;
        if (s.selectedExpense?.id === a.payload.id) {
          s.selectedExpense = a.payload;
        }
      })
      .addCase(updateExpense.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deleteExpense.pending, (s) => {
        s.submitting = true;
      })
      .addCase(deleteExpense.fulfilled, (s, a) => {
        s.submitting = false;
        s.expenses = s.expenses.filter((e) => e.id !== a.payload);
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (s.selectedExpense?.id === a.payload) s.selectedExpense = null;
      })
      .addCase(deleteExpense.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* attachments */
    builder
      .addCase(uploadExpenseReceipts.pending, (s) => {
        s.uploading = true;
      })
      .addCase(uploadExpenseReceipts.fulfilled, (s, a) => {
        s.uploading = false;
        const { id, attachments } = a.payload;
        if (s.selectedExpense?.id === id) {
          s.selectedExpense = { ...s.selectedExpense, attachments };
        }
        const idx = s.expenses.findIndex((e) => e.id === id);
        if (idx !== -1) {
          s.expenses[idx] = { ...s.expenses[idx], attachments };
        }
      })
      .addCase(uploadExpenseReceipts.rejected, (s, a) => {
        s.uploading = false;
        s.error = a.payload;
      });

    builder
      .addCase(deleteExpenseReceipt.fulfilled, (s, a) => {
        const { expenseId, attachmentId } = a.payload;
        if (s.selectedExpense?.id === expenseId) {
          s.selectedExpense = {
            ...s.selectedExpense,
            attachments: (s.selectedExpense.attachments || []).filter(
              (x) => x.id !== attachmentId
            ),
          };
        }
        const idx = s.expenses.findIndex((e) => e.id === expenseId);
        if (idx !== -1) {
          s.expenses[idx] = {
            ...s.expenses[idx],
            attachments: (s.expenses[idx].attachments || []).filter(
              (x) => x.id !== attachmentId
            ),
          };
        }
      })
      .addCase(deleteExpenseReceipt.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* PDF */
    builder
      .addCase(downloadExpensePdf.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* export */
    builder
      .addCase(exportExpenses.pending, (s) => {
        s.exporting = true;
      })
      .addCase(exportExpenses.fulfilled, (s) => {
        s.exporting = false;
      })
      .addCase(exportExpenses.rejected, (s, a) => {
        s.exporting = false;
        s.error = a.payload;
      });

    /* import */
    builder
      .addCase(importExpenses.pending, (s) => {
        s.importing = true;
        s.error = null;
      })
      .addCase(importExpenses.fulfilled, (s) => {
        s.importing = false;
      })
      .addCase(importExpenses.rejected, (s, a) => {
        s.importing = false;
        s.error = a.payload;
      });

    builder
      .addCase(downloadImportTemplate.rejected, (s, a) => {
        s.error = a.payload;
      });
  },
});

export const { clearError, clearSelectedExpense } = expensesSlice.actions;
export default expensesSlice.reducer;