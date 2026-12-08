import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

const BASE = "/accounts/manual-journals";

/* ---------- helpers ---------- */

const apiError = (err, fallback) => {
  const data = err.response?.data;
  const firstFieldError = data?.errors && Object.values(data.errors).flat()[0];
  return firstFieldError || data?.message || err.message || fallback;
};

const apiErrorPayload = (err, fallback) => {
  const data = err.response?.data;
  return {
    message: apiError(err, fallback),
    errors: data?.errors || {},
  };
};

const toBool = (val) => {
  if (typeof val === "string") {
    const normalized = val.trim().toLowerCase();
    return normalized !== "" && normalized !== "0" && normalized !== "false" && normalized !== "null";
  }
  return Boolean(val);
};

const normalizeStatus = (status) => {
  const s = String(status || "draft").trim().toLowerCase();
  if (s === "published") return "Published";
  if (s === "reversed") return "Reversed";
  return "Draft";
};

const fromBackendLine = (line, idx = 0) => {
  if (!line) return null;
  return {
    id: line.id ?? `line-${idx}-${Date.now()}`,
    accountId: line.account_id ?? line.account?.id ?? line.accountId ?? "",
    account:
      line.account_name ??
      line.account?.name ??
      line.account?.account_name ??
      (typeof line.account === "string" ? line.account : ""),
    description: line.description ?? "",
    contactId: line.contact_id ?? line.contact?.id ?? line.contactId ?? "",
    contactType: line.contact_type ?? line.contact?.type ?? line.contactType ?? "",
    contact:
      line.contact_name ??
      line.contact?.name ??
      line.contact?.display_name ??
      (typeof line.contact === "string" ? line.contact : ""),
    debit: Number(line.debit ?? line.debits ?? 0),
    credit: Number(line.credit ?? line.credits ?? 0),
  };
};

const fromBackendAttachment = (att) => {
  if (!att) return null;
  return {
    id: att.id,
    name: att.file_name ?? att.original_name ?? att.name ?? att.filename ?? "Attachment",
    size: Number(att.file_size ?? att.size ?? 0),
    mimeType: att.mime_type ?? att.mimeType ?? "",
    url: att.url ?? att.download_url ?? null,
    createdAt: att.created_at ?? null,
  };
};

const fromBackendActivityLog = (log, idx = 0) => {
  if (!log) return null;
  return {
    id: log.id ?? `log-${idx}`,
    action: log.action ?? log.event ?? log.type ?? "Updated",
    description: log.description ?? log.message ?? log.details ?? "",
    user:
      log.user_name ??
      log.causer_name ??
      log.user?.name ??
      log.causer?.name ??
      log.performed_by ??
      "System",
    createdAt: log.created_at ?? log.timestamp ?? null,
  };
};

