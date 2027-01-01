import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../utils/apiClient";

// Helper function to transform leave data from admin API - PRESERVING ALL FIELDS
const transformAdminLeaveData = (leave) => {
  return {
    id: leave.id,
    employee_id: leave.employee_id,
    employee_name:
      leave.employee?.name ||
      leave.employee?.full_name ||
      `${leave.employee?.first_name || ""} ${leave.employee?.last_name || ""}`.trim() ||
      leave.employee_name ||
      "-",
    employee: leave.employee || null,
    leave_type_id: leave.leave_type_id || leave.leave_type?.id,
    leave_type: leave.leave_type || { name: leave.type || "-" },
    // PRESERVE original date fields
    start_date: leave.start_date || leave.from_date || leave.fromDate,
    end_date: leave.end_date || leave.to_date || leave.toDate,
    // PRESERVE session fields
    session1: leave.session1 || leave.start_session || null,
    session2: leave.session2 || leave.end_session || null,
    // PRESERVE all other fields
    duration_days:
      leave.duration_days || leave.number_of_days || leave.days || 0,
    claim_salary: leave.claim_salary,
    document: leave.document_path || leave.document || leave.doc || null,
    document_path: leave.document_path || leave.document || leave.doc || null,
    reason: leave.reason || "-",
    status: (leave.status || "pending").toLowerCase(),
    approval_stage: leave.approval_stage || "pending_team_lead",
    team_lead_id: leave.team_lead_id || null,
    team_lead: leave.team_lead || null,
    team_lead_remark: leave.team_lead_remark || null,
    team_lead_action_at: leave.team_lead_action_at || null,
    manager_id: leave.manager_id || null,
    manager: leave.manager || null,
    manager_remark: leave.manager_remark || null,
    manager_action_at: leave.manager_action_at || null,
    approved_by: leave.approved_by,
    approver: leave.approver || null,
    admin_remark: leave.admin_remark || null,
    processed_by: leave.processed_by || leave.processedBy || "-",
    created_at: leave.created_at,
    updated_at: leave.updated_at,
    rejection_reason: leave.rejection_reason || null,
    // Keep raw data for debugging
    _raw: leave,
  };
};

// Async thunks for admin leave management
export const fetchLeaves = createAsyncThunk(
  "leaves/fetchAll",
  async (_, { rejectWithValue }) => {
    try {
      const response = await apiClient.get("/admin/leaves");

      let leavesData = [];

      // Handle different response structures
      if (response.data?.status === "success") {
        leavesData = response.data.data?.data || [];
      } else if (response.data?.data && Array.isArray(response.data.data)) {
        leavesData = response.data.data;
      } else if (Array.isArray(response.data)) {
        leavesData = response.data;
      } else if (response.data?.leaves && Array.isArray(response.data.leaves)) {
        leavesData = response.data.leaves;
      } else {
        leavesData = [];
      }

      // Transform each leave to a consistent format - PRESERVING ALL FIELDS
      const transformedLeaves = leavesData.map(transformAdminLeaveData);

      console.log("Transformed leaves:", transformedLeaves); // Debug log

      return transformedLeaves;
    } catch (error) {
      console.error("Fetch leaves error:", error);
      return rejectWithValue(
        error.response?.data?.message || "Failed to fetch leave requests",
      );
    }
  },
);

export const fetchLeaveById = createAsyncThunk(
  "leaves/fetchById",
  async (id, { rejectWithValue }) => {
    try {
      const response = await apiClient.get(`/admin/leaves/${id}`);

      let leaveData = response.data?.data || response.data;
      return transformAdminLeaveData(leaveData);
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to fetch leave request",
      );
    }
  },
);

