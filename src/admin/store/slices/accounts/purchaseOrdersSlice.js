// src/admin/store/slices/accounts/purchaseOrdersSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

/* ---------- helpers ---------- */

const BASE = "/accounts/purchases/purchase-orders";

const toDate = (v) => (v ? String(v).slice(0, 10) : "");
const toNumber = (v) => Number(v) || 0;
const toBool = (v) => Boolean(v);

const capitalize = (s) =>
  s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : "";

/* ---- camelCase formData → snake_case payload ---- */

const buildItemPayload = (item) => ({
  item_id: item.itemId ?? null,
  name: item.name ?? null,
  description: item.description ?? null,
  account: item.account ?? null,
  qty: toNumber(item.quantity ?? item.qty),
  rate: toNumber(item.rate),
});

const buildOrderPayload = (d) => ({
  vendor_id: d.vendorId ?? null,
  vendor: d.vendor ?? null,
  delivery_address: d.deliveryAddress ?? null,
  po_number: d.orderNumber ?? null,
  reference_number: d.referenceNumber ?? null,
  po_date: d.date ?? null,
  delivery_date: d.deliveryDate || null,
  payment_terms: d.paymentTerms ?? null,
  shipment_preference: d.shipmentPreference ?? null,
  currency: d.currency || "INR",
  status: d.status || "Draft",
  discount: toNumber(d.discount),
  discount_type: d.discountType || "percentage",
  tax_type: d.taxType ?? null,
  tax_name: d.taxName ?? null,
  tax_rate: toNumber(d.taxRate),
  adjustment: toNumber(d.adjustment),
  notes: d.notes ?? null,
  terms: d.termsAndConditions ?? d.terms ?? null,
  items: (d.items || []).map(buildItemPayload),
  attachment_document_id: d.attachment_document_id ?? null,
});

/* ---- snake_case → camelCase (UI shape) ---- */

const fromBackendItem = (item, idx = 0) => {
  const qty = toNumber(item.qty ?? item.quantity);
  const rate = toNumber(item.rate);
  return {
    id: item.id ?? `item-${idx}`,
    itemId: item.item_id ?? item.itemId ?? null,
    name: item.name ?? item.item_name ?? "",
    description: item.description ?? "",
    account: item.account ?? item.account_name ?? "",
    quantity: qty,
    rate,
    amount: toNumber(item.amount) || qty * rate,
  };
};

const fromBackendOrder = (o) => {
  if (!o) return o;
  const items = (o.items || []).map(fromBackendItem);
  const subTotal =
    toNumber(o.subtotal ?? o.subTotal) ||
    items.reduce((a, i) => a + i.amount, 0);

  return {
    id: o.id,
    orderNumber: o.po_number ?? o.order_number ?? o.orderNumber ?? "",
    referenceNumber: o.reference_number ?? o.referenceNumber ?? "",
    vendorId: o.vendor_id ?? o.vendor?.id ?? null,
    vendor: o.vendor_name ?? o.vendor?.name ?? o.vendor ?? "",
    deliveryAddress: o.delivery_address ?? o.deliveryAddress ?? "",
    date: toDate(o.po_date ?? o.date),
    deliveryDate: toDate(o.delivery_date ?? o.deliveryDate),
    paymentTerms: o.payment_terms ?? o.paymentTerms ?? "Due on receipt",
    shipmentPreference: o.shipment_preference ?? o.shipmentPreference ?? "",
    currency: o.currency ?? "INR",
    status: o.status ? capitalize(o.status) : "Draft",
    items,
    subTotal,
    discount: toNumber(o.discount),
    discountType: o.discount_type ?? o.discountType ?? "percentage",
    taxType: o.tax_type ?? o.taxType ?? "TDS",
    taxName: o.tax_name ?? o.taxName ?? "",
    taxRate: toNumber(o.tax_rate ?? o.taxRate),
    adjustment: toNumber(o.adjustment),
    total: toNumber(o.total) || subTotal,
    notes: o.notes ?? "",
    termsAndConditions:
      o.terms ?? o.terms_and_conditions ?? o.termsAndConditions ?? "",
    attachments: o.attachments ?? [],
    convertedBillId: o.converted_bill_id ?? o.bill_id ?? null,
    shareUrl: o.share_url ?? o.shareUrl ?? null,
    sentAt: o.sent_at ?? o.sentAt ?? null,
    createdAt: o.created_at ?? null,
    updatedAt: o.updated_at ?? null,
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
  if (match && match[1]) return match[1].replace(/['"]/g, "").trim();
  return fallback;
};

/* ---------- thunks ---------- */

export const fetchPurchaseOrders = createAsyncThunk(
  "purchaseOrders/fetchPurchaseOrders",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, {
        params,
      });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator)
        ? paginator
        : (paginator?.data ?? []);
      return {
        list: list.map(fromBackendOrder),
        meta: {
          current_page: paginator?.current_page ?? 1,
          per_page: paginator?.per_page ?? list.length,
          total: paginator?.total ?? list.length,
          last_page: paginator?.last_page ?? 1,
        },
        summary: data?.summary ?? null,
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch purchase orders"));
    }
  },
);