const fromBackendJournal = (j) => {
  if (!j) return null;
  const lines = Array.isArray(j.lines)
    ? j.lines.map(fromBackendLine).filter(Boolean)
    : Array.isArray(j.entries)
      ? j.entries.map(fromBackendLine).filter(Boolean)
      : [];

  const computedDebit = lines.reduce((sum, l) => sum + (Number(l.debit) || 0), 0);
  const total = Number(j.total_amount ?? j.total ?? j.amount ?? j.total_debit ?? computedDebit);

  return {
    id: j.id,
    journalNumber: j.journal_number ?? j.journalNumber ?? String(j.id ?? ""),
    date: (j.journal_date ?? j.date ?? "").slice(0, 10),
    reverseDate: (j.reverse_date ?? j.reverseDate ?? "").slice(0, 10),
    publishReverseOnly: toBool(j.publish_reverse_only ?? j.publishReverseOnly),
    referenceNumber: j.reference_number ?? j.referenceNumber ?? "",
    notes: j.notes ?? "",
    reportingMethod: j.reporting_method ?? j.reportingMethod ?? "Accrual and Cash",
    currency: j.currency ?? j.currency_code ?? "INR",
    exchangeRate: Number(j.exchange_rate ?? j.exchangeRate ?? 1),
    status: normalizeStatus(j.status),
    statusRaw: String(j.status || "draft").toLowerCase(),
    total,
    totalDebit: Number(j.total_debit ?? computedDebit ?? total),
    totalCredit: Number(j.total_credit ?? total),
    lines,
    attachments: Array.isArray(j.attachments)
      ? j.attachments.map(fromBackendAttachment).filter(Boolean)
      : [],
    activityLogs: Array.isArray(j.activity_logs)
      ? j.activity_logs.map(fromBackendActivityLog).filter(Boolean)
      : [],
    reverseJournal: j.reverse_journal
      ? {
          id: j.reverse_journal.id,
          journalNumber:
            j.reverse_journal.journal_number ??
            j.reverse_journal.journalNumber ??
            String(j.reverse_journal.id),
          date: (j.reverse_journal.journal_date ?? j.reverse_journal.date ?? "").slice(0, 10),
          status: normalizeStatus(j.reverse_journal.status),
        }
      : j.reversed_from
        ? {
            id: j.reversed_from.id,
            journalNumber:
              j.reversed_from.journal_number ??
              j.reversed_from.journalNumber ??
              String(j.reversed_from.id),
            date: (j.reversed_from.journal_date ?? j.reversed_from.date ?? "").slice(0, 10),
            status: normalizeStatus(j.reversed_from.status),
          }
        : null,
    reverseJournalId: j.reverse_journal_id ?? j.reversed_from_id ?? null,
    createdAt: j.created_at ?? null,
    updatedAt: j.updated_at ?? null,
  };
};

const toBackendPayload = (formData, statusOverride) => {
  const status = (statusOverride || formData.status || "published").toLowerCase();
  return {
    journal_date: formData.date,
    reverse_date: formData.reverseDate || null,
    publish_reverse_only: Boolean(formData.publishReverseOnly),
    journal_number: formData.journalNumber?.trim() || null,
    reference_number: formData.referenceNumber?.trim() || null,
    notes: formData.notes?.trim() || "",
    reporting_method: formData.reportingMethod || "Accrual and Cash",
    currency: formData.currency || "INR",
    status,
    lines: (formData.lines || []).map((line) => ({
      ...(line.id && !String(line.id).startsWith("line-") && !Number.isNaN(Number(line.id))
        ? { id: Number(line.id) }
        : {}),
      account_id: line.accountId ? Number(line.accountId) : line.accountId || null,
      description: line.description?.trim() || null,
      contact_id: line.contactId ? Number(line.contactId) : line.contactId || null,
      ...(line.contactType ? { contact_type: line.contactType } : {}),
      debit: Number(line.debit) || 0,
      credit: Number(line.credit) || 0,
    })),
  };
};

const extractListAndPagination = (body) => {
  const root =
    body?.data && !Array.isArray(body.data) && typeof body.data === "object"
      ? body.data
      : body;

  const rawList = Array.isArray(root)
    ? root
    : Array.isArray(root?.journals)
      ? root.journals
      : Array.isArray(root?.data)
        ? root.data
        : [];

  const meta = root?.pagination || root?.meta || root || {};
  const pagination = {
    currentPage: Number(meta.current_page ?? 1),
    lastPage: Number(meta.last_page ?? 1),
    total: Number(meta.total ?? rawList.length),
    perPage: Number(meta.per_page ?? (rawList.length || 25)),
  };

  const summary = root?.summary ?? body?.summary ?? root?.stats ?? body?.stats ?? null;

  return {
    journals: rawList.map(fromBackendJournal).filter(Boolean),
    pagination,
    summary,
  };
};

/* ---------- thunks ---------- */

