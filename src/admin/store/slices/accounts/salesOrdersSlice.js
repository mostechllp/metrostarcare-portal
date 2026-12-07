// src/store/slices/accounts/salesOrdersSlice.js
import { createSlice, createAsyncThunk, nanoid } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

const BASE = "/accounts/revenue/sales-orders";
const CUSTOMERS_BASE = "/accounts/revenue/customers";

/* ---------- helpers ---------- */

const num = (v, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};
const toDate = (v) => (v ? String(v).slice(0, 10) : "");
const normalizeStatus = (s) => String(s ?? "draft").toLowerCase();
const first = (o, keys) => {
  for (const k of keys) if (o?.[k] !== undefined && o[k] !== null) return o[k];
  return undefined;
};

const apiError = (err, fallback) => {
  const data = err.response?.data;
  const firstFieldError =
    data && typeof data === "object" && data.errors
      ? Object.values(data.errors).flat()[0]
      : null;
  return firstFieldError || data?.message || err.message || fallback;
};

// Save a blob as a file download (blobs are never stored in redux)
const saveBlob = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
};

const filenameFromHeaders = (headers, fallback) => {
  const cd = headers?.["content-disposition"];
  const m = cd && /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
  return m ? decodeURIComponent(m[1]) : fallback;
};

// "a string", {value,label}, {id,name} or {key: label}  ->  [{value,label}]
const toOptions = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((o) =>
        typeof o === "string" || typeof o === "number"
          ? { value: o, label: String(o) }
          : {
              value: first(o, ["value", "id"]),
              label: first(o, ["label", "name", "value", "id"]),
            },
      )
      .filter((o) => o.value !== undefined && o.value !== null);
  }
  if (typeof raw === "object") {
    return Object.entries(raw).map(([value, label]) => ({
      value,
      label: String(label),
    }));
  }
  return [];
};

const mapAttachment = (a) => ({
  id: a.id,
  name: a.original_name ?? a.file_name ?? a.name ?? "Attachment",
  size: num(a.size ?? a.file_size),
});

const mapNumberPreferences = (p) =>
  p
    ? {
        autoGenerate: Boolean(p.is_auto_generate ?? p.autoGenerate ?? true),
        prefix: p.prefix ?? "",
        nextNumber: String(p.next_number ?? p.nextNumber ?? ""),
        restartFiscalYear: Boolean(
          p.restart_fiscal_year ?? p.restartFiscalYear ?? false,
        ),
        fiscalYearStartMonth: p.fiscal_year_start_month ?? 4,
      }
    : null;

// snake_case API -> camelCase UI
const fromBackendOrder = (o) => {
  if (!o) return o;
  const dType = o.discount_type ?? o.discountType;
  return {
    id: o.id,
    orderNumber:
      o.so_number ?? o.order_number ?? o.sales_order_number ?? o.orderNumber ?? "",
    reference: o.reference_number ?? o.reference ?? "",
    customerId: o.customer_id ?? o.customerId ?? null,
    customerName:
      o.customer_name ?? o.customer?.display_name ?? o.customerName ?? "",
    customerEmail: o.customer?.email ?? o.customer_email ?? "",
    orderDate: toDate(o.order_date ?? o.sales_order_date ?? o.date),
    expectedShipmentDate: toDate(o.expected_shipment_date ?? o.shipment_date),
    paymentTerms: o.payment_terms ?? "",
    deliveryMethod: o.delivery_method ?? "",
    salespersonId: o.salesperson_id ?? o.salesperson?.id ?? "",
    salesperson:
      o.salesperson?.name ??
      o.salesperson_name ??
      (typeof o.salesperson === "string" ? o.salesperson : ""),
    status: normalizeStatus(o.status),
    currency: o.currency ?? "INR",
    notes: o.customer_notes ?? o.notes ?? "",
    terms: o.terms_and_conditions ?? o.terms ?? "",
    discount: num(o.discount_value ?? o.discount),
    discountType:
      dType === "fixed" || dType === "amount" ? "amount" : "percentage",
    adjustment: num(o.adjustment),
    subtotal: num(o.subtotal),
    taxTotal: num(o.gst_total ?? o.tax_total),
    total: num(o.total),
    items: (o.items ?? []).map((it) => ({
      id: it.id ?? `item-${nanoid()}`,
      itemId: it.item_id ?? it.itemId ?? null,
      name: it.item_name ?? it.name ?? it.item?.name ?? "",
      description: it.description ?? "",
      qty: num(it.quantity ?? it.qty),
      rate: num(it.rate),
      currency: it.currency ?? o.currency ?? "INR",
      tax: num(it.gst_percent ?? it.tax),
    })),
    attachments: (o.attachments ?? []).map(mapAttachment),
    createdAt: o.created_at ?? null,
    updatedAt: o.updated_at ?? null,
  };
};

