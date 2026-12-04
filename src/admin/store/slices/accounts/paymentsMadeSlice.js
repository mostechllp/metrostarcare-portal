// src/store/slices/accounts/paymentsMadeSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

/* ---------- helpers ---------- */

const BASE = "/admin/accounts/purchases/payments-made";

const toDate = (v) => (v ? String(v).slice(0, 10) : "");
const toNumber = (v) => Number(v) || 0;
const toBool = (v) => Boolean(v);

const capitalize = (s) =>
  s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : "";

/* ---- camelCase formData → snake_case payload ---- */

const buildPaymentPayload = (d) => {
  const paymentType = d.paymentType ?? "bill_payment";
  const isAdvance = paymentType === "vendor_advance";
  return {
    payment_type: paymentType,
    ...(d.paymentNumber ? { payment_number: d.paymentNumber } : {}),
    vendor_id: d.vendorId ?? null,
    payment_date: d.date ?? null,
    date: d.date ?? null,
    payment_mode: d.paymentMode ?? null,
    paid_through: d.paidThrough ?? null,
    deposit_to: isAdvance ? (d.depositTo ?? null) : null,
    amount_paid: toNumber(d.amount),
    amount: toNumber(d.amount),
    currency: d.currency || "INR",
    reference: d.reference ?? null,
    notes: d.notes ?? null,
    tds_id: isAdvance ? (d.tdsId || null) : null,
    tds_amount: isAdvance ? toNumber(d.tdsAmount) : 0,
    status: capitalize(d.status || "Draft"),
    bills: isAdvance
      ? []
      : (d.appliedBills || [])
          .filter((b) => toNumber(b.paymentAmount ?? b.amount) > 0)
          .map((b) => ({
            bill_id: b.billId ?? b.id ?? null,
            amount: toNumber(b.paymentAmount ?? b.amount),
            ...(b.paymentMadeOn ? { payment_date: b.paymentMadeOn } : {}),
          })),
  };
};

/* ---- snake_case → camelCase (UI shape) ---- */

