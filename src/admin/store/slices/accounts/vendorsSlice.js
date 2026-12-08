// src/store/slices/accounts/vendorsSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

/* ---------- helpers ---------- */

const BASE = "/accounts/vendors";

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

// camelCase (form) → snake_case (API body)
const buildVendorPayload = (v) => {
  const displayName = v.displayName?.trim() || v.name?.trim() || null;
  const workPhone = v.workPhone || v.phone || null;
  return {
    salutation: v.salutation || null,
    first_name: v.firstName?.trim() || null,
    last_name: v.lastName?.trim() || null,
    company_name: v.companyName?.trim() || null,
    display_name: displayName,
    name: displayName,
    email: v.email || null,
    country: v.country || null,
    work_phone: workPhone,
    phone: workPhone,
    mobile: v.mobile || null,
    vendor_language: v.language || v.vendorLanguage || null,
    gstin_pan: v.gstinPan || v.pan || null,
    currency: v.currency || "INR",
    status: v.status || "active",
    opening_balance: Number(v.openingBalance) || 0,
    payment_terms: v.paymentTerms || null,
    remarks: v.remarks || null,
    attachment_document_id: v.attachment_document_id ?? null,
  };
};

// snake_case (API) → camelCase (UI). Safe for both wrapped/unwrapped payloads.
const fromBackendVendor = (v) => {
  if (!v) return v;
  const displayName = v.display_name ?? v.name ?? v.displayName ?? "";
  const workPhone = v.work_phone ?? v.phone ?? v.workPhone ?? "";
  return {
    ...v,
    salutation: v.salutation ?? "",
    firstName: v.first_name ?? v.firstName ?? "",
    lastName: v.last_name ?? v.lastName ?? "",
    displayName,
    name: displayName,
    companyName: v.company_name ?? v.companyName ?? "",
    email: v.email ?? "",
    workPhone,
    phone: workPhone,
    mobile: v.mobile ?? "",
    gstinPan: v.gstin_pan ?? v.gstinPan ?? "",
    pan: v.gstin_pan ?? v.pan ?? "",
    currency: v.currency ?? "INR",
    openingBalance: Number(v.opening_balance ?? v.openingBalance ?? 0),
    paymentTerms: v.payment_terms ?? v.paymentTerms ?? "",
    status: v.status ?? "active",
    remarks: v.remarks ?? "",
    country: v.country ?? "India",
    language: v.vendor_language ?? v.language ?? "English",
    createdAt: v.created_at ?? v.createdAt ?? null,
    updatedAt: v.updated_at ?? v.updatedAt ?? null,
  };
};

/* ---------- vendor thunks ---------- */

export const fetchVendors = createAsyncThunk(
  "vendors/fetchVendors",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get("/accounts/vendors", { params });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator)
        ? paginator
        : paginator?.data ?? [];
      return {
        list: list.map(fromBackendVendor),
        meta: {
          current_page: paginator?.current_page ?? 1,
          per_page: paginator?.per_page ?? list.length,
          total: paginator?.total ?? list.length,
          last_page: paginator?.last_page ?? 1,
        },
      };
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || err.message || "Failed to fetch vendors",
      );
    }
  },
);

export const fetchVendorsForPicker = createAsyncThunk(
  "vendors/fetchVendorsForPicker",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get("/accounts/vendors", {
        params: { per_page: 500, status: "active", ...params },
      });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator)
        ? paginator
        : paginator?.data ?? [];
      return list.map((v) => ({
        value: v.id,
        label: v.name ?? v.company_name ?? `Vendor #${v.id}`,
      }));
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || err.message || "Failed to fetch vendors",
      );
    }
  },
);

export const fetchVendorById = createAsyncThunk(
  "vendors/fetchVendorById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`/accounts/vendors/${id}`);
      return fromBackendVendor(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || err.message || "Failed to fetch vendor",
      );
    }
  },
);

export const createVendor = createAsyncThunk(
  "vendors/createVendor",
  async (vendorData, { rejectWithValue }) => {
    try {
      const payload = buildVendorPayload(vendorData);
      const { data } = await apiClient.post("/accounts/vendors", payload);
      return fromBackendVendor(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || err.message || "Failed to create vendor",
      );
    }
  },
);

export const updateVendor = createAsyncThunk(
  "vendors/updateVendor",
  async ({ id, ...vendorData }, { rejectWithValue }) => {
    try {
      const payload = buildVendorPayload(vendorData);
      const { data } = await apiClient.put(`/accounts/vendors/${id}`, payload);
      return fromBackendVendor(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || err.message || "Failed to update vendor",
      );
    }
  },
);

export const deleteVendor = createAsyncThunk(
  "vendors/deleteVendor",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to delete vendor"),
      );
    }
  },
);

export const patchVendor = createAsyncThunk(
  "vendors/patchVendor",
  async ({ id, ...fields }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.patch(`${BASE}/${id}`, fields);
      return fromBackendVendor(data.data ?? data);
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to update vendor"),
      );
    }
  },
);

export const fetchVendorFormOptions = createAsyncThunk(
  "vendors/fetchVendorFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const p = data.data ?? data;
      const toOpts = (arr = []) =>
        (arr || []).map((x) =>
          typeof x === "string"
            ? { value: x, label: x }
            : { value: x.value ?? x.id ?? x.code ?? x.name, label: x.label ?? x.name ?? "" }
        );
      return {
        salutations: toOpts(p.salutations),
        countries: toOpts(p.countries),
        currencies: toOpts(p.currencies),
        languages: toOpts(p.languages ?? p.vendor_languages),
        paymentTerms: toOpts(p.payment_terms),
        statuses: toOpts(p.statuses),
        defaultCurrency: p.default_currency ?? "INR",
        defaultPaymentTerms: p.default_payment_terms ?? "Due on receipt",
        loaded: true,
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to load vendor form options"),
      );
    }
  },
);

