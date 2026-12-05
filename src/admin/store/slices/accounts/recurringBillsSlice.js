// src/store/slices/accounts/recurringBillsSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

/* ---------- helpers ---------- */

const BASE = "/accounts/purchases/recurring-bills";

const toDate = (v) => (v ? String(v).slice(0, 10) : "");
const toNumber = (v) => Number(v) || 0;
const toBool = (v) => Boolean(v);

/* ---- camelCase formData → snake_case payload ---- */

const buildItemPayload = (item) => ({
  name: item.name ?? item.itemName ?? null,
  description: item.description ?? null,
  account: item.account ?? null,
  quantity: toNumber(item.quantity ?? item.qty),
  rate: toNumber(item.rate),
});

const buildRecurringBillPayload = (d) => ({
  vendor_id: d.vendorId ?? null,
  vendor: d.vendor ?? null,
  profile_name: d.profileName ?? null,
  repeat_every: d.repeatEvery ?? null,
  start_date: d.startOn || d.startDate || null,
  end_date: d.neverExpires ? null : (d.endsOn || d.endDate || null),
  never_expires: toBool(d.neverExpires),
  accounts_payable: d.accountsPayable ?? null,
  payment_terms: d.paymentTerms ?? null,
  status: d.status || "Draft",
  currency: d.currency || "INR",
  notes: d.notes ?? null,
  items: (d.items || []).map(buildItemPayload),
});

/* ---- snake_case → camelCase (UI shape) ---- */

const fromBackendItem = (item, idx = 0) => {
  const qty = toNumber(item.quantity ?? item.qty);
  const rate = toNumber(item.rate);
  return {
    id: item.id ?? `item-${idx}`,
    name: item.name ?? item.item_name ?? item.itemName ?? "",
    description: item.description ?? "",
    account: item.account ?? item.account_name ?? "",
    quantity: qty,
    rate,
    amount: toNumber(item.amount) || qty * rate,
  };
};

const fromBackendRecurringBill = (b) => {
  if (!b) return b;
  const items = (b.items || []).map(fromBackendItem);
  const subTotal =
    toNumber(b.subtotal ?? b.subTotal) ||
    items.reduce((a, i) => a + i.amount, 0);

  return {
    id: b.id,
    profileName: b.profile_name ?? b.profileName ?? "",
    vendorId: b.vendor_id ?? b.vendor?.id ?? null,
    vendor: b.vendor_name ?? b.vendor?.name ?? b.vendor ?? "",
    repeatEvery: b.repeat_every ?? b.repeatEvery ?? "Week",
    startOn: toDate(b.start_date ?? b.start_on ?? b.startOn),
    endsOn: toDate(b.end_date ?? b.ends_on ?? b.endsOn),
    neverExpires: toBool(b.never_expires ?? b.neverExpires),
    accountsPayable:
      b.accounts_payable ?? b.accountsPayable ?? "Accounts Payable",
    paymentTerms: b.payment_terms ?? b.paymentTerms ?? "Due on Receipt",
    status: b.status
      ? String(b.status).charAt(0).toUpperCase() +
        String(b.status).slice(1).toLowerCase()
      : "Draft",
    currency: b.currency ?? "INR",
    items,
    subTotal,
    total: toNumber(b.total) || subTotal,
    notes: b.notes ?? "",
    nextBillDate: toDate(b.next_bill_date ?? b.nextBillDate),
    childBills: b.child_bills ?? b.childBills ?? [],
    recentActivities: b.recent_activities ?? b.recentActivities ?? [],
    createdAt: b.created_at ?? null,
    updatedAt: b.updated_at ?? null,
  };
};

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
  if (match && match[1]) {
    return match[1].replace(/['"]/g, "").trim();
  }
  return fallback;
};

/* ---------- thunks ---------- */

export const fetchRecurringBills = createAsyncThunk(
  "recurringBills/fetchRecurringBills",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, { params });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator)
        ? paginator
        : paginator?.data ?? [];
      return {
        list: list.map(fromBackendRecurringBill),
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
        apiError(err, "Failed to fetch recurring bills")
      );
    }
  }
);