const fromBackendPayment = (p) => {
  if (!p) return p;
  return {
    id: p.id,
    paymentNumber: p.payment_number ?? p.paymentNumber ?? "",
    paymentType: p.payment_type ?? p.paymentType ?? "bill_payment",
    vendor: p.vendor_name ?? p.vendor?.name ?? p.vendor ?? "",
    vendorId: p.vendor_id ?? p.vendor?.id ?? null,
    date: toDate(p.date ?? p.payment_date),
    paymentMode: p.payment_mode ?? p.paymentMode ?? "",
    paidThrough: p.paid_through ?? p.paidThrough ?? "",
    depositTo: p.deposit_to ?? p.depositTo ?? "",
    amount: toNumber(p.amount_paid ?? p.amount),
    currency: p.currency ?? "INR",
    reference: p.reference ?? "",
    notes: p.notes ?? "",
    status: capitalize(p.status ?? "Draft"),
    tdsId: p.tds_id ?? p.tdsId ?? null,
    tdsAmount: toNumber(p.tds_amount ?? p.tdsAmount),
    amountInWords: p.amount_in_words ?? p.amountInWords ?? "",
    company: p.company ?? null,
    appliedBills: (p.bills ?? p.applied_bills ?? p.appliedBills ?? []).map(
      (b, idx) => ({
        id: b.id ?? `bill-${idx}`,
        billId: b.bill_id ?? b.billId ?? null,
        billNumber: b.bill_number ?? b.billNumber ?? "",
        billDate: toDate(b.bill_date ?? b.billDate),
        dueDate: toDate(b.due_date ?? b.dueDate),
        poNumber: b.po_number ?? b.poNumber ?? "",
        billAmount: toNumber(b.bill_amount ?? b.billAmount),
        balanceDue: toNumber(b.balance_due ?? b.balanceDue ?? b.bill_amount ?? b.billAmount),
        paymentMadeOn: toDate(b.payment_date ?? b.payment_made_on ?? b.paymentMadeOn ?? p.date),
        paymentAmount: toNumber(b.amount ?? b.payment_amount ?? b.paymentAmount),
      })
    ),
    attachments: p.attachments ?? [],
    journalEntries: (p.journal_entries ?? p.journalEntries ?? []).map((j) => ({
      account: j.account ?? j.account_name ?? j.accountName ?? "—",
      debit: toNumber(j.debit),
      credit: toNumber(j.credit),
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
    if (key === "bills") {
      val.forEach((bill, i) => {
        Object.entries(bill).forEach(([bk, bv]) => {
          if (bv === null || bv === undefined) return;
          fd.append(`bills[${i}][${bk}]`, bv);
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

export const fetchPayments = createAsyncThunk(
  "paymentsMade/fetchPayments",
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
        summary: data?.summary ?? null,
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch payments"));
    }
  }
);

export const fetchPaymentFormOptions = createAsyncThunk(
  "paymentsMade/fetchPaymentFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const p = data.data ?? data;

      const mapOptions = (arr = []) =>
        (arr || []).map((a) =>
          typeof a === "string"
            ? { value: a, label: a }
            : { value: a.id ?? a.value, label: a.name ?? a.label ?? "" }
        );

      return {
        vendors: (p.vendors || []).map((v) =>
          typeof v === "string"
            ? { value: v, label: v }
            : {
                value: v.id ?? v.value,
                label: v.name ?? v.display_name ?? v.vendor_name ?? v.label,
              }
        ),
        paymentModes: mapOptions(p.payment_modes),
        paidThroughAccounts: mapOptions(p.paid_through_accounts),
        depositToAccounts: mapOptions(p.deposit_to_accounts),
        tdsTaxes: (p.tds_taxes || []).map((a) =>
          typeof a === "string"
            ? { value: a, label: a, rate: 0 }
            : {
                value: a.id ?? a.value,
                label: a.name ?? a.label ?? "",
                rate: Number(a.rate ?? a.percentage ?? 0),
              }
        ),
        currencies: Array.isArray(p.currencies) ? p.currencies : ["INR"],
        nextPaymentNumber: p.next_payment_number ?? null,
        numberSettings: p.number_settings ?? null,
        defaultCurrency: p.default_currency ?? "INR",
        loaded: true,
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to load payment form options")
      );
    }
  }
);

export const fetchPaymentById = createAsyncThunk(
  "paymentsMade/fetchPaymentById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendPayment(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch payment"));
    }
  }
);

export const addPayment = createAsyncThunk(
  "paymentsMade/addPayment",
  async ({ attachments, ...formData }, { rejectWithValue }) => {
    try {
      const payload = buildPaymentPayload(formData);
      let body;
      const config = {};
      if (attachments?.length) {
        body = buildFormData(payload, attachments);
        config.headers = { "Content-Type": "multipart/form-data" };
      } else {
        body = payload;
      }
      const { data } = await apiClient.post(BASE, body, config);
      return fromBackendPayment(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to create payment"));
    }
  }
);

export const updatePayment = createAsyncThunk(
  "paymentsMade/updatePayment",
  async ({ id, attachments, ...formData }, { rejectWithValue }) => {
    try {
      const payload = buildPaymentPayload(formData);
      if (attachments?.length) {
        const body = buildFormData(payload, attachments);
        body.append("_method", "PUT");
        const { data } = await apiClient.post(`${BASE}/${id}`, body, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        return fromBackendPayment(data.data ?? data);
      }
      const { data } = await apiClient.put(`${BASE}/${id}`, payload);
      return fromBackendPayment(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update payment"));
    }
  }
);

export const deletePayment = createAsyncThunk(
  "paymentsMade/deletePayment",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete payment"));
    }
  }
);

export const markPaymentAsPaid = createAsyncThunk(
  "paymentsMade/markPaymentAsPaid",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/mark-as-paid`);
      return fromBackendPayment(data.data ?? data ?? { id, status: "Paid" });
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to mark as paid"));
    }
  }
);

export const updatePaymentStatus = createAsyncThunk(
  "paymentsMade/updatePaymentStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`${BASE}/${id}/status`, {
        status: capitalize(status),
      });
      return fromBackendPayment(data.data ?? data ?? { id, status });
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update status"));
    }
  }
);

export const fetchVendorUnpaidBills = createAsyncThunk(
  "paymentsMade/fetchVendorUnpaidBills",
  async (vendorId, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(
        `${BASE}/vendors/${vendorId}/unpaid-bills`
      );
      const raw = data.data ?? data ?? {};
      return {
        vendorId,
        bills: (raw.bills ?? raw.unpaid_bills ?? []).map((b, idx) => ({
          id: b.id ?? `bill-${idx}`,
          billId: b.id ?? b.bill_id ?? null,
          billNumber: b.bill_number ?? b.billNumber ?? "",
          billDate: toDate(b.bill_date ?? b.billDate),
          dueDate: toDate(b.due_date ?? b.dueDate),
          poNumber: b.po_number ?? b.poNumber ?? "",
          billAmount: toNumber(b.bill_amount ?? b.billAmount ?? b.total),
          balanceDue: toNumber(b.balance_due ?? b.balanceDue),
        })),
        totalBalanceDue: toNumber(raw.total_balance_due ?? raw.totalBalanceDue),
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to load unpaid bills")
      );
    }
  }
);

export const fetchPaymentNumberSettings = createAsyncThunk(
  "paymentsMade/fetchPaymentNumberSettings",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/number-settings`);
      return data.data ?? data ?? {};
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to load number settings")
      );
    }
  }
);