export const updateLeaveStatus = createAsyncThunk(
  "leaves/updateStatus",
  async (
    { id, status, processedBy, rejection_reason, is_lop },
    { rejectWithValue },
  ) => {
    try {
      const payload = {
        status,
        processed_by: processedBy,
        rejection_reason: rejection_reason || null,
      };
      if (typeof is_lop === "boolean") {
        payload.is_lop = is_lop;
      }
      const response = await apiClient.post(`/admin/leaves/${id}/status`, payload);

      let updatedLeave = response.data?.data || response.data;
      return transformAdminLeaveData(updatedLeave);
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to update leave status",
      );
    }
  },
);

export const recommendLeave = createAsyncThunk(
  "leaves/recommend",
  async ({ id, remark }, { rejectWithValue }) => {
    try {
      const response = await apiClient.post(`/admin/leaves/${id}/recommend`, {
        remark,
        action: "forward",
      });
      const updatedLeave = response.data?.data || response.data;
      return transformAdminLeaveData(updatedLeave);
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to forward leave recommendation",
      );
    }
  },
);

export const addLeave = createAsyncThunk(
  "leaves/addLeave",
  async (formData, { rejectWithValue }) => {
    try {
      const response = await apiClient.post("/employee/leaves", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      return response.data.data || response.data;
    } catch (error) {
      console.error("Add leave error:", error);
      if (error.response?.data?.errors) {
        const errorMessages = Object.values(error.response.data.errors)
          .flat()
          .join(", ");
        return rejectWithValue(errorMessages);
      }
      return rejectWithValue(
        error.response?.data?.message || "Failed to add leave request",
      );
    }
  }
);

export const updateLeave = createAsyncThunk(
  "leaves/updateLeave",
  async ({ id, formData }, { rejectWithValue }) => {
    try {
      // If we use FormData with files, standard practice in Laravel is to send POST with _method=PUT
      formData.append("_method", "PUT");
      const response = await apiClient.post(`/employee/leaves/${id}`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });
      return response.data.data || response.data;
    } catch (error) {
      console.error("Update leave error:", error);
      if (error.response?.data?.errors) {
        const errorMessages = Object.values(error.response.data.errors)
          .flat()
          .join(", ");
        return rejectWithValue(errorMessages);
      }
      return rejectWithValue(
        error.response?.data?.message || "Failed to update leave request",
      );
    }
  }
);

export const fetchLeaveBalances = createAsyncThunk(
  "leaves/fetchBalances",
  async ({ employee_id }, { rejectWithValue }) => {
    try {
      const response = await apiClient.get(
        `/admin/leave-allocations/${employee_id}`,
      );
      return response.data.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to fetch leave balances",
      );
    }
  },
);

export const fetchAllLeaveAllocations = createAsyncThunk(
  "leaves/fetchAllAllocations",
  async (_, { rejectWithValue }) => {
    try {
      const response = await apiClient.get("/admin/leave-allocations");
      console.log("fetchAllLeaveAllocations raw response:", response.data);
      let data = response.data?.data;
      if (data && data.data && Array.isArray(data.data)) {
        data = data.data; // Handle Laravel pagination
      }
      return data || response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to fetch all leave allocations",
      );
    }
  },
);

export const updateLeaveAllocation = createAsyncThunk(
  "leaves/updateAllocation",
  async ({ employee_id, allocations }, { rejectWithValue }) => {
    try {
      const response = await apiClient.post(
        `/admin/leave-allocations/${employee_id}`,
        {
          allocations: allocations,
        },
      );
      return response.data;
    } catch (error) {
      console.error("Update allocation error:", error);
      return rejectWithValue(
        error.response?.data?.message || "Failed to update allocation",
      );
    }
  },
);