export const fetchRecurringBillFormOptions = createAsyncThunk(
  "recurringBills/fetchRecurringBillFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const p = data.data ?? data;

      return {
        vendors: (p.vendors || []).map((v) =>
          typeof v === "string"
            ? { value: v, label: v }
            : {
                value: v.id ?? v.value,
                label: v.name ?? v.display_name ?? v.vendor_name ?? v.label,
              }
        ),
        items: (p.items || []).map((it) =>
          typeof it === "string"
            ? { value: it, label: it }
            : {
                value: it.id ?? it.value,
                label: it.name ?? it.label ?? "",
                rate: toNumber(it.cost_price ?? it.selling_price ?? it.rate),
                description: it.purchase_description ?? it.description ?? "",
                account: it.purchase_account ?? it.account ?? it.sales_account ?? "",
              }
        ),
        accounts: (p.accounts || []).map((a) =>
          typeof a === "string"
            ? { value: a, label: a }
            : {
                ...a,
                value: a.id ?? a.value ?? a.name ?? a.label,
                label: a.name ?? a.label ?? String(a.value ?? ""),
                rate: toNumber(a.rate ?? a.default_rate ?? a.cost_price ?? a.price ?? a.amount),
              }
        ),
        accountsPayable: (p.accounts_payable || []).map((a) =>
          typeof a === "string" ? { value: a, label: a } : a
        ),
        repeatEvery: Array.isArray(p.repeat_every) && p.repeat_every.length
          ? p.repeat_every
          : ["Day", "Week", "Month", "Year"],
        currencies: Array.isArray(p.currencies) ? p.currencies : ["INR"],
        paymentTerms: (p.payment_terms || []).map((t) =>
          typeof t === "string" ? { value: t, label: t } : t
        ),
        statuses: Array.isArray(p.statuses) && p.statuses.length
          ? p.statuses
          : ["Active", "Stopped", "Draft"],
        defaultCurrency: p.default_currency ?? "INR",
        defaultAccountsPayable: p.default_accounts_payable ?? "Accounts Payable",
        defaultPaymentTerms: p.default_payment_terms ?? "Due on Receipt",
        loaded: true,
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to load recurring bill form options")
      );
    }
  }
);

export const fetchRecurringBillById = createAsyncThunk(
  "recurringBills/fetchRecurringBillById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendRecurringBill(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to fetch recurring bill")
      );
    }
  }
);

export const addRecurringBill = createAsyncThunk(
  "recurringBills/addRecurringBill",
  async (formData, { rejectWithValue }) => {
    try {
      const payload = buildRecurringBillPayload(formData);
      const { data } = await apiClient.post(BASE, payload);
      return fromBackendRecurringBill(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to create recurring bill")
      );
    }
  }
);

export const updateRecurringBill = createAsyncThunk(
  "recurringBills/updateRecurringBill",
  async ({ id, ...formData }, { rejectWithValue }) => {
    try {
      const payload = buildRecurringBillPayload(formData);
      const { data } = await apiClient.patch(`${BASE}/${id}`, payload);
      return fromBackendRecurringBill(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to update recurring bill")
      );
    }
  }
);

export const deleteRecurringBill = createAsyncThunk(
  "recurringBills/deleteRecurringBill",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to delete recurring bill")
      );
    }
  }
);

export const updateRecurringBillStatus = createAsyncThunk(
  "recurringBills/updateRecurringBillStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const normalizedStatus = status
        ? String(status).charAt(0).toUpperCase() +
          String(status).slice(1).toLowerCase()
        : status;
      const { data } = await apiClient.patch(`${BASE}/${id}/status`, {
        status: normalizedStatus,
      });
      return fromBackendRecurringBill(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to update recurring bill status")
      );
    }
  }
);