export const fetchPurchaseOrderFormOptions = createAsyncThunk(
  "purchaseOrders/fetchPurchaseOrderFormOptions",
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
              },
        ),
        items: (p.items || []).map((it) =>
          typeof it === "string"
            ? {
                value: it,
                label: it,
                rate: 0,
                description: "",
                account: "",
                currency: null,
              }
            : {
                value: it.id ?? it.value,
                label: it.name ?? it.label ?? "",
                rate: toNumber(
                  it.cost_price ??
                    it.selling_price ??
                    it.purchase_rate ??
                    it.rate,
                ),
                currency: it.cost_currency ?? it.currency ?? null,
                description: it.purchase_description ?? it.description ?? "",
                account: it.purchase_account ?? it.account ?? "",
              },
        ),
        accounts: (p.accounts || []).map((a) =>
          typeof a === "string" ? { value: a, label: a } : a,
        ),
        currencies: Array.isArray(p.currencies) ? p.currencies : ["INR"],
        paymentTerms: (p.payment_terms || []).map((t) =>
          typeof t === "string" ? { value: t, label: t } : t,
        ),
        shipmentPreferences: (p.shipment_preferences || []).map((s) =>
          typeof s === "string" ? { value: s, label: s } : s,
        ),
        statuses:
          Array.isArray(p.statuses) && p.statuses.length
            ? p.statuses
            : ["Draft", "Issued", "Received", "Cancelled"],
        taxTypes: Array.isArray(p.tax_types) ? p.tax_types : ["TDS", "TCS"],
        nextPoNumber: p.next_po_number ?? "",
        defaultCurrency: p.default_currency ?? "INR",
        defaultPaymentTerms: p.default_payment_terms ?? "Due on receipt",
        loaded: true,
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to load purchase order form options"),
      );
    }
  },
);

export const fetchPurchaseOrderById = createAsyncThunk(
  "purchaseOrders/fetchPurchaseOrderById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendOrder(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch purchase order"));
    }
  },
);

export const addPurchaseOrder = createAsyncThunk(
  "purchaseOrders/addPurchaseOrder",
  async (formData, { rejectWithValue }) => {
    try {
      const payload = buildOrderPayload(formData);
      const { data } = await apiClient.post(BASE, payload);
      return fromBackendOrder(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to create purchase order"));
    }
  },
);

export const updatePurchaseOrder = createAsyncThunk(
  "purchaseOrders/updatePurchaseOrder",
  async ({ id, ...formData }, { rejectWithValue }) => {
    try {
      const payload = buildOrderPayload(formData);
      const { data } = await apiClient.put(`${BASE}/${id}`, payload);
      return fromBackendOrder(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update purchase order"));
    }
  },
);

export const deletePurchaseOrder = createAsyncThunk(
  "purchaseOrders/deletePurchaseOrder",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete purchase order"));
    }
  },
);

export const updatePurchaseOrderStatus = createAsyncThunk(
  "purchaseOrders/updatePurchaseOrderStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`${BASE}/${id}/status`, {
        status,
      });
      return fromBackendOrder(data.data ?? data ?? { id, status });
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to update purchase order status"),
      );
    }
  },
);