// 1. GET /accounts/manual-journals
export const fetchJournals = createAsyncThunk(
  "manualJournals/fetchJournals",
  async (params = {}, { rejectWithValue }) => {
    const cleanParams = Object.fromEntries(
      Object.entries(params).filter(
        ([, v]) => v !== "" && v !== null && v !== undefined && v !== "all"
      )
    );
    try {
      const { data } = await apiClient.get(BASE, { params: cleanParams });
      return extractListAndPagination(data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch manual journals"));
    }
  }
);

// 2. GET /accounts/manual-journals/form-options
export const fetchJournalFormOptions = createAsyncThunk(
  "manualJournals/fetchJournalFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const payload = data?.data ?? data ?? {};

      const rawAccounts = payload.accounts ?? [];
      const accounts = rawAccounts.map((a) => ({
        id: a.id,
        name: a.name ?? a.account_name ?? "",
        code: a.code ?? a.account_code ?? "",
        type: a.type ?? a.account_type ?? "",
        category: a.category ?? a.account_category ?? "",
      }));

      // Contacts may come as flat array or { customers: [], vendors: [] }
      let contacts = [];
      if (Array.isArray(payload.contacts)) {
        contacts = payload.contacts.map((c) => ({
          id: c.id,
          name: c.name ?? c.display_name ?? c.company_name ?? "",
          type: c.type ?? c.contact_type ?? "",
        }));
      } else if (payload.contacts && typeof payload.contacts === "object") {
        const customers = (payload.contacts.customers ?? []).map((c) => ({
          id: c.id,
          name: c.name ?? c.display_name ?? c.company_name ?? "",
          type: c.type ?? "customer",
        }));
        const vendors = (payload.contacts.vendors ?? []).map((v) => ({
          id: v.id,
          name: v.name ?? v.display_name ?? v.company_name ?? "",
          type: v.type ?? "vendor",
        }));
        contacts = [...customers, ...vendors];
      }

      const rawCurrencies = payload.currencies ?? [];
      const currencies = rawCurrencies.map((c) =>
        typeof c === "string"
          ? { code: c, name: c, rate: 1 }
          : {
              code: c.code ?? c.currency_code ?? c.id ?? "",
              name: c.name ?? c.label ?? c.code ?? "",
              symbol: c.symbol ?? "",
              rate: Number(c.rate ?? c.exchange_rate ?? 1),
            }
      );

      const reportingMethods = payload.reporting_methods ??
        payload.reportingMethods ?? ["Accrual and Cash", "Accrual Only", "Cash Only"];

      return {
        accounts,
        contacts,
        currencies,
        reportingMethods,
        nextJournalNumber:
          payload.next_journal_number ?? payload.nextJournalNumber ?? "",
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load journal form options"));
    }
  }
);

// 3. GET /accounts/manual-journals/number-settings
export const fetchNumberSettings = createAsyncThunk(
  "manualJournals/fetchNumberSettings",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/number-settings`);
      const payload = data?.data ?? data ?? {};
      return {
        prefix: payload.prefix ?? "",
        nextNumber: String(payload.next_number ?? payload.nextNumber ?? "1"),
        autoGenerate: toBool(payload.auto_generate ?? payload.autoGenerate ?? true),
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load journal number settings"));
    }
  }
);

// 4. PUT /accounts/manual-journals/number-settings
export const updateNumberSettings = createAsyncThunk(
  "manualJournals/updateNumberSettings",
  async (settings, { rejectWithValue }) => {
    const payload = {
      prefix: settings.prefix ?? "",
      next_number: settings.nextNumber ?? settings.next_number ?? "1",
      auto_generate: Boolean(settings.autoGenerate ?? settings.auto_generate),
    };
    try {
      const { data } = await apiClient.put(`${BASE}/number-settings`, payload);
      const res = data?.data ?? data ?? payload;
      return {
        prefix: res.prefix ?? payload.prefix,
        nextNumber: String(res.next_number ?? res.nextNumber ?? payload.next_number),
        autoGenerate: toBool(res.auto_generate ?? res.autoGenerate ?? payload.auto_generate),
      };
    } catch (err) {
      return rejectWithValue(apiErrorPayload(err, "Failed to update number settings"));
    }
  }
);

// 5. POST /accounts/manual-journals
export const createJournal = createAsyncThunk(
  "manualJournals/createJournal",
  async ({ formData, status = "published" }, { rejectWithValue }) => {
    const payload = toBackendPayload(formData, status);
    try {
      const { data } = await apiClient.post(BASE, payload);
      const raw = data?.data?.journal ?? data?.data ?? data?.journal ?? data;
      return fromBackendJournal(raw);
    } catch (err) {
      return rejectWithValue(apiErrorPayload(err, "Failed to create manual journal"));
    }
  }
);

// Alias kept for backward compatibility
export const addJournal = createJournal;

// 6. GET /accounts/manual-journals/{manualJournal}
export const fetchJournalById = createAsyncThunk(
  "manualJournals/fetchJournalById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      const raw = data?.data?.journal ?? data?.data ?? data?.journal ?? data;
      return fromBackendJournal(raw);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load journal details"));
    }
  }
);

// 7. PUT /accounts/manual-journals/{manualJournal}
export const updateJournal = createAsyncThunk(
  "manualJournals/updateJournal",
  async ({ id, formData, status }, { rejectWithValue }) => {
    const payload = toBackendPayload(formData, status);
    try {
      const { data } = await apiClient.put(`${BASE}/${id}`, payload);
      const raw = data?.data?.journal ?? data?.data ?? data?.journal ?? data;
      return fromBackendJournal(raw);
    } catch (err) {
      return rejectWithValue(apiErrorPayload(err, "Failed to update manual journal"));
    }
  }
);

// 8. DELETE /accounts/manual-journals/{manualJournal}
export const deleteJournal = createAsyncThunk(
  "manualJournals/deleteJournal",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete manual journal"));
    }
  }
);

// 9. POST /accounts/manual-journals/{manualJournal}/publish
export const publishJournal = createAsyncThunk(
  "manualJournals/publishJournal",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/publish`);
      const raw = data?.data?.journal ?? data?.data ?? data?.journal ?? data;
      return raw?.id ? fromBackendJournal(raw) : { id, status: "Published", statusRaw: "published" };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to publish journal"));
    }
  }
);