// camelCase UI -> snake_case API.
// NOTE: a few keys are sent under two names because the exact field names
// were not documented. Once confirmed against the validator, delete the aliases.
const toBackendPayload = (d) => {
  const discountType = d.discountType === "amount" ? "fixed" : "percent";
  return {
    so_number: d.orderNumber,
    order_number: d.orderNumber,
    reference_number: d.reference || null,
    customer_id: d.customerId || null,
    order_date: d.orderDate,
    date: d.orderDate,
    expected_shipment_date: d.expectedShipmentDate || null,
    payment_terms: d.paymentTerms || null,
    delivery_method: d.deliveryMethod || null,
    salesperson_id: d.salespersonId || null,
    status: d.status || "draft",
    currency: d.currency,
    notes: d.notes || null,
    customer_notes: d.notes || null,
    terms: d.terms || null,
    terms_and_conditions: d.terms || null,
    discount: num(d.discount),
    discount_value: num(d.discount),
    discount_type: discountType,
    adjustment: num(d.adjustment),
    subtotal: num(d.subtotal),
    tax_total: num(d.taxTotal),
    gst_total: num(d.taxTotal),
    total: num(d.total),
    items: (d.items || []).map((it, i) => ({
      id:
        typeof it.id === "string" && it.id.startsWith("item-")
          ? undefined
          : it.id,
      item_id: it.itemId || null,
      item_name: it.name,
      description: it.description || null,
      qty: num(it.qty),
      quantity: num(it.qty),
      rate: num(it.rate),
      currency: it.currency || d.currency || "INR",
      tax: num(it.tax),
      gst_percent: num(it.tax),
      amount: num(it.qty) * num(it.rate),
      sort_order: i,
    })),
    attachment_document_id: d.attachment_document_id ?? null,
  };
};

const parseSummary = (root, paginator) => {
  const s =
    root?.summary ??
    root?.kpis ??
    root?.kpi ??
    root?.stats ??
    paginator?.summary ??
    root?.data?.summary;
  if (!s || typeof s !== "object") return null;
  const pick = (...keys) => {
    for (const k of keys) if (s[k] != null) return num(s[k]);
    return 0;
  };
  return {
    total: pick("total", "total_orders", "all", "count"),
    draft: pick("draft", "drafts", "draft_count"),
    confirmed: pick("confirmed", "confirmed_count"),
    invoiced: pick("invoiced", "invoiced_count"),
  };
};

/* ---------- thunks ---------- */

export const fetchSalesOrders = createAsyncThunk(
  "salesOrders/fetchAll",
  async (params = {}, { rejectWithValue }) => {
    try {
      const clean = Object.fromEntries(
        Object.entries(params).filter(
          ([, v]) => v !== "" && v !== null && v !== undefined,
        ),
      );
      const { data } = await apiClient.get(BASE, { params: clean });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator)
        ? paginator
        : (paginator?.data ?? paginator?.items ?? []);
      const meta = data?.meta ?? paginator;
      return {
        list: list.map(fromBackendOrder),
        summary: parseSummary(data, paginator),
        meta: {
          current_page: meta?.current_page ?? 1,
          per_page: meta?.per_page ?? list.length,
          total: meta?.total ?? list.length,
          last_page: meta?.last_page ?? 1,
        },
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch sales orders"));
    }
  },
);

export const fetchSalesOrderById = createAsyncThunk(
  "salesOrders/fetchById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendOrder(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch sales order"));
    }
  },
);

export const createSalesOrder = createAsyncThunk(
  "salesOrders/create",
  async (orderData, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(BASE, toBackendPayload(orderData));
      return fromBackendOrder(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to create sales order"));
    }
  },
);

export const updateSalesOrder = createAsyncThunk(
  "salesOrders/update",
  async ({ id, ...orderData }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.put(
        `${BASE}/${id}`,
        toBackendPayload(orderData),
      );
      return fromBackendOrder(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update sales order"));
    }
  },
);

export const deleteSalesOrder = createAsyncThunk(
  "salesOrders/delete",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete sales order"));
    }
  },
);

export const updateSalesOrderStatus = createAsyncThunk(
  "salesOrders/updateStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      await apiClient.patch(`${BASE}/${id}/status`, { status });
      return { id, status: normalizeStatus(status) };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update status"));
    }
  },
);