// Leave Types
export const fetchLeaveTypes = createAsyncThunk(
  "leaves/fetchLeaveTypes",
  async (_, { rejectWithValue }) => {
    try {
      const response = await apiClient.get("/admin/get-active-leave-types");
      console.log("Leave types API response:", response.data);

      let leaveTypesData = [];
      if (response.data?.data && Array.isArray(response.data.data)) {
        leaveTypesData = response.data.data;
      } else if (Array.isArray(response.data)) {
        leaveTypesData = response.data;
      } else if (
        response.data?.data?.data &&
        Array.isArray(response.data.data.data)
      ) {
        leaveTypesData = response.data.data.data;
      }

      return leaveTypesData;
    } catch (error) {
      console.error("Fetch leave types error:", error);
      return rejectWithValue(
        error.response?.data?.message || "Failed to fetch leave types",
      );
    }
  },
);
export const fetchLeaveTypesForMgmt = createAsyncThunk(
  "leaves/fetchLeaveTypes",
  async (_, { rejectWithValue }) => {
    try {
      const response = await apiClient.get("/admin/leave-types");
      console.log("Leave types API response:", response.data);

      let leaveTypesData = [];
      if (response.data?.data && Array.isArray(response.data.data)) {
        leaveTypesData = response.data.data;
      } else if (Array.isArray(response.data)) {
        leaveTypesData = response.data;
      } else if (
        response.data?.data?.data &&
        Array.isArray(response.data.data.data)
      ) {
        leaveTypesData = response.data.data.data;
      }

      return leaveTypesData;
    } catch (error) {
      console.error("Fetch leave types error:", error);
      return rejectWithValue(
        error.response?.data?.message || "Failed to fetch leave types",
      );
    }
  },
);

export const addLeaveType = createAsyncThunk(
  "leaves/addType",
  async (data, { rejectWithValue }) => {
    try {
      const res = await apiClient.post("/admin/leave-types", data);
      return res.data.data || res.data;
    } catch (err) {
      return rejectWithValue({
        message: err.response?.data?.message || "Failed to add leave type",
        data: err.response?.data,
        status: err.response?.status,
      });
    }
  },
);

export const updateLeaveType = createAsyncThunk(
  "leaves/updateType",
  async ({ id, data }, { rejectWithValue }) => {
    try {
      const res = await apiClient.put(`/admin/leave-types/${id}`, data);
      return res.data.data || res.data;
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || "Failed to update leave type",
      );
    }
  },
);