// 10. POST /accounts/manual-journals/{manualJournal}/unpublish
export const unpublishJournal = createAsyncThunk(
  "manualJournals/unpublishJournal",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/unpublish`);
      const raw = data?.data?.journal ?? data?.data ?? data?.journal ?? data;
      return raw?.id ? fromBackendJournal(raw) : { id, status: "Draft", statusRaw: "draft" };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to unpublish journal"));
    }
  }
);

// 11. POST /accounts/manual-journals/{manualJournal}/duplicate
export const duplicateJournal = createAsyncThunk(
  "manualJournals/duplicateJournal",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/duplicate`);
      const raw = data?.data?.journal ?? data?.data ?? data?.journal ?? data;
      return fromBackendJournal(raw);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to duplicate journal"));
    }
  }
);

// 12. POST /accounts/manual-journals/{manualJournal}/reverse
export const reverseJournal = createAsyncThunk(
  "manualJournals/reverseJournal",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/reverse`);
      const raw = data?.data?.journal ?? data?.data ?? data?.journal ?? data;
      return fromBackendJournal(raw);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to create reversing journal"));
    }
  }
);

// 13. GET /accounts/manual-journals/{manualJournal}/activity-logs
export const fetchActivityLogs = createAsyncThunk(
  "manualJournals/fetchActivityLogs",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}/activity-logs`);
      const raw = data?.data ?? data?.logs ?? data?.activity_logs ?? data ?? [];
      const logs = Array.isArray(raw) ? raw.map(fromBackendActivityLog).filter(Boolean) : [];
      return { id, logs };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to load activity logs"));
    }
  }
);

// 14. POST /accounts/manual-journals/{manualJournal}/attachments
export const uploadAttachments = createAsyncThunk(
  "manualJournals/uploadAttachments",
  async ({ id, files }, { rejectWithValue }) => {
    const formData = new FormData();
    files.forEach((file) => {
      formData.append("attachments[]", file);
    });
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/attachments`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const raw = data?.data ?? data?.attachments ?? data;
      const attachments = Array.isArray(raw)
        ? raw.map(fromBackendAttachment).filter(Boolean)
        : raw?.attachments
          ? raw.attachments.map(fromBackendAttachment).filter(Boolean)
          : [];
      return { id, attachments };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to upload attachments"));
    }
  }
);

// 15. GET /accounts/manual-journals/{manualJournal}/attachments/{attachment}/download
export const downloadAttachment = createAsyncThunk(
  "manualJournals/downloadAttachment",
  async ({ id, attachmentId, fileName }, { rejectWithValue }) => {
    try {
      const response = await apiClient.get(
        `${BASE}/${id}/attachments/${attachmentId}/download`,
        { responseType: "blob" }
      );
      const blob = new Blob([response.data]);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", fileName || `attachment-${attachmentId}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      return attachmentId;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to download attachment"));
    }
  }
);