export const fetchSalesOrderFormOptions = createAsyncThunk(
  "salesOrders/fetchFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const p = data.data ?? data;
      return {
        customers: (p.customers || []).map((c) => ({
          value: c.id ?? c.value,
          label: c.display_name ?? c.name ?? c.label,
          email: c.email ?? "",
          currency: c.base_currency ?? "",
          paymentTerms: c.payment_terms ?? "",
        })),
        items: (p.items || []).map((it) => ({
          value: it.id ?? it.value,
          label: it.name ?? it.label,
          rate: num(it.selling_price ?? it.rate),
          description: it.sales_description ?? it.description ?? "",
          currency: it.selling_currency ?? it.currency ?? "INR",
          tax: num(it.gst_percent ?? it.tax),
        })),
        salespersons: toOptions(p.salespersons ?? p.sales_persons),
        paymentTerms: toOptions(p.payment_terms),
        deliveryMethods: toOptions(p.delivery_methods),
        currencies: toOptions(p.currencies),
        defaults: p.defaults ?? {},
        nextNumber: p.next_so_number ?? p.next_order_number ?? p.next_number ?? "",
        numberPreferences: mapNumberPreferences(p.number_preferences),
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch form options"));
    }
  },
);

export const fetchSalesOrderCustomerDetails = createAsyncThunk(
  "salesOrders/fetchCustomerDetails",
  async (customerId, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(
        `${BASE}/customer-details/${customerId}`,
      );
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch customer details"));
    }
  },
);

export const fetchSalesOrderNumberPreferences = createAsyncThunk(
  "salesOrders/fetchNumberPreferences",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/number-preferences`);
      return mapNumberPreferences(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch number settings"));
    }
  },
);

export const updateSalesOrderNumberPreferences = createAsyncThunk(
  "salesOrders/updateNumberPreferences",
  async (prefs, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.put(`${BASE}/number-preferences`, {
        is_auto_generate: Boolean(prefs.autoGenerate),
        prefix: prefs.prefix || "",
        next_number: prefs.nextNumber || "",
        restart_fiscal_year: Boolean(prefs.restartFiscalYear),
        fiscal_year_start_month: prefs.fiscalYearStartMonth ?? 4,
      });
      return (
        mapNumberPreferences(data.data ?? data) ?? {
          autoGenerate: Boolean(prefs.autoGenerate),
          prefix: prefs.prefix || "",
          nextNumber: prefs.nextNumber || "",
          restartFiscalYear: Boolean(prefs.restartFiscalYear),
        }
      );
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to save number settings"));
    }
  },
);

export const uploadSalesOrderAttachments = createAsyncThunk(
  "salesOrders/uploadAttachments",
  async ({ id, files }, { rejectWithValue }) => {
    try {
      const fd = new FormData();
      files.forEach((f) => fd.append("attachments[]", f));
      await apiClient.post(`${BASE}/${id}/attachments`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return true;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to upload attachments"));
    }
  },
);

export const deleteSalesOrderAttachment = createAsyncThunk(
  "salesOrders/deleteAttachment",
  async ({ id, attachmentId }, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}/attachments/${attachmentId}`);
      return { id, attachmentId };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete attachment"));
    }
  },
);

export const downloadSalesOrderAttachment = createAsyncThunk(
  "salesOrders/downloadAttachment",
  async ({ id, attachment }, { rejectWithValue }) => {
    try {
      const res = await apiClient.get(
        `${BASE}/${id}/attachments/${attachment.id}/download`,
        { responseType: "blob" },
      );
      saveBlob(res.data, filenameFromHeaders(res.headers, attachment.name));
      return true;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to download attachment"));
    }
  },
);

export const downloadSalesOrderPdf = createAsyncThunk(
  "salesOrders/downloadPdf",
  async ({ id, orderNumber }, { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`${BASE}/${id}/pdf`, {
        responseType: "blob",
      });
      saveBlob(
        res.data,
        filenameFromHeaders(res.headers, `${orderNumber || "sales-order"}.pdf`),
      );
      return true;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to download PDF"));
    }
  },
);

export const exportSalesOrders = createAsyncThunk(
  "salesOrders/export",
  async (params = {}, { rejectWithValue }) => {
    try {
      const format = params.format || "xlsx";
      const clean = Object.fromEntries(
        Object.entries(params).filter(
          ([, v]) => v !== "" && v !== null && v !== undefined,
        ),
      );
      const res = await apiClient.get(`${BASE}/export`, {
        params: clean,
        responseType: "blob",
      });
      saveBlob(
        res.data,
        filenameFromHeaders(res.headers, `sales-orders.${format}`),
      );
      return true;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to export sales orders"));
    }
  },
);