export const convertPurchaseOrderToBill = createAsyncThunk(
  "purchaseOrders/convertPurchaseOrderToBill",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/convert-to-bill`);
      const raw = data?.data ?? data ?? {};
      const bill = raw.bill ?? raw;
      return {
        orderId: id,
        billId: bill?.id ?? raw.bill_id ?? null,
        bill,
        order: raw.purchase_order ? fromBackendOrder(raw.purchase_order) : null,
        message: data?.message || "Converted to bill",
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to convert purchase order to bill"),
      );
    }
  },
);

export const uploadPurchaseOrderAttachments = createAsyncThunk(
  "purchaseOrders/uploadPurchaseOrderAttachments",
  async ({ purchaseOrderId, files = [] }, { rejectWithValue }) => {
    try {
      const fd = new FormData();
      files.forEach((file) => {
        fd.append("attachments[]", file);
      });
      const { data } = await apiClient.post(
        `${BASE}/${purchaseOrderId}/attachments`,
        fd,
        { headers: { "Content-Type": "multipart/form-data" } },
      );
      const raw = data?.data ?? data;
      return {
        purchaseOrderId,
        attachments: Array.isArray(raw) ? raw : (raw?.attachments ?? [raw]),
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to upload attachments"));
    }
  },
);

export const deletePurchaseOrderAttachment = createAsyncThunk(
  "purchaseOrders/deletePurchaseOrderAttachment",
  async ({ purchaseOrderId, attachmentId }, { rejectWithValue }) => {
    try {
      await apiClient.delete(
        `${BASE}/${purchaseOrderId}/attachments/${attachmentId}`,
      );
      return { purchaseOrderId, attachmentId };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete attachment"));
    }
  },
);

export const exportPurchaseOrders = createAsyncThunk(
  "purchaseOrders/exportPurchaseOrders",
  async ({ format = "csv", ...params }, { rejectWithValue }) => {
    try {
      const endpoint =
        format === "pdf"
          ? `${BASE}/export/pdf`
          : format === "xlsx" || format === "excel"
            ? `${BASE}/export/excel`
            : `${BASE}/export/csv`;

      const res = await apiClient.get(endpoint, {
        params,
        responseType: "blob",
      });
      const dateStr = new Date().toISOString().split("T")[0];
      const ext =
        format === "pdf" ? "pdf" : format === "excel" ? "xlsx" : format;
      return {
        blob: res.data,
        filename: extractFilename(
          res.headers,
          `purchase_orders_${dateStr}.${ext}`,
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export purchase orders"),
      );
    }
  },
);

export const downloadPurchaseOrderImportTemplate = createAsyncThunk(
  "purchaseOrders/downloadPurchaseOrderImportTemplate",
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
          `purchase-orders-template.${format}`,
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to download import template"),
      );
    }
  },
);

export const importPurchaseOrders = createAsyncThunk(
  "purchaseOrders/importPurchaseOrders",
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
      return rejectWithValue(apiError(err, "Failed to import purchase orders"));
    }
  },
);

export const fetchPurchaseOrderNumberSettings = createAsyncThunk(
  "purchaseOrders/fetchPurchaseOrderNumberSettings",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/number-settings`);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch number settings"));
    }
  },
);

export const updatePurchaseOrderNumberSettings = createAsyncThunk(
  "purchaseOrders/updatePurchaseOrderNumberSettings",
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.put(`${BASE}/number-settings`, {
        auto_generate: toBool(payload.autoGenerate),
        prefix: payload.prefix ?? null,
        next_number: payload.nextNumber ?? null,
        restart_fiscal_year: toBool(payload.restartFiscalYear),
      });
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update number settings"));
    }
  },
);

export const fetchPurchaseOrderEmailPreview = createAsyncThunk(
  "purchaseOrders/fetchPurchaseOrderEmailPreview",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}/email-preview`);
      return data?.data ?? data ?? {};
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load email preview"));
    }
  },
);

export const sendPurchaseOrderEmail = createAsyncThunk(
  "purchaseOrders/sendPurchaseOrderEmail",
  async (
    {
      id,
      to,
      cc = [],
      subject,
      message,
      attachPdf = true,
      includeShareLink = true,
    },
    { rejectWithValue },
  ) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/send`, {
        to,
        cc,
        subject,
        message,
        attach_pdf: Boolean(attachPdf),
        include_share_link: Boolean(includeShareLink),
      });
      return {
        id,
        data: data?.data ?? data ?? {},
        message: data?.message || "Purchase order sent successfully.",
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to send purchase order"));
    }
  },
);