export const deleteLeaveType = createAsyncThunk(
  "leaves/deleteType",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`/admin/leave-types/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || "Failed to delete leave type",
      );
    }
  },
);

export const updateLeaveTypeStatus = createAsyncThunk(
  "leaves/updateTypeStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const res = await apiClient.post(`/admin/leave-types/${id}/status`, {
        status,
      });
      return res.data.data || res.data;
    } catch (err) {
      return rejectWithValue(
        err.response?.data?.message || "Failed to update status",
      );
    }
  },
);


export const toggleLeaveTypeStatus = createAsyncThunk(
  "leaves/toggleStatus",
  async ({ id, status }, { rejectWithValue }) => {
    try {
      const response = await apiClient.post(`/admin/leave-types/${id}/status`, {
        status,
      });
      return response.data.data || response.data;
    } catch (err) {
      return rejectWithValue(err.response?.data);
    }
  },
);

const leaveSlice = createSlice({
  name: "leaves",
  initialState: {
    leaves: [],
    currentLeave: null,
    leaveTypes: [],
    allAllocations: [],
    loading: false,
    error: null,
    totalCount: 0,
  },
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearCurrentLeave: (state) => {
      state.currentLeave = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Fetch leaves
      .addCase(fetchLeaves.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchLeaves.fulfilled, (state, action) => {
        state.loading = false;
        state.leaves = action.payload;
        state.totalCount = action.payload?.length || 0;
      })
      .addCase(fetchLeaves.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || action.error.message;
      })
      
      // Fetch all leave allocations
      .addCase(fetchAllLeaveAllocations.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAllLeaveAllocations.fulfilled, (state, action) => {
        state.loading = false;
        state.allAllocations = action.payload;
      })
      .addCase(fetchAllLeaveAllocations.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || action.error.message;
      })

      // Fetch leave by ID
      .addCase(fetchLeaveById.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchLeaveById.fulfilled, (state, action) => {
        state.loading = false;
        state.currentLeave = action.payload;
      })
      .addCase(fetchLeaveById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || action.error.message;
      })

      // Add leave
      .addCase(addLeave.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(addLeave.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload) {
            state.leaves.unshift(transformAdminLeaveData(action.payload));
            state.totalCount += 1;
        }
      })
      .addCase(addLeave.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || action.error.message;
      })

      // Update leave
      .addCase(updateLeave.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateLeave.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload) {
          const updatedLeave = transformAdminLeaveData(action.payload);
          const index = state.leaves.findIndex((l) => l.id === updatedLeave.id);
          if (index !== -1) {
            state.leaves[index] = updatedLeave;
          }
          if (state.currentLeave?.id === updatedLeave.id) {
            state.currentLeave = updatedLeave;
          }
        }
      })
      .addCase(updateLeave.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || action.error.message;
      })

      // Update leave status
      .addCase(updateLeaveStatus.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(updateLeaveStatus.fulfilled, (state, action) => {
        state.loading = false;
        const updatedLeave = action.payload;
        const index = state.leaves.findIndex((l) => l.id === updatedLeave.id);
        if (index !== -1) {
          state.leaves[index] = updatedLeave;
        }
        if (state.currentLeave?.id === updatedLeave.id) {
          state.currentLeave = updatedLeave;
        }
      })
      .addCase(updateLeaveStatus.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || action.error.message;
      })

      // Fetch leave types
      .addCase(recommendLeave.fulfilled, (state, action) => {
        const updated = action.payload;
        const idx = state.leaves.findIndex((l) => l.id === updated.id);
        if (idx !== -1) {
          state.leaves[idx] = updated;
        }
        if (state.currentLeave?.id === updated.id) {
          state.currentLeave = updated;
        }
      })
      .addCase(fetchLeaveTypes.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchLeaveTypes.fulfilled, (state, action) => {
        state.loading = false;
        const types = Array.isArray(action.payload) ? action.payload : [];
        state.leaveTypes = types.map((type) => ({
          id: type.id,
          name: type.name,
          status: type.status === 1,
          raw: type,
        }));
      })
      .addCase(fetchLeaveTypes.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      // ... rest of your reducers
      .addCase(addLeaveType.fulfilled, (state, action) => {
        const type = action.payload;
        state.leaveTypes.push({
          id: type.id,
          name: type.name,
          status: type.status === 1,
          raw: type,
        });
      })
      .addCase(updateLeaveType.fulfilled, (state, action) => {
        const updatedType = action.payload;
        const index = state.leaveTypes.findIndex(
          (t) => t.id === updatedType.id,
        );
        if (index !== -1) {
          state.leaveTypes[index] = {
            id: updatedType.id,
            name: updatedType.name,
            status: updatedType.status === 1,
            raw: updatedType,
          };
        }
      })
      .addCase(deleteLeaveType.fulfilled, (state, action) => {
        state.leaveTypes = state.leaveTypes.filter(
          (t) => t.id !== action.payload,
        );
      })
      .addCase(updateLeaveTypeStatus.fulfilled, (state, action) => {
        const updatedType = action.payload;
        const index = state.leaveTypes.findIndex(
          (t) => t.id === updatedType.id,
        );
        if (index !== -1) {
          state.leaveTypes[index].status = updatedType.status === 1;
          state.leaveTypes[index].raw = updatedType;
        }
      })
      .addCase(toggleLeaveTypeStatus.fulfilled, (state, action) => {
        const updatedType = action.payload;
        const index = state.leaveTypes.findIndex(
          (t) => t.id === updatedType.id,
        );
        if (index !== -1) {
          state.leaveTypes[index].status = updatedType.status === 1;
        }
      });
  },
});

export const { clearError, clearCurrentLeave } = leaveSlice.actions;
export default leaveSlice.reducer;