// salesOrdersSlice.js — alternative that mirrors the quotes slice
export const importSalesOrders = createAsyncThunk(
  "salesOrders/import",
  async (payload, { rejectWithValue }) => {
    try {
      let fd;
      if (payload instanceof FormData) {
        fd = payload;
        if (!fd.has("file")) {
          // ImportModal may already have appended "file"; if not, nothing we can do
        }
      } else {
        fd = new FormData();
        fd.append("file", payload);
      }
      const { data } = await apiClient.post(`${BASE}/import`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data?.message || "Import completed";
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to import sales orders"));
    }
  },
);

// "+ New" customer button on the sales order form
export const createCustomer = createAsyncThunk(
  "salesOrders/createCustomer",
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(CUSTOMERS_BASE, payload);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to create customer"));
    }
  },
);

/* ---------- slice ---------- */

const initialState = {
  orders: [],
  selectedOrder: null,
  summary: null,
  pagination: { currentPage: 1, perPage: 15, total: 0, lastPage: 1 },
  formOptions: {
    customers: [],
    items: [],
    salespersons: [],
    paymentTerms: [],
    deliveryMethods: [],
    currencies: [],
    defaults: {},
    nextNumber: "",
    numberPreferences: null,
    loaded: false,
  },
  loading: false,
  detailLoading: false,
  submitting: false,
  optionsLoading: false,
  error: null,
};

const salesOrdersSlice = createSlice({
  name: "salesOrders",
  initialState,
  reducers: {
    clearError: (s) => {
      s.error = null;
    },
    clearSelectedOrder: (s) => {
      s.selectedOrder = null;
    },
  },
  extraReducers: (builder) => {
    /* list */
    builder
      .addCase(fetchSalesOrders.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchSalesOrders.fulfilled, (s, a) => {
        s.loading = false;
        s.orders = a.payload.list;
        s.summary = a.payload.summary;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
      })
      .addCase(fetchSalesOrders.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* single */
    builder
      .addCase(fetchSalesOrderById.pending, (s) => {
        s.detailLoading = true;
        s.error = null;
      })
      .addCase(fetchSalesOrderById.fulfilled, (s, a) => {
        s.detailLoading = false;
        s.selectedOrder = a.payload || null;
      })
      .addCase(fetchSalesOrderById.rejected, (s, a) => {
        s.detailLoading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(createSalesOrder.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(createSalesOrder.fulfilled, (s) => {
        s.submitting = false;
      })
      .addCase(createSalesOrder.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updateSalesOrder.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(updateSalesOrder.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.orders.findIndex((o) => String(o.id) === String(a.payload.id));
        if (idx !== -1) s.orders[idx] = a.payload;
        if (String(s.selectedOrder?.id) === String(a.payload.id)) {
          s.selectedOrder = a.payload;
        }
      })
      .addCase(updateSalesOrder.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deleteSalesOrder.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(deleteSalesOrder.fulfilled, (s, a) => {
        s.submitting = false;
        s.orders = s.orders.filter((o) => String(o.id) !== String(a.payload));
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (String(s.selectedOrder?.id) === String(a.payload)) {
          s.selectedOrder = null;
        }
      })
      .addCase(deleteSalesOrder.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* status (only the status changes, so loaded items are never wiped) */
    builder
      .addCase(updateSalesOrderStatus.pending, (s) => {
        s.submitting = true;
      })
      .addCase(updateSalesOrderStatus.fulfilled, (s, a) => {
        s.submitting = false;
        const { id, status } = a.payload;
        const idx = s.orders.findIndex((o) => String(o.id) === String(id));
        if (idx !== -1) s.orders[idx].status = status;
        if (String(s.selectedOrder?.id) === String(id)) {
          s.selectedOrder.status = status;
        }
      })
      .addCase(updateSalesOrderStatus.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* form options */
    builder
      .addCase(fetchSalesOrderFormOptions.pending, (s) => {
        s.optionsLoading = true;
      })
      .addCase(fetchSalesOrderFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.formOptions = {
          ...s.formOptions,
          ...a.payload,
          numberPreferences:
            a.payload.numberPreferences ?? s.formOptions.numberPreferences,
          loaded: true,
        };
      })
      .addCase(fetchSalesOrderFormOptions.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      });

    /* number preferences */
    builder
      .addCase(fetchSalesOrderNumberPreferences.fulfilled, (s, a) => {
        if (a.payload) s.formOptions.numberPreferences = a.payload;
      })
      .addCase(updateSalesOrderNumberPreferences.fulfilled, (s, a) => {
        s.formOptions.numberPreferences = a.payload;
      });

    /* attachments */
    builder.addCase(deleteSalesOrderAttachment.fulfilled, (s, a) => {
      if (
        String(s.selectedOrder?.id) === String(a.payload.id) &&
        s.selectedOrder.attachments
      ) {
        s.selectedOrder.attachments = s.selectedOrder.attachments.filter(
          (att) => String(att.id) !== String(a.payload.attachmentId),
        );
      }
    });
  },
});

export const { clearError, clearSelectedOrder } = salesOrdersSlice.actions;
export default salesOrdersSlice.reducer;