import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

const BASE = "/accounts/timesheets";

/* ---------- helpers ---------- */

const toDate = (v) => (v ? String(v).slice(0, 10) : "");

const formatHours = (hoursVal, minutesVal) => {
  if (typeof hoursVal === "string" && hoursVal.includes(":")) {
    return hoursVal;
  }
  if (hoursVal !== undefined && hoursVal !== null && hoursVal !== "") {
    const num = Number(hoursVal);
    if (!Number.isNaN(num)) {
      const wholeH = Math.floor(num);
      const mins = Math.round((num - wholeH) * 60);
      return `${String(wholeH).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
    }
  }
  if (minutesVal !== undefined && minutesVal !== null) {
    const total = Number(minutesVal) || 0;
    const h = Math.floor(total / 60);
    const m = total % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }
  return "00:00";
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
  const match = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i);
  if (match && match[1]) {
    return match[1].replace(/['"]/g, "").trim();
  }
  return fallback;
};

/* ---- camelCase formData -> snake_case payload ---- */

const buildTimesheetPayload = (d) => ({
  date: d.date || null,
  project_id: d.projectId ? Number(d.projectId) || d.projectId : null,
  task_id: d.taskId ? Number(d.taskId) || d.taskId : null,
  user_id: d.userId ? Number(d.userId) || d.userId : null,
  time_spent: d.timeSpent ?? d.hours ?? "00:00",
  billable: Boolean(d.billable),
  status: d.status || "Unbilled",
  notes: d.notes?.trim() || null,
});

/* ---- snake_case -> camelCase (UI shape) ---- */

const fromBackendComment = (c, idx = 0) => ({
  id: c?.id ?? `comment-${idx}`,
  body: c?.body ?? c?.comment ?? c?.content ?? c?.message ?? "",
  userId: c?.user_id ?? c?.user?.id ?? null,
  userName:
    c?.user?.name ??
    c?.user_name ??
    c?.author?.name ??
    c?.created_by_name ??
    "User",
  createdAt: c?.created_at ?? c?.createdAt ?? "",
});

const fromBackendTimesheet = (t, idx = 0) => {
  if (!t) return t;
  const comments = Array.isArray(t.comments)
    ? t.comments.map(fromBackendComment)
    : [];
  const rawStatus =
    t.status ?? (t.is_billed || t.billed ? "Billed" : "Unbilled");

  return {
    id: t.id ?? `ts-${idx}`,
    date: toDate(t.date ?? t.log_date ?? t.logged_date ?? t.created_at),
    projectId: t.project_id ?? t.project?.id ?? null,
    projectName:
      t.project?.name ??
      t.project?.project_name ??
      t.project_name ??
      t.projectName ??
      "",
    customerId:
      t.customer_id ?? t.customer?.id ?? t.project?.customer_id ?? null,
    customerName:
      t.customer?.display_name ??
      t.customer?.company_name ??
      t.customer?.name ??
      t.project?.customer?.display_name ??
      t.project?.customer_name ??
      t.customer_name ??
      t.customerName ??
      "",
    taskId: t.task_id ?? t.task?.id ?? null,
    taskName:
      t.task?.task_name ?? t.task?.name ?? t.task?.title ?? t.task_name ?? t.taskName ?? "",
    userId: t.user_id ?? t.user?.id ?? null,
    userName:
      t.user?.name ??
      t.employee?.name ??
      t.user_name ??
      t.userName ??
      "",
    hours: formatHours(
      t.hours ?? t.time_spent ?? t.duration ?? t.formatted_hours,
      t.minutes ?? t.duration_minutes
    ),
    billable: Boolean(t.is_billable ?? t.billable ?? false),
    status: rawStatus
      ? String(rawStatus).charAt(0).toUpperCase() + String(rawStatus).slice(1)
      : "Unbilled",
    notes: t.notes ?? t.description ?? "",
    comments,
    commentsCount: Number(t.comments_count ?? comments.length),
    createdAt: t.created_at ?? null,
    updatedAt: t.updated_at ?? null,
  };
};

/* ---------- thunks ---------- */

export const fetchTimesheets = createAsyncThunk(
  "timesheets/fetchTimesheets",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, { params });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator)
        ? paginator
        : paginator?.data ?? [];
      return {
        list: list.map(fromBackendTimesheet),
        meta: {
          current_page: paginator?.current_page ?? 1,
          per_page: paginator?.per_page ?? (list.length || 15),
          total: paginator?.total ?? list.length,
          last_page: paginator?.last_page ?? 1,
        },
        summary: data?.summary ?? null,
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch timesheets"));
    }
  }
);

export const fetchTimesheetById = createAsyncThunk(
  "timesheets/fetchTimesheetById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      const item = data?.data ?? data;
      return fromBackendTimesheet(item);
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to fetch timesheet details")
      );
    }
  }
);

export const createTimesheet = createAsyncThunk(
  "timesheets/createTimesheet",
  async (formData, { rejectWithValue }) => {
    try {
      const payload = buildTimesheetPayload(formData);
      const { data } = await apiClient.post(BASE, payload);
      const item = data?.data ?? data;
      return fromBackendTimesheet(item);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to create log entry"));
    }
  }
);

export const addTimesheet = createTimesheet;

export const updateTimesheet = createAsyncThunk(
  "timesheets/updateTimesheet",
  async ({ id, formData }, { rejectWithValue }) => {
    try {
      const payload = buildTimesheetPayload(formData);
      const { data } = await apiClient.put(`${BASE}/${id}`, payload);
      const item = data?.data ?? data;
      return fromBackendTimesheet(item);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update log entry"));
    }
  }
);

export const deleteTimesheet = createAsyncThunk(
  "timesheets/deleteTimesheet",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete log entry"));
    }
  }
);

export const fetchTimesheetFormOptions = createAsyncThunk(
  "timesheets/fetchTimesheetFormOptions",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`, { params });
      const opts = data?.data ?? data ?? {};
      const projects = Array.isArray(opts.projects) ? opts.projects : [];

      const topLevelTasks = Array.isArray(opts.tasks) ? opts.tasks : [];
      const projectTasks = projects.flatMap((p) =>
        Array.isArray(p.tasks)
          ? p.tasks.map((t) => ({
              ...t,
              project_id: t.project_id ?? p.id,
            }))
          : []
      );
      const tasks = topLevelTasks.length > 0 ? topLevelTasks : projectTasks;

      return {
        projects,
        tasks,
        users: Array.isArray(opts.users)
          ? opts.users
          : Array.isArray(opts.employees)
            ? opts.employees
            : [],
        statuses: Array.isArray(opts.statuses) ? opts.statuses : [],
      };
    } catch (err) {
      return rejectWithValue(
        apiError(err, "Failed to load timesheet form options")
      );
    }
  }
);

export const addTimesheetComment = createAsyncThunk(
  "timesheets/addTimesheetComment",
  async ({ timesheetId, body }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(
        `${BASE}/${timesheetId}/comments`,
        { body, comment: body }
      );
      const item = data?.data ?? data;
      return {
        timesheetId,
        comment: fromBackendComment(item),
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to add comment"));
    }
  }
);

export const deleteTimesheetComment = createAsyncThunk(
  "timesheets/deleteTimesheetComment",
  async ({ timesheetId, commentId }, { rejectWithValue }) => {
    try {
      await apiClient.delete(
        `${BASE}/${timesheetId}/comments/${commentId}`
      );
      return { timesheetId, commentId };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete comment"));
    }
  }
);

export const exportTimesheets = createAsyncThunk(
  "timesheets/exportTimesheets",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`${BASE}/export`, {
        params,
        responseType: "blob",
      });
      const dateStr = new Date().toISOString().split("T")[0];
      return {
        blob: res.data,
        filename: extractFilename(res.headers, `timesheets_${dateStr}.csv`),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export timesheets")
      );
    }
  }
);

export const exportTimesheetsExcel = createAsyncThunk(
  "timesheets/exportTimesheetsExcel",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`${BASE}/export/excel`, {
        params,
        responseType: "blob",
      });
      const dateStr = new Date().toISOString().split("T")[0];
      return {
        blob: res.data,
        filename: extractFilename(res.headers, `timesheets_${dateStr}.xlsx`),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export timesheets Excel")
      );
    }
  }
);

export const exportTimesheetsPdf = createAsyncThunk(
  "timesheets/exportTimesheetsPdf",
  async (params = {}, { rejectWithValue }) => {
    try {
      const res = await apiClient.get(`${BASE}/export/pdf`, {
        params,
        responseType: "blob",
      });
      const dateStr = new Date().toISOString().split("T")[0];
      return {
        blob: res.data,
        filename: extractFilename(res.headers, `timesheets_${dateStr}.pdf`),
      };
    } catch (err) {
      return rejectWithValue(
        await extractBlobError(err, "Failed to export timesheets PDF")
      );
    }
  }
);

export const importTimesheets = createAsyncThunk(
  "timesheets/importTimesheets",
  async (formData, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/import`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return data?.data ?? data ?? {};
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to import timesheets"));
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  timesheets: [],
  selectedTimesheet: null,
  meta: {
    current_page: 1,
    per_page: 15,
    total: 0,
    last_page: 1,
  },
  summary: null,
  formOptions: {
    projects: [],
    tasks: [],
    users: [],
    statuses: [],
  },
  loading: false,
  detailLoading: false,
  formOptionsLoading: false,
  submitting: false,
  commenting: false,
  exporting: false,
  error: null,
};

const timesheetsSlice = createSlice({
  name: "timesheets",
  initialState,
  reducers: {
    clearSelectedTimesheet: (state) => {
      state.selectedTimesheet = null;
    },
    clearTimesheetError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      /* fetchTimesheets */
      .addCase(fetchTimesheets.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTimesheets.fulfilled, (state, action) => {
        state.loading = false;
        state.timesheets = action.payload.list;
        state.meta = action.payload.meta;
        state.summary = action.payload.summary;
      })
      .addCase(fetchTimesheets.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      /* fetchTimesheetById */
      .addCase(fetchTimesheetById.pending, (state) => {
        state.detailLoading = true;
        state.error = null;
      })
      .addCase(fetchTimesheetById.fulfilled, (state, action) => {
        state.detailLoading = false;
        state.selectedTimesheet = action.payload;
      })
      .addCase(fetchTimesheetById.rejected, (state, action) => {
        state.detailLoading = false;
        state.error = action.payload;
      })

      /* createTimesheet */
      .addCase(createTimesheet.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(createTimesheet.fulfilled, (state, action) => {
        state.submitting = false;
        state.timesheets.unshift(action.payload);
        state.meta.total = (state.meta.total || 0) + 1;
      })
      .addCase(createTimesheet.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload;
      })

      /* updateTimesheet */
      .addCase(updateTimesheet.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(updateTimesheet.fulfilled, (state, action) => {
        state.submitting = false;
        const updated = action.payload;
        const idx = state.timesheets.findIndex((t) => t.id === updated.id);
        if (idx !== -1) {
          state.timesheets[idx] = updated;
        }
        if (state.selectedTimesheet?.id === updated.id) {
          state.selectedTimesheet = {
            ...updated,
            comments: updated.comments?.length
              ? updated.comments
              : state.selectedTimesheet.comments || [],
          };
        }
      })
      .addCase(updateTimesheet.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload;
      })

      /* deleteTimesheet */
      .addCase(deleteTimesheet.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(deleteTimesheet.fulfilled, (state, action) => {
        state.submitting = false;
        state.timesheets = state.timesheets.filter(
          (t) => t.id !== action.payload
        );
        state.meta.total = Math.max(0, (state.meta.total || 1) - 1);
        if (state.selectedTimesheet?.id === action.payload) {
          state.selectedTimesheet = null;
        }
      })
      .addCase(deleteTimesheet.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload;
      })

      /* fetchTimesheetFormOptions */
      .addCase(fetchTimesheetFormOptions.pending, (state) => {
        state.formOptionsLoading = true;
      })
      .addCase(fetchTimesheetFormOptions.fulfilled, (state, action) => {
        state.formOptionsLoading = false;
        state.formOptions = action.payload;
      })
      .addCase(fetchTimesheetFormOptions.rejected, (state, action) => {
        state.formOptionsLoading = false;
        state.error = action.payload;
      })

      /* addTimesheetComment */
      .addCase(addTimesheetComment.pending, (state) => {
        state.commenting = true;
        state.error = null;
      })
      .addCase(addTimesheetComment.fulfilled, (state, action) => {
        state.commenting = false;
        const { timesheetId, comment } = action.payload;
        if (state.selectedTimesheet?.id === timesheetId) {
          state.selectedTimesheet.comments = [
            ...(state.selectedTimesheet.comments || []),
            comment,
          ];
          state.selectedTimesheet.commentsCount =
            state.selectedTimesheet.comments.length;
        }
      })
      .addCase(addTimesheetComment.rejected, (state, action) => {
        state.commenting = false;
        state.error = action.payload;
      })

      /* deleteTimesheetComment */
      .addCase(deleteTimesheetComment.pending, (state) => {
        state.commenting = true;
        state.error = null;
      })
      .addCase(deleteTimesheetComment.fulfilled, (state, action) => {
        state.commenting = false;
        const { timesheetId, commentId } = action.payload;
        if (state.selectedTimesheet?.id === timesheetId) {
          state.selectedTimesheet.comments = (
            state.selectedTimesheet.comments || []
          ).filter((c) => c.id !== commentId);
          state.selectedTimesheet.commentsCount =
            state.selectedTimesheet.comments.length;
        }
      })
      .addCase(deleteTimesheetComment.rejected, (state, action) => {
        state.commenting = false;
        state.error = action.payload;
      })

      /* exports */
      .addCase(exportTimesheets.pending, (state) => {
        state.exporting = true;
      })
      .addCase(exportTimesheets.fulfilled, (state) => {
        state.exporting = false;
      })
      .addCase(exportTimesheets.rejected, (state, action) => {
        state.exporting = false;
        state.error = action.payload;
      })
      .addCase(exportTimesheetsExcel.pending, (state) => {
        state.exporting = true;
      })
      .addCase(exportTimesheetsExcel.fulfilled, (state) => {
        state.exporting = false;
      })
      .addCase(exportTimesheetsExcel.rejected, (state, action) => {
        state.exporting = false;
        state.error = action.payload;
      })
      .addCase(exportTimesheetsPdf.pending, (state) => {
        state.exporting = true;
      })
      .addCase(exportTimesheetsPdf.fulfilled, (state) => {
        state.exporting = false;
      })
      .addCase(exportTimesheetsPdf.rejected, (state, action) => {
        state.exporting = false;
        state.error = action.payload;
      })
            /* import */
      .addCase(importTimesheets.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(importTimesheets.fulfilled, (state) => {
        state.submitting = false;
      })
      .addCase(importTimesheets.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload;
      })
  },
});

export const { clearSelectedTimesheet, clearTimesheetError } =
  timesheetsSlice.actions;

export default timesheetsSlice.reducer;