// 16. DELETE /accounts/manual-journals/{manualJournal}/attachments/{attachment}
export const deleteAttachment = createAsyncThunk(
  "manualJournals/deleteAttachment",
  async ({ id, attachmentId }, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}/attachments/${attachmentId}`);
      return { id, attachmentId };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete attachment"));
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  journals: [],
  pagination: {
    currentPage: 1,
    lastPage: 1,
    total: 0,
    perPage: 25,
  },
  summary: null,
  formOptions: {
    accounts: [],
    contacts: [],
    currencies: [],
    reportingMethods: ["Accrual and Cash", "Accrual Only", "Cash Only"],
    nextJournalNumber: "",
  },
  numberSettings: {
    prefix: "",
    nextNumber: "1",
    autoGenerate: true,
  },
  selectedJournal: null,
  activityLogs: [],
  loading: false,
  loadingOptions: false,
  loadingDetail: false,
  loadingLogs: false,
  submitting: false,
  actionLoading: false,
  uploadingAttachments: false,
  error: null,
  fieldErrors: {},
};

const upsertJournalInList = (journals, updated) => {
  if (!updated?.id) return journals;
  const idx = journals.findIndex((j) => String(j.id) === String(updated.id));
  if (idx === -1) return [updated, ...journals];
  const next = [...journals];
  next[idx] = { ...next[idx], ...updated };
  return next;
};

const manualJournalsSlice = createSlice({
  name: "manualJournals",
  initialState,
  reducers: {
    clearSelectedJournal: (state) => {
      state.selectedJournal = null;
      state.activityLogs = [];
    },
    clearJournalErrors: (state) => {
      state.error = null;
      state.fieldErrors = {};
    },
  },
  extraReducers: (builder) => {
    builder
      // fetchJournals
      .addCase(fetchJournals.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchJournals.fulfilled, (state, action) => {
        state.loading = false;
        state.journals = action.payload.journals;
        state.pagination = action.payload.pagination;
        state.summary = action.payload.summary;
      })
      .addCase(fetchJournals.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // fetchJournalFormOptions
      .addCase(fetchJournalFormOptions.pending, (state) => {
        state.loadingOptions = true;
      })
      .addCase(fetchJournalFormOptions.fulfilled, (state, action) => {
        state.loadingOptions = false;
        state.formOptions = action.payload;
      })
      .addCase(fetchJournalFormOptions.rejected, (state, action) => {
        state.loadingOptions = false;
        state.error = action.payload;
      })

      // fetchNumberSettings & updateNumberSettings
      .addCase(fetchNumberSettings.fulfilled, (state, action) => {
        state.numberSettings = action.payload;
      })
      .addCase(updateNumberSettings.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(updateNumberSettings.fulfilled, (state, action) => {
        state.submitting = false;
        state.numberSettings = action.payload;
      })
      .addCase(updateNumberSettings.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload?.message || action.payload;
      })

      // fetchJournalById
      .addCase(fetchJournalById.pending, (state) => {
        state.loadingDetail = true;
        state.error = null;
      })
      .addCase(fetchJournalById.fulfilled, (state, action) => {
        state.loadingDetail = false;
        state.selectedJournal = action.payload;
        if (action.payload?.activityLogs?.length) {
          state.activityLogs = action.payload.activityLogs;
        }
        state.journals = upsertJournalInList(state.journals, action.payload);
      })
      .addCase(fetchJournalById.rejected, (state, action) => {
        state.loadingDetail = false;
        state.error = action.payload;
      })

      // createJournal
      .addCase(createJournal.pending, (state) => {
        state.submitting = true;
        state.error = null;
        state.fieldErrors = {};
      })
      .addCase(createJournal.fulfilled, (state, action) => {
        state.submitting = false;
        if (action.payload) {
          state.journals = upsertJournalInList(state.journals, action.payload);
        }
      })
      .addCase(createJournal.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload?.message || action.payload;
        state.fieldErrors = action.payload?.errors || {};
      })

      // updateJournal
      .addCase(updateJournal.pending, (state) => {
        state.submitting = true;
        state.error = null;
        state.fieldErrors = {};
      })
      .addCase(updateJournal.fulfilled, (state, action) => {
        state.submitting = false;
        if (action.payload) {
          state.journals = upsertJournalInList(state.journals, action.payload);
          if (String(state.selectedJournal?.id) === String(action.payload.id)) {
            state.selectedJournal = action.payload;
          }
        }
      })
      .addCase(updateJournal.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload?.message || action.payload;
        state.fieldErrors = action.payload?.errors || {};
      })

      // deleteJournal
      .addCase(deleteJournal.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(deleteJournal.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.journals = state.journals.filter((j) => String(j.id) !== String(action.payload));
        if (String(state.selectedJournal?.id) === String(action.payload)) {
          state.selectedJournal = null;
        }
      })
      .addCase(deleteJournal.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      // publishJournal & unpublishJournal
      .addCase(publishJournal.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(publishJournal.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.journals = upsertJournalInList(state.journals, action.payload);
        if (String(state.selectedJournal?.id) === String(action.payload?.id)) {
          state.selectedJournal = { ...state.selectedJournal, ...action.payload };
        }
      })
      .addCase(publishJournal.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })
      .addCase(unpublishJournal.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(unpublishJournal.fulfilled, (state, action) => {
        state.actionLoading = false;
        state.journals = upsertJournalInList(state.journals, action.payload);
        if (String(state.selectedJournal?.id) === String(action.payload?.id)) {
          state.selectedJournal = { ...state.selectedJournal, ...action.payload };
        }
      })
      .addCase(unpublishJournal.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      // duplicateJournal & reverseJournal
      .addCase(duplicateJournal.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(duplicateJournal.fulfilled, (state, action) => {
        state.actionLoading = false;
        if (action.payload) {
          state.journals = upsertJournalInList(state.journals, action.payload);
        }
      })
      .addCase(duplicateJournal.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })
      .addCase(reverseJournal.pending, (state) => {
        state.actionLoading = true;
        state.error = null;
      })
      .addCase(reverseJournal.fulfilled, (state, action) => {
        state.actionLoading = false;
        if (action.payload) {
          state.journals = upsertJournalInList(state.journals, action.payload);
        }
      })
      .addCase(reverseJournal.rejected, (state, action) => {
        state.actionLoading = false;
        state.error = action.payload;
      })

      // fetchActivityLogs
      .addCase(fetchActivityLogs.pending, (state) => {
        state.loadingLogs = true;
      })
      .addCase(fetchActivityLogs.fulfilled, (state, action) => {
        state.loadingLogs = false;
        state.activityLogs = action.payload.logs;
      })
      .addCase(fetchActivityLogs.rejected, (state) => {
        state.loadingLogs = false;
      })

      // uploadAttachments & deleteAttachment
      .addCase(uploadAttachments.pending, (state) => {
        state.uploadingAttachments = true;
        state.error = null;
      })
      .addCase(uploadAttachments.fulfilled, (state, action) => {
        state.uploadingAttachments = false;
        if (
          action.payload?.attachments?.length &&
          String(state.selectedJournal?.id) === String(action.payload.id)
        ) {
          state.selectedJournal.attachments = action.payload.attachments;
        }
      })
      .addCase(uploadAttachments.rejected, (state, action) => {
        state.uploadingAttachments = false;
        state.error = action.payload;
      })
      .addCase(deleteAttachment.fulfilled, (state, action) => {
        if (String(state.selectedJournal?.id) === String(action.payload.id)) {
          state.selectedJournal.attachments = (state.selectedJournal.attachments || []).filter(
            (a) => String(a.id) !== String(action.payload.attachmentId)
          );
        }
      });
  },
});

export const { clearSelectedJournal, clearJournalErrors } = manualJournalsSlice.actions;
export default manualJournalsSlice.reducer;