export const updatePaymentNumberSettings = createAsyncThunk(
  "paymentsMade/updatePaymentNumberSettings",
  async (settings, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.put(
        `${BASE}/number-settings`,
        settings
      );
      return data.data ?? data ?? settings;
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to update number settings")
      );
    }
  }
);

export const downloadPaymentPdf = createAsyncThunk(
  "paymentsMade/downloadPaymentPdf",
  async ({ id, preview = false }, { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`${BASE}/${id}/pdf`, {
        params: preview ? { preview: 1 } : {},
        responseType: "blob",
      });
      return {
        blob: res.data,
        preview,
        filename: extractFilename(res.headers, `payment-${id}.pdf`),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to download payment PDF")
      );
    }
  }
);

export const deletePaymentAttachment = createAsyncThunk(
  "paymentsMade/deletePaymentAttachment",
  async ({ paymentId, attachmentId }, { rejectWithValue }) => {
    try {
      await apiClient.delete(
        `${BASE}/${paymentId}/attachments/${attachmentId}`
      );
      return { paymentId, attachmentId };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to delete attachment")
      );
    }
  }
);

export const exportPayments = createAsyncThunk(
  "paymentsMade/exportPayments",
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
          `payments_made_${dateStr}.${format === "pdf" ? "pdf" : format}`
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export payments")
      );
    }
  }
);

export const downloadPaymentImportTemplate = createAsyncThunk(
  "paymentsMade/downloadPaymentImportTemplate",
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
          `payments-made-template.${format}`
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to download import template")
      );
    }
  }
);