export const exportVendors = createAsyncThunk(
  "vendors/exportVendors",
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
      const ext =
        format === "pdf" ? "pdf" : format === "excel" ? "xlsx" : format;
      return {
        blob: res.data,
        filename: extractFilename(res.headers, `vendors_${dateStr}.${ext}`),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export vendors"),
      );
    }
  },
);

export const downloadVendorImportTemplate = createAsyncThunk(
  "vendors/downloadVendorImportTemplate",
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
          `vendors-template.${format}`,
        ),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to download import template"),
      );
    }
  },
);

export const importVendors = createAsyncThunk(
  "vendors/importVendors",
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
        apiError(err, "Failed to import vendors"),
      );
    }
  },
);

/* ---------- slice ---------- */

const initialState = {
  vendors: [],
  vendorOptions: [],
  selectedVendor: null,
  pagination: { currentPage: 1, perPage: 25, total: 0, lastPage: 1 },
  formOptions: {
    salutations: [],
    countries: [],
    currencies: [],
    languages: [],
    paymentTerms: [],
    statuses: [],
    defaultCurrency: "INR",
    defaultPaymentTerms: "Due on receipt",
    loaded: false,
  },
  loading: false,
  submitting: false,
  optionsLoading: false,
  exporting: false,
  importing: false,
  error: null,
};

const vendorsSlice = createSlice({
  name: "vendors",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearSelectedVendor: (state) => {
      state.selectedVendor = null;
    },
  },
  extraReducers: (builder) => {
    /* fetch list */
    builder
      .addCase(fetchVendors.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchVendors.fulfilled, (s, a) => {
        s.loading = false;
        s.vendors = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
      })
      .addCase(fetchVendors.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* picker fetch */
    builder
      .addCase(fetchVendorsForPicker.pending, (s) => {
        s.optionsLoading = true;
      })
      .addCase(fetchVendorsForPicker.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.vendorOptions = a.payload;
      })
      .addCase(fetchVendorsForPicker.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      });

    /* fetch one */
    builder
      .addCase(fetchVendorById.pending, (s) => {
        s.loading = true;
        s.error = null;
      })
      .addCase(fetchVendorById.fulfilled, (s, a) => {
        s.loading = false;
        s.selectedVendor = a.payload || null;
      })
      .addCase(fetchVendorById.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      });

    /* create */
    builder
      .addCase(createVendor.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(createVendor.fulfilled, (s, a) => {
        s.submitting = false;
        s.vendors.unshift(a.payload);
        s.pagination.total += 1;
        s.vendorOptions.push({
          value: a.payload.id,
          label: a.payload.name ?? `Vendor #${a.payload.id}`,
        });
      })
      .addCase(createVendor.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* update */
    builder
      .addCase(updateVendor.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(updateVendor.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.vendors.findIndex((v) => v.id === a.payload.id);
        if (idx !== -1) s.vendors[idx] = a.payload;
        if (s.selectedVendor?.id === a.payload.id) s.selectedVendor = a.payload;

        const oIdx = s.vendorOptions.findIndex((o) => o.value === a.payload.id);
        if (oIdx !== -1) {
          s.vendorOptions[oIdx] = {
            value: a.payload.id,
            label: a.payload.name ?? `Vendor #${a.payload.id}`,
          };
        }
      })
      .addCase(updateVendor.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* delete */
    builder
      .addCase(deleteVendor.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(deleteVendor.fulfilled, (s, a) => {
        s.submitting = false;
        s.vendors = s.vendors.filter((v) => v.id !== a.payload);
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (s.selectedVendor?.id === a.payload) s.selectedVendor = null;
        s.vendorOptions = s.vendorOptions.filter((o) => o.value !== a.payload);
      })
      .addCase(deleteVendor.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* patch */
    builder
      .addCase(patchVendor.pending, (s) => {
        s.submitting = true;
        s.error = null;
      })
      .addCase(patchVendor.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.vendors.findIndex((v) => v.id === a.payload.id);
        if (idx !== -1) s.vendors[idx] = a.payload;
        if (s.selectedVendor?.id === a.payload.id) s.selectedVendor = a.payload;
      })
      .addCase(patchVendor.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      });

    /* form options */
    builder
      .addCase(fetchVendorFormOptions.pending, (s) => {
        s.optionsLoading = true;
      })
      .addCase(fetchVendorFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.formOptions = { ...a.payload, loaded: true };
      })
      .addCase(fetchVendorFormOptions.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      });

    /* export / import */
    builder
      .addCase(exportVendors.pending, (s) => {
        s.exporting = true;
      })
      .addCase(exportVendors.fulfilled, (s) => {
        s.exporting = false;
      })
      .addCase(exportVendors.rejected, (s, a) => {
        s.exporting = false;
        s.error = a.payload;
      });

    builder
      .addCase(importVendors.pending, (s) => {
        s.importing = true;
        s.error = null;
      })
      .addCase(importVendors.fulfilled, (s) => {
        s.importing = false;
      })
      .addCase(importVendors.rejected, (s, a) => {
        s.importing = false;
        s.error = a.payload;
      });

    builder.addCase(downloadVendorImportTemplate.rejected, (s, a) => {
      s.error = a.payload;
    });
  },
});

export const { clearError, clearSelectedVendor } = vendorsSlice.actions;
export default vendorsSlice.reducer;