export const generateRecurringBillNow = createAsyncThunk(
  "recurringBills/generateRecurringBillNow",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/generate-bill`);
      const raw = data?.data ?? data ?? {};
      const bill = raw.bill ?? raw.child_bill ?? null;
      const profile = raw.profile ?? raw.recurring_bill ?? null;
      return {
        id,
        bill,
        billId: bill?.id ?? raw.bill_id ?? null,
        billNumber: bill?.bill_number ?? raw.bill_number ?? null,
        profile: profile ? fromBackendRecurringBill(profile) : null,
        message: data?.message || "Bill generated",
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to generate recurring bill")
      );
    }
  }
);

export const exportRecurringBills = createAsyncThunk(
  "recurringBills/exportRecurringBills",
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
          `recurring-bills_${dateStr}.${format === "pdf" ? "pdf" : format}`
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export recurring bills")
      );
    }
  }
);

export const downloadRecurringBillImportTemplate = createAsyncThunk(
  "recurringBills/downloadRecurringBillImportTemplate",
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
          `recurring-bills-template.${format}`
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to download import template")
      );
    }
  }
);

export const importRecurringBills = createAsyncThunk(
  "recurringBills/importRecurringBills",
  async (fileOrFormData, { rejectWithValue }) => {
    try {
      let body = fileOrFormData;
      if (!(fileOrFormData instanceof FormData)) {
        body = new FormData();
        body.append("file", fileOrFormData);
      }
      const { data } = await apiClient.post(`${BASE}/import`, body, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.data ?? data ?? {};
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to import recurring bills")
      );
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  recurringBills: [],
  selectedBill: null,
  pagination: { currentPage: 1, perPage: 25, total: 0, lastPage: 1 },
  summary: null,
  formOptions: {
    vendors: [],
    items: [],
    accounts: [],
    accountsPayable: [],
    repeatEvery: ["Day", "Week", "Month", "Year"],
    currencies: ["INR"],
    paymentTerms: [],
    statuses: ["Active", "Stopped", "Draft"],
    defaultCurrency: "INR",
    defaultAccountsPayable: "Accounts Payable",
    defaultPaymentTerms: "Due on Receipt",
    loaded: false,
  },
  loading: false,
  detailLoading: false,
  optionsLoading: false,
  submitting: false,
  generating: false,
  exporting: false,
  importing: false,
  error: null,
};

const recurringBillsSlice = createSlice({
  name: "recurringBills",
  initialState,
  reducers: {
    clearError: (s) => {
      s.error = null;
    },
    clearSelectedBill: (s) => {
      s.selectedBill = null;
    },
  },
  extraReducers: (builder) => {
    /* list */
    builder
      .addCase(fetchRecurringBills.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchRecurringBills.fulfilled, (s, a) => {
        s.loading = false;
        s.recurringBills = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
        s.summary = a.payload.summary;
      })
      .addCase(fetchRecurringBills.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* form options */
    builder
      .addCase(fetchRecurringBillFormOptions.pending, (s) => {
        s.optionsLoading = true;
      })
      .addCase(fetchRecurringBillFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.formOptions = { ...a.payload, loaded: true };
      })
      .addCase(fetchRecurringBillFormOptions.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      });

    /* single */
    builder
      .addCase(fetchRecurringBillById.pending, (s) => {
        s.detailLoading = true;
        s.error = null;
      })
      .addCase(fetchRecurringBillById.fulfilled, (s, a) => {
        s.detailLoading = false;
        s.selectedBill = a.payload || null;
        const idx = s.recurringBills.findIndex(
          (b) => b.id === a.payload?.id
        );
        if (idx !== -1) s.recurringBills[idx] = a.payload;
      })
      .addCase(fetchRecurringBillById.rejected, (s, a) => {
        s.detailLoading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(addRecurringBill.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(addRecurringBill.fulfilled, (s, a) => {
        s.submitting = false;
        s.recurringBills.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(addRecurringBill.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updateRecurringBill.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(updateRecurringBill.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.recurringBills.findIndex(
          (b) => b.id === a.payload.id
        );
        if (idx !== -1) s.recurringBills[idx] = a.payload;
        if (s.selectedBill?.id === a.payload.id) {
          s.selectedBill = a.payload;
        }
      })
      .addCase(updateRecurringBill.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deleteRecurringBill.pending, (s) => {
        s.submitting = true;
      })
      .addCase(deleteRecurringBill.fulfilled, (s, a) => {
        s.submitting = false;
        s.recurringBills = s.recurringBills.filter(
          (b) => b.id !== a.payload
        );
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (s.selectedBill?.id === a.payload) s.selectedBill = null;
      })
      .addCase(deleteRecurringBill.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* status */
    builder
      .addCase(updateRecurringBillStatus.pending, (s) => {
        s.submitting = true;
      })
      .addCase(updateRecurringBillStatus.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.recurringBills.findIndex(
          (b) => b.id === a.payload.id
        );
        if (idx !== -1) s.recurringBills[idx] = a.payload;
        if (s.selectedBill?.id === a.payload.id) {
          s.selectedBill = a.payload;
        }
      })
      .addCase(updateRecurringBillStatus.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* generate bill now */
    builder
      .addCase(generateRecurringBillNow.pending, (s) => {
        s.generating = true;
        s.error = null;
      })
      .addCase(generateRecurringBillNow.fulfilled, (s, a) => {
        s.generating = false;
        const { id, profile } = a.payload;
        if (profile) {
          const idx = s.recurringBills.findIndex((b) => b.id === id);
          if (idx !== -1) s.recurringBills[idx] = profile;
          if (s.selectedBill?.id === id) s.selectedBill = profile;
        }
      })
      .addCase(generateRecurringBillNow.rejected, (s, a) => {
        s.generating = false;
        s.error = a.payload;
      });

    /* export */
    builder
      .addCase(exportRecurringBills.pending, (s) => {
        s.exporting = true;
      })
      .addCase(exportRecurringBills.fulfilled, (s) => {
        s.exporting = false;
      })
      .addCase(exportRecurringBills.rejected, (s, a) => {
        s.exporting = false;
        s.error = a.payload;
      });

    /* import */
    builder
      .addCase(importRecurringBills.pending, (s) => {
        s.importing = true;
        s.error = null;
      })
      .addCase(importRecurringBills.fulfilled, (s) => {
        s.importing = false;
      })
      .addCase(importRecurringBills.rejected, (s, a) => {
        s.importing = false;
        s.error = a.payload;
      });

    builder.addCase(downloadRecurringBillImportTemplate.rejected, (s, a) => {
      s.error = a.payload;
    });
  },
});

export const { clearError, clearSelectedBill } = recurringBillsSlice.actions;
export default recurringBillsSlice.reducer;