export const importPayments = createAsyncThunk(
  "paymentsMade/importPayments",
  async (file, { rejectWithValue }) => {
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data } = await apiClient.post(`${BASE}/import`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data.data ?? data ?? {};
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to import payments"));
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  payments: [],
  selectedPayment: null,
  unpaidBills: [],
  unpaidBillsTotal: 0,
  pagination: { currentPage: 1, perPage: 15, total: 0, lastPage: 1 },
  summary: null,
  formOptions: {
    vendors: [],
    paymentModes: [],
    paidThroughAccounts: [],
    depositToAccounts: [],
    tdsTaxes: [],
    currencies: ["INR"],
    nextPaymentNumber: null,
    numberSettings: null,
    defaultCurrency: "INR",
    loaded: false,
  },
  numberSettings: null,
  loading: false,
  detailLoading: false,
  optionsLoading: false,
  billsLoading: false,
  submitting: false,
  exporting: false,
  importing: false,
  error: null,
};

const paymentsMadeSlice = createSlice({
  name: "paymentsMade",
  initialState,
  reducers: {
    clearError: (s) => {
      s.error = null;
    },
    clearSelectedPayment: (s) => {
      s.selectedPayment = null;
    },
    clearUnpaidBills: (s) => {
      s.unpaidBills = [];
      s.unpaidBillsTotal = 0;
    },
  },
  extraReducers: (builder) => {
    /* list */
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
        s.summary = a.payload.summary;
      })
      .addCase(fetchPayments.rejected, (s, a) => {
        s.loading = false;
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
      .addCase(fetchPaymentFormOptions.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      });

    /* single */
    builder
      .addCase(fetchPaymentById.pending, (s) => {
        s.detailLoading = true;
        s.error = null;
      })
      .addCase(fetchPaymentById.fulfilled, (s, a) => {
        s.detailLoading = false;
        s.selectedPayment = a.payload || null;
        const idx = s.payments.findIndex((p) => p.id === a.payload?.id);
        if (idx !== -1) s.payments[idx] = a.payload;
      })
      .addCase(fetchPaymentById.rejected, (s, a) => {
        s.detailLoading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(addPayment.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(addPayment.fulfilled, (s, a) => {
        s.submitting = false;
        s.payments.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(addPayment.rejected, (s, a) => {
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
        if (s.selectedPayment?.id === a.payload.id) {
          s.selectedPayment = a.payload;
        }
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

    /* mark as paid */
    builder
      .addCase(markPaymentAsPaid.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(markPaymentAsPaid.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.payments.findIndex((p) => p.id === a.payload.id);
        if (idx !== -1) s.payments[idx] = a.payload;
        if (s.selectedPayment?.id === a.payload.id) {
          s.selectedPayment = a.payload;
        }
      })
      .addCase(markPaymentAsPaid.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update status */
    builder
      .addCase(updatePaymentStatus.fulfilled, (s, a) => {
        const idx = s.payments.findIndex((p) => p.id === a.payload.id);
        if (idx !== -1) {
          s.payments[idx] = { ...s.payments[idx], ...a.payload };
        }
        if (s.selectedPayment?.id === a.payload.id) {
          s.selectedPayment = { ...s.selectedPayment, ...a.payload };
        }
      })
      .addCase(updatePaymentStatus.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* unpaid bills */
    builder
      .addCase(fetchVendorUnpaidBills.pending, (s) => {
        s.billsLoading = true;
      })
      .addCase(fetchVendorUnpaidBills.fulfilled, (s, a) => {
        s.billsLoading = false;
        s.unpaidBills = a.payload.bills;
        s.unpaidBillsTotal = a.payload.totalBalanceDue;
      })
      .addCase(fetchVendorUnpaidBills.rejected, (s, a) => {
        s.billsLoading = false;
        s.error = a.payload;
      });

    /* number settings */
    builder
      .addCase(fetchPaymentNumberSettings.fulfilled, (s, a) => {
        s.numberSettings = a.payload;
      })
      .addCase(fetchPaymentNumberSettings.rejected, (s, a) => {
        s.error = a.payload;
      })
      .addCase(updatePaymentNumberSettings.fulfilled, (s, a) => {
        s.numberSettings = a.payload;
      })
      .addCase(updatePaymentNumberSettings.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* PDF */
    builder
      .addCase(downloadPaymentPdf.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* attachments */
    builder
      .addCase(deletePaymentAttachment.fulfilled, (s, a) => {
        const { paymentId, attachmentId } = a.payload;
        if (s.selectedPayment?.id === paymentId) {
          s.selectedPayment = {
            ...s.selectedPayment,
            attachments: (s.selectedPayment.attachments || []).filter(
              (x) => x.id !== attachmentId
            ),
          };
        }
        const idx = s.payments.findIndex((p) => p.id === paymentId);
        if (idx !== -1) {
          s.payments[idx] = {
            ...s.payments[idx],
            attachments: (s.payments[idx].attachments || []).filter(
              (x) => x.id !== attachmentId
            ),
          };
        }
      })
      .addCase(deletePaymentAttachment.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* export */
    builder
      .addCase(exportPayments.pending, (s) => {
        s.exporting = true;
      })
      .addCase(exportPayments.fulfilled, (s) => {
        s.exporting = false;
      })
      .addCase(exportPayments.rejected, (s, a) => {
        s.exporting = false;
        s.error = a.payload;
      });

    /* import */
    builder
      .addCase(importPayments.pending, (s) => {
        s.importing = true;
        s.error = null;
      })
      .addCase(importPayments.fulfilled, (s) => {
        s.importing = false;
      })
      .addCase(importPayments.rejected, (s, a) => {
        s.importing = false;
        s.error = a.payload;
      });

    builder
      .addCase(downloadPaymentImportTemplate.rejected, (s, a) => {
        s.error = a.payload;
      });
  },
});

export const { clearError, clearSelectedPayment, clearUnpaidBills } =
  paymentsMadeSlice.actions;
export default paymentsMadeSlice.reducer;