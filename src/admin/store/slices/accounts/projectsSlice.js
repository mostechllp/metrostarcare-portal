import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient";

const BASE = "/accounts/projects";

/* ---------- helpers ---------- */

const apiError = (err, fallback) => {
  const data = err.response?.data;
  const firstFieldError =
    data?.errors && Object.values(data.errors).flat()[0];
  return firstFieldError || data?.message || err.message || fallback;
};

const toDate = (v) => (v ? String(v).slice(0, 10) : "");

const fromBackendTimeLog = (log, idx = 0) => ({
  id: log.id ?? `log-${idx}`,
  projectId: log.project_id ?? log.projectId ?? null,
  taskId: log.task_id ?? log.taskId ?? null,
  taskName: log.task?.name ?? log.task_name ?? log.taskName ?? "",
  userId: log.user_id ?? log.userId ?? null,
  userName: log.user?.name ?? log.user_name ?? log.userName ?? "",
  date: toDate(log.date ?? log.log_date ?? log.logged_date ?? log.created_at),
  hours: log.hours ?? log.duration ?? log.formatted_hours ?? "00:00",
  minutes: Number(log.minutes ?? log.duration_minutes ?? 0),
  billable: Boolean(log.billable ?? log.is_billable ?? true),
  billed: Boolean(log.billed ?? log.is_billed ?? false),
  status: log.status ?? (log.is_billed ? "Billed" : "Unbilled"),
  notes: log.notes ?? log.description ?? "",
});

const fromBackendProject = (p) => {
  if (!p) return p;
  const stats = p.stats ?? {};
  return {
    id: p.id,
    projectName: p.project_name ?? p.projectName ?? p.name ?? "",
    projectCode: p.project_code ?? p.projectCode ?? p.code ?? "",
    customerId: p.customer_id ?? p.customer?.id ?? p.customerId ?? null,
    customerName:
      p.customer?.display_name ??
      p.customer?.company_name ??
      p.customer?.name ??
      p.customer_name ??
      p.customerName ??
      "",
    billingMethod: p.billing_method ?? p.billingMethod ?? "",
    ratePerHour: Number(p.rate_per_hour ?? p.ratePerHour ?? 0),
    currency: p.currency ?? "INR",
    description: p.description ?? "",
    budget: {
      costBudget: Number(p.cost_budget ?? p.budget?.cost_budget ?? p.budget?.costBudget ?? 0),
      revenueBudget: Number(p.revenue_budget ?? p.budget?.revenue_budget ?? p.budget?.revenueBudget ?? 0),
      hoursBudget: Number(p.hours_budget ?? p.budget?.hours_budget ?? p.budget?.hoursBudget ?? 0),
    },
    users: (p.users ?? []).map((u, idx) => ({
      id: u.id ?? u.user_id ?? `u-${idx}`,
      userId: u.user_id ?? u.id ?? null,
      name: u.name ?? u.user?.name ?? "",
      email: u.email ?? u.user?.email ?? "",
      role: u.role ?? u.pivot?.role ?? "Staff",
      loggedHours: u.logged_hours ?? u.loggedHours ?? "00:00",
      billedHours: u.billed_hours ?? u.billedHours ?? "00:00",
      unbilledHours: u.unbilled_hours ?? u.unbilledHours ?? "00:00",
    })),
    tasks: (p.tasks ?? []).map((t, idx) => ({
      id: t.id ?? `t-${idx}`,
      name: t.name ?? t.task_name ?? "",
      description: t.description ?? "",
      billable: Boolean(t.billable ?? t.is_billable ?? true),
      ratePerHour: Number(t.rate_per_hour ?? t.ratePerHour ?? 0),
    })),
    timeLogs: (p.time_logs ?? p.timeLogs ?? []).map(fromBackendTimeLog),
    watchlist: Boolean(p.watchlist ?? p.is_watchlist ?? false),
    stats: {
      loggedHours: stats.logged_hours ?? stats.loggedHours ?? p.logged_hours ?? "00:00",
      billableHours: stats.billable_hours ?? stats.billableHours ?? p.billable_hours ?? "00:00",
      billedHours: stats.billed_hours ?? stats.billedHours ?? p.billed_hours ?? "00:00",
      unbilledHours: stats.unbilled_hours ?? stats.unbilledHours ?? p.unbilled_hours ?? "00:00",
      unbilledAmount: Number(stats.unbilled_amount ?? stats.unbilledAmount ?? p.unbilled_amount ?? 0),
      loggedAmount: Number(stats.logged_amount ?? stats.loggedAmount ?? 0),
      billableAmount: Number(stats.billable_amount ?? stats.billableAmount ?? 0),
      billedAmount: Number(stats.billed_amount ?? stats.billedAmount ?? 0),
    },
    transactions: p.transactions ?? {
      expenses: [],
      bills: [],
      purchaseOrders: [],
      vendorCredits: [],
      invoices: [],
      quotes: [],
      salesOrders: [],
      creditNotes: [],
    },
    createdAt: p.created_at ?? p.createdAt ?? null,
    updatedAt: p.updated_at ?? p.updatedAt ?? null,
  };
};

const toBackendPayload = (d) => ({
  project_name: d.projectName,
  project_code: d.projectCode || null,
  customer_id: d.customerId || null,
  customer_name: d.customerName || null,
  billing_method: d.billingMethod,
  rate_per_hour: Number(d.ratePerHour) || 0,
  currency: d.currency || "INR",
  description: d.description || null,
  cost_budget: d.budget?.costBudget !== "" && d.budget?.costBudget !== undefined ? Number(d.budget.costBudget) : null,
  revenue_budget: d.budget?.revenueBudget !== "" && d.budget?.revenueBudget !== undefined ? Number(d.budget.revenueBudget) : null,
  hours_budget: d.budget?.hoursBudget !== "" && d.budget?.hoursBudget !== undefined ? Number(d.budget.hoursBudget) : null,
  watchlist: Boolean(d.watchlist),
  users: (d.users || [])
    .filter((u) => u.userId || u.id || u.email)
    .map((u) => ({
      user_id: u.userId ?? (typeof u.id === "number" ? u.id : undefined),
      name: u.name,
      email: u.email,
      role: u.role || "Staff",
    })),
  tasks: (d.tasks || [])
    .filter((t) => t.name && String(t.name).trim())
    .map((t) => ({
      id: typeof t.id === "number" ? t.id : undefined,
      name: String(t.name).trim(),
      description: t.description || null,
      billable: Boolean(t.billable ?? true),
      rate_per_hour: Number(t.ratePerHour) || 0,
    })),
});

/* ---------- thunks ---------- */

export const fetchProjects = createAsyncThunk(
  "projects/fetchProjects",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, { params });
      const paginator = data?.data ?? data;
      const list = Array.isArray(paginator) ? paginator : paginator?.data ?? [];
      return {
        list: list.map(fromBackendProject),
        meta: {
          current_page: paginator?.current_page ?? 1,
          per_page: paginator?.per_page ?? list.length,
          total: paginator?.total ?? list.length,
          last_page: paginator?.last_page ?? 1,
        },
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch projects"));
    }
  }
);

export const fetchProjectById = createAsyncThunk(
  "projects/fetchProjectById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendProject(data?.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch project"));
    }
  }
);

export const fetchProjectFormOptions = createAsyncThunk(
  "projects/fetchFormOptions",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/form-options`);
      const p = data?.data ?? data;
      return {
        customers: (p.customers || []).map((c) => ({
          value: c.id ?? c.value,
          label: c.display_name ?? c.company_name ?? c.name ?? c.label ?? "",
          email: c.email ?? "",
          currency: c.base_currency ?? c.currency ?? "INR",
        })),
        users: (p.users || p.staff || p.employees || []).map((u) => ({
          value: u.id ?? u.user_id ?? u.value,
          name: u.name ?? u.label ?? "",
          email: u.email ?? "",
          role: u.role ?? "Staff",
        })),
        billingMethods: (
          p.billing_methods || [
            "Hourly Rate Per Project",
            "Fixed Cost",
            "Hourly Rate Per Task",
            "Hourly Rate Per Staff",
          ]
        ).map((m) => (typeof m === "string" ? { value: m, label: m } : m)),
        currencies: (p.currencies || ["INR"]).map((c) =>
          typeof c === "string" ? { value: c, label: c } : c
        ),
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch project form options"));
    }
  }
);

export const addProject = createAsyncThunk(
  "projects/addProject",
  async (formData, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(BASE, toBackendPayload(formData));
      return fromBackendProject(data?.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to create project"));
    }
  }
);

export const updateProject = createAsyncThunk(
  "projects/updateProject",
  async ({ id, ...formData }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.put(`${BASE}/${id}`, toBackendPayload(formData));
      return fromBackendProject(data?.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update project"));
    }
  }
);

export const deleteProject = createAsyncThunk(
  "projects/deleteProject",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete project"));
    }
  }
);

export const exportProjects = createAsyncThunk(
  "projects/exportProjects",
  async ({ format = "csv", ...params } = {}, { rejectWithValue }) => {
    try {
      let endpoint = `${BASE}/export`;
      if (format === "pdf") endpoint = `${BASE}/export/pdf`;
      else if (format === "xlsx" || format === "excel") endpoint = `${BASE}/export/excel`;

      const { data } = await apiClient.get(endpoint, {
        params: { ...params, format },
        responseType: "blob",
      });
      return data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to export projects"));
    }
  }
);

export const fetchProjectPreferences = createAsyncThunk(
  "projects/fetchPreferences",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/preferences`);
      return data?.data ?? data ?? {};
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch preferences"));
    }
  }
);

export const updateProjectPreferences = createAsyncThunk(
  "projects/updatePreferences",
  async (prefs, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.put(`${BASE}/preferences`, prefs);
      return data?.data ?? data ?? prefs;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update preferences"));
    }
  }
);

export const fetchActiveTimer = createAsyncThunk(
  "projects/fetchActiveTimer",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/timer/active`);
      const timer = data?.data ?? data;
      return timer && (timer.id || timer.started_at || timer.project_id) ? timer : null;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch active timer"));
    }
  }
);

export const startProjectTimer = createAsyncThunk(
  "projects/startTimer",
  async (payload, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/timer/start`, payload);
      return data?.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to start timer"));
    }
  }
);

export const stopProjectTimer = createAsyncThunk(
  "projects/stopTimer",
  async (payload = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/timer/stop`, payload);
      return data?.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to stop timer"));
    }
  }
);

export const discardProjectTimer = createAsyncThunk(
  "projects/discardTimer",
  async (_, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/timer/discard`);
      return null;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to discard timer"));
    }
  }
);

export const storeProjectTimeLog = createAsyncThunk(
  "projects/storeTimeLog",
  async ({ projectId, ...payload }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${projectId}/time-logs`, payload);
      return {
        projectId,
        timeLog: fromBackendTimeLog(data?.data ?? data),
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to log time"));
    }
  }
);

export const deleteProjectTimeLog = createAsyncThunk(
  "projects/deleteTimeLog",
  async ({ timeLogId, projectId }, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/time-logs/${timeLogId}`);
      return { timeLogId, projectId };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete time log"));
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  projects: [],
  selectedProject: null,
  pagination: { currentPage: 1, perPage: 15, total: 0, lastPage: 1 },
  formOptions: {
    customers: [],
    users: [],
    billingMethods: [],
    currencies: [],
    loaded: false,
  },
  preferences: null,
  activeTimer: null,
  loading: false,
  submitting: false,
  optionsLoading: false,
  timerLoading: false,
  preferencesLoading: false,
  error: null,
};

const projectsSlice = createSlice({
  name: "projects",
  initialState,
  reducers: {
    clearProjectError: (s) => { s.error = null; },
    clearSelectedProject: (s) => { s.selectedProject = null; },
  },
  extraReducers: (builder) => {
    builder
      /* fetch list */
      .addCase(fetchProjects.pending, (s) => { s.loading = true; s.error = null; })
      .addCase(fetchProjects.fulfilled, (s, a) => {
        s.loading = false;
        s.projects = a.payload.list;
        s.pagination = {
          currentPage: a.payload.meta.current_page,
          perPage: a.payload.meta.per_page,
          total: a.payload.meta.total,
          lastPage: a.payload.meta.last_page,
        };
      })
      .addCase(fetchProjects.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      })

      /* fetch one */
      .addCase(fetchProjectById.pending, (s) => { s.loading = true; s.error = null; })
      .addCase(fetchProjectById.fulfilled, (s, a) => {
        s.loading = false;
        s.selectedProject = a.payload;
      })
      .addCase(fetchProjectById.rejected, (s, a) => {
        s.loading = false;
        s.error = a.payload;
      })

      /* form options */
      .addCase(fetchProjectFormOptions.pending, (s) => { s.optionsLoading = true; })
      .addCase(fetchProjectFormOptions.fulfilled, (s, a) => {
        s.optionsLoading = false;
        s.formOptions = { ...a.payload, loaded: true };
      })
      .addCase(fetchProjectFormOptions.rejected, (s, a) => {
        s.optionsLoading = false;
        s.error = a.payload;
      })

      /* create */
      .addCase(addProject.pending, (s) => { s.submitting = true; s.error = null; })
      .addCase(addProject.fulfilled, (s, a) => {
        s.submitting = false;
        s.projects.unshift(a.payload);
        s.pagination.total += 1;
      })
      .addCase(addProject.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      })

      /* update */
      .addCase(updateProject.pending, (s) => { s.submitting = true; s.error = null; })
      .addCase(updateProject.fulfilled, (s, a) => {
        s.submitting = false;
        const idx = s.projects.findIndex((p) => p.id === a.payload.id);
        if (idx !== -1) s.projects[idx] = a.payload;
        if (s.selectedProject?.id === a.payload.id) s.selectedProject = a.payload;
      })
      .addCase(updateProject.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      })

      /* delete */
      .addCase(deleteProject.pending, (s) => { s.submitting = true; s.error = null; })
      .addCase(deleteProject.fulfilled, (s, a) => {
        s.submitting = false;
        s.projects = s.projects.filter((p) => p.id !== a.payload);
        s.pagination.total = Math.max(0, s.pagination.total - 1);
        if (s.selectedProject?.id === a.payload) s.selectedProject = null;
      })
      .addCase(deleteProject.rejected, (s, a) => {
        s.submitting = false;
        s.error = a.payload;
      })

      /* preferences */
      .addCase(fetchProjectPreferences.pending, (s) => { s.preferencesLoading = true; })
      .addCase(fetchProjectPreferences.fulfilled, (s, a) => {
        s.preferencesLoading = false;
        s.preferences = a.payload;
      })
      .addCase(fetchProjectPreferences.rejected, (s) => { s.preferencesLoading = false; })
      .addCase(updateProjectPreferences.pending, (s) => { s.preferencesLoading = true; })
      .addCase(updateProjectPreferences.fulfilled, (s, a) => {
        s.preferencesLoading = false;
        s.preferences = a.payload;
      })
      .addCase(updateProjectPreferences.rejected, (s) => { s.preferencesLoading = false; })

      /* timer */
      .addCase(fetchActiveTimer.fulfilled, (s, a) => {
        s.activeTimer = a.payload;
      })
      .addCase(startProjectTimer.pending, (s) => { s.timerLoading = true; })
      .addCase(startProjectTimer.fulfilled, (s, a) => {
        s.timerLoading = false;
        s.activeTimer = a.payload;
      })
      .addCase(startProjectTimer.rejected, (s) => { s.timerLoading = false; })
      .addCase(stopProjectTimer.pending, (s) => { s.timerLoading = true; })
      .addCase(stopProjectTimer.fulfilled, (s) => {
        s.timerLoading = false;
        s.activeTimer = null;
      })
      .addCase(stopProjectTimer.rejected, (s) => { s.timerLoading = false; })
      .addCase(discardProjectTimer.pending, (s) => { s.timerLoading = true; })
      .addCase(discardProjectTimer.fulfilled, (s) => {
        s.timerLoading = false;
        s.activeTimer = null;
      })
      .addCase(discardProjectTimer.rejected, (s) => { s.timerLoading = false; })

      /* time logs */
      .addCase(storeProjectTimeLog.pending, (s) => { s.submitting = true; })
      .addCase(storeProjectTimeLog.fulfilled, (s, a) => {
        s.submitting = false;
        const { projectId, timeLog } = a.payload;
        if (s.selectedProject?.id === projectId) {
          s.selectedProject.timeLogs = [timeLog, ...(s.selectedProject.timeLogs || [])];
        }
      })
      .addCase(storeProjectTimeLog.rejected, (s) => { s.submitting = false; })
      .addCase(deleteProjectTimeLog.fulfilled, (s, a) => {
        const { timeLogId, projectId } = a.payload;
        if (s.selectedProject?.id === projectId) {
          s.selectedProject.timeLogs = (s.selectedProject.timeLogs || []).filter(
            (l) => l.id !== timeLogId
          );
        }
      });
  },
});

export const { clearProjectError, clearSelectedProject } = projectsSlice.actions;
export default projectsSlice.reducer;