export const getOrCreatePurchaseOrderShareLink = createAsyncThunk(
  "purchaseOrders/getOrCreatePurchaseOrderShareLink",
  async (
    { id, regenerate = false, expiresInDays = 30, method = "post" },
    { rejectWithValue },
  ) => {
    try {
      const res =
        method === "get"
          ? await apiClient.get(`${BASE}/${id}/share`)
          : await apiClient.post(`${BASE}/${id}/share`, {
              regenerate: Boolean(regenerate),
              expires_in_days: Number(expiresInDays) || 30,
            });
      return {
        id,
        ...(res.data?.data ?? res.data ?? {}),
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to generate share link"));
    }
  },
);

export const deletePurchaseOrderShareLink = createAsyncThunk(
  "purchaseOrders/deletePurchaseOrderShareLink",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}/share`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete share link"));
    }
  },
);

/* ---------- slice ---------- */

const initialState = {
  orders: [],
  selectedOrder: null,
  pagination: { currentPage: 1, perPage: 25, total: 0, lastPage: 1 },
  summary: null,
  formOptions: {
    vendors: [],
    items: [],
    accounts: [],
    currencies: ["INR"],
    paymentTerms: [],
    shipmentPreferences: [],
    statuses: ["Draft", "Issued", "Received", "Cancelled"],
    taxTypes: ["TDS", "TCS"],
    nextPoNumber: "",
    defaultCurrency: "INR",
    defaultPaymentTerms: "Due on receipt",
    loaded: false,
  },
  numberSettings: null,
  loading: false,
  detailLoading: false,
  optionsLoading: false,
  submitting: false,
  converting: false,
  sending: false,
  emailPreviewLoading: false,
  sharing: false,
  exporting: false,
  importing: false,
  error: null,
};

const purchaseOrdersSlice = createSlice({
  name: "purchaseOrders",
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
      .addCase(fetchPurchaseOrders.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchPurchaseOrders.fulfilled, (s, a) => {
        s.loading = false;
        s.orders = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
        s.summary = a.payload.summary;
      })
      .addCase(fetchPurchaseOrders.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* form options */
    builder
      .addCase(fetchPurchaseOrderFormOptions.pending, (s) => {
        s.optionsLoading = true;
      })
      .addCase(fetchPurchaseOrderFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.formOptions = { ...a.payload, loaded: true };
      })
      .addCase(fetchPurchaseOrderFormOptions.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      });

    /* single */
    builder
      .addCase(fetchPurchaseOrderById.pending, (s) => {
        s.detailLoading = true;
        s.error = null;
      })
      .addCase(fetchPurchaseOrderById.fulfilled, (s, a) => {
        s.detailLoading = false;
        s.selectedOrder = a.payload || null;
        const idx = s.orders.findIndex((o) => o.id === a.payload?.id);
        if (idx !== -1) s.orders[idx] = a.payload;
      })
      .addCase(fetchPurchaseOrderById.rejected, (s, a) => {
        s.detailLoading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(addPurchaseOrder.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(addPurchaseOrder.fulfilled, (s, a) => {
        s.submitting = false;
        s.orders.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(addPurchaseOrder.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updatePurchaseOrder.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(updatePurchaseOrder.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.orders.findIndex((o) => o.id === a.payload.id);
        if (idx !== -1) s.orders[idx] = a.payload;
        if (s.selectedOrder?.id === a.payload.id) {
          s.selectedOrder = a.payload;
        }
      })
      .addCase(updatePurchaseOrder.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deletePurchaseOrder.pending, (s) => {
        s.submitting = true;
      })
      .addCase(deletePurchaseOrder.fulfilled, (s, a) => {
        s.submitting = false;
        s.orders = s.orders.filter((o) => o.id !== a.payload);
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (s.selectedOrder?.id === a.payload) s.selectedOrder = null;
      })
      .addCase(deletePurchaseOrder.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* status */
    builder
      .addCase(updatePurchaseOrderStatus.fulfilled, (s, a) => {
        const idx = s.orders.findIndex((o) => o.id === a.payload.id);
        if (idx !== -1) s.orders[idx] = { ...s.orders[idx], ...a.payload };
        if (s.selectedOrder?.id === a.payload.id) {
          s.selectedOrder = { ...s.selectedOrder, ...a.payload };
        }
      })
      .addCase(updatePurchaseOrderStatus.rejected, (s, a) => {
        s.error = a.payload;
      });

    /* convert to bill */
    builder
      .addCase(convertPurchaseOrderToBill.pending, (s) => {
        s.converting = true;
        s.error = null;
      })
      .addCase(convertPurchaseOrderToBill.fulfilled, (s, a) => {
        s.converting = false;
        if (a.payload.order) {
          const idx = s.orders.findIndex((o) => o.id === a.payload.orderId);
          if (idx !== -1) s.orders[idx] = a.payload.order;
          if (s.selectedOrder?.id === a.payload.orderId) {
            s.selectedOrder = a.payload.order;
          }
        }
      })
      .addCase(convertPurchaseOrderToBill.rejected, (s, a) => {
        s.converting = false;
        s.error = a.payload;
      });

    /* attachments */
    builder
      .addCase(uploadPurchaseOrderAttachments.fulfilled, (s, a) => {
        if (
          s.selectedOrder &&
          String(s.selectedOrder.id) === String(a.payload.purchaseOrderId)
        ) {
          s.selectedOrder.attachments = [
            ...(s.selectedOrder.attachments || []),
            ...(a.payload.attachments || []),
          ];
        }
      })
      .addCase(deletePurchaseOrderAttachment.fulfilled, (s, a) => {
        if (
          s.selectedOrder &&
          String(s.selectedOrder.id) === String(a.payload.purchaseOrderId)
        ) {
          s.selectedOrder.attachments = (
            s.selectedOrder.attachments || []
          ).filter((att) => att.id !== a.payload.attachmentId);
        }
      });

    /* export / import */
    builder
      .addCase(exportPurchaseOrders.pending, (s) => {
        s.exporting = true;
      })
      .addCase(exportPurchaseOrders.fulfilled, (s) => {
        s.exporting = false;
      })
      .addCase(exportPurchaseOrders.rejected, (s, a) => {
        s.exporting = false;
        s.error = a.payload;
      });

    builder
      .addCase(importPurchaseOrders.pending, (s) => {
        s.importing = true;
        s.error = null;
      })
      .addCase(importPurchaseOrders.fulfilled, (s) => {
        s.importing = false;
      })
      .addCase(importPurchaseOrders.rejected, (s, a) => {
        s.importing = false;
        s.error = a.payload;
      });

    builder.addCase(downloadPurchaseOrderImportTemplate.rejected, (s, a) => {
      s.error = a.payload;
    });

    /* number settings */
    builder
      .addCase(fetchPurchaseOrderNumberSettings.fulfilled, (s, a) => {
        s.numberSettings = a.payload;
      })
      .addCase(updatePurchaseOrderNumberSettings.fulfilled, (s, a) => {
        s.numberSettings = a.payload;
      });

    /* email preview & send */
    builder
      .addCase(fetchPurchaseOrderEmailPreview.pending, (s) => {
        s.emailPreviewLoading = true;
      })
      .addCase(fetchPurchaseOrderEmailPreview.fulfilled, (s) => {
        s.emailPreviewLoading = false;
      })
      .addCase(fetchPurchaseOrderEmailPreview.rejected, (s, a) => {
        s.emailPreviewLoading = false;
        s.error = a.payload;
      })
      .addCase(sendPurchaseOrderEmail.pending, (s) => {
        s.sending = true;
        s.error = null;
      })
      .addCase(sendPurchaseOrderEmail.fulfilled, (s, a) => {
        s.sending = false;
        const { id, data } = a.payload;
        const nextStatus = data?.status ? capitalize(data.status) : "Issued";
        const patch = {
          status: nextStatus,
          sentAt: data?.sent_at ?? new Date().toISOString(),
          ...(data?.share_url ? { shareUrl: data.share_url } : {}),
        };
        const idx = s.orders.findIndex((o) => String(o.id) === String(id));
        if (idx !== -1) s.orders[idx] = { ...s.orders[idx], ...patch };
        if (s.selectedOrder && String(s.selectedOrder.id) === String(id)) {
          s.selectedOrder = { ...s.selectedOrder, ...patch };
        }
      })
      .addCase(sendPurchaseOrderEmail.rejected, (s, a) => {
        s.sending = false;
        s.error = a.payload;
      });

    /* share link */
    builder
      .addCase(getOrCreatePurchaseOrderShareLink.pending, (s) => {
        s.sharing = true;
      })
      .addCase(getOrCreatePurchaseOrderShareLink.fulfilled, (s, a) => {
        s.sharing = false;
        const { id, share_url: shareUrl } = a.payload;
        if (shareUrl) {
          const idx = s.orders.findIndex((o) => String(o.id) === String(id));
          if (idx !== -1) s.orders[idx] = { ...s.orders[idx], shareUrl };
          if (s.selectedOrder && String(s.selectedOrder.id) === String(id)) {
            s.selectedOrder = { ...s.selectedOrder, shareUrl };
          }
        }
      })
      .addCase(getOrCreatePurchaseOrderShareLink.rejected, (s, a) => {
        s.sharing = false;
        s.error = a.payload;
      })
      .addCase(deletePurchaseOrderShareLink.pending, (s) => {
        s.sharing = true;
      })
      .addCase(deletePurchaseOrderShareLink.fulfilled, (s, a) => {
        s.sharing = false;
        const id = a.payload;
        const idx = s.orders.findIndex((o) => String(o.id) === String(id));
        if (idx !== -1) s.orders[idx] = { ...s.orders[idx], shareUrl: null };
        if (s.selectedOrder && String(s.selectedOrder.id) === String(id)) {
          s.selectedOrder = { ...s.selectedOrder, shareUrl: null };
        }
      })
      .addCase(deletePurchaseOrderShareLink.rejected, (s, a) => {
        s.sharing = false;
        s.error = a.payload;
      });
  },
});

export const { clearError, clearSelectedOrder } = purchaseOrdersSlice.actions;
export default purchaseOrdersSlice.reducer;
