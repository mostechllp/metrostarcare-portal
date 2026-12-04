// src/store/slices/accounts/documentsSlice.js
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import apiClient from "../../../../utils/apiClient"; // Adjust path if necessary

const BASE = "/accounts/documents";

/* ---------- helpers ---------- */

const apiError = (err, fallback) => {
  const data = err.response?.data;
  const firstFieldError = data?.errors && Object.values(data.errors).flat()[0];
  return firstFieldError || data?.message || err.message || fallback;
};

// Full error payload (message + all field errors) – used by convert
const apiErrorPayload = (err, fallback) => {
  const data = err.response?.data;
  return {
    message: data?.message || err.message || fallback,
    errors: data?.errors || {},
  };
};

// Convert backend document to UI shape
const fromBackendDocument = (doc) => {
  if (!doc) return null;
  return {
    id: doc.id,
    name: doc.file_name || "Untitled",
    type: doc.file_category || "other",
    size: doc.file_size || 0,
    uploadedBy: doc.uploader?.username || "Me",
    uploadedAt: doc.created_at ? new Date(doc.created_at).toLocaleString() : "",
    associatedTo: doc.associations?.length > 0 ? doc.associations[0].name : "",
    folder: doc.folder?.name || "",
    folderId: doc.folder_id || null,
    inboxType: doc.inbox_type || "files",
    status: doc.status || "",
    bankAccountId: doc.bank_account_id || null,
    source: doc.source || "upload",
    url: doc.url || "",
  };
};

// Convert backend folder to UI shape
const fromBackendFolder = (folder) => {
  if (!folder) return null;
  return {
    id: folder.id,
    name: folder.name,
    permissionType: folder.permission_type,
    userIds: folder.user_ids || [],
    documentsCount: folder.documents_count ?? 0,
  };
};

const toFolderList = (body) => {
  const list = Array.isArray(body)
    ? body
    : Array.isArray(body?.data)
      ? body.data
      : [];
  return list.map(fromBackendFolder).filter(Boolean);
};

/* ---------- thunks ---------- */

// 1. GET /documents/summary
export const fetchDocumentsSummary = createAsyncThunk(
  "accountDocuments/fetchSummary",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/summary`);
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch summary"));
    }
  }
);

// 2. GET /documents/folders
export const fetchFolders = createAsyncThunk(
  "accountDocuments/fetchFolders",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/folders`);
      return toFolderList(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch folders"));
    }
  }
);

// 3. POST /documents/folders
export const createFolder = createAsyncThunk(
  "accountDocuments/createFolder",
  async (
    { name, permission_type = "all_users", user_ids = [] },
    { rejectWithValue }
  ) => {
    try {
      const { data } = await apiClient.post(`${BASE}/folders`, {
        name,
        permission_type,
        user_ids,
      });
      return fromBackendFolder(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to create folder"));
    }
  }
);

// 4. PUT /documents/folders/{id}
export const updateFolder = createAsyncThunk(
  "accountDocuments/updateFolder",
  async ({ id, name, permission_type, user_ids }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.put(`${BASE}/folders/${id}`, {
        name,
        permission_type,
        user_ids,
      });
      return fromBackendFolder(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update folder"));
    }
  }
);

// 5. DELETE /documents/folders/{id}
export const deleteFolder = createAsyncThunk(
  "accountDocuments/deleteFolder",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/folders/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete folder"));
    }
  }
);

// 6. GET /documents
export const fetchDocuments = createAsyncThunk(
  "accountDocuments/fetchDocuments",
  async (params = {}, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(BASE, { params });
      const paginator = data.data ?? data;
      const list = Array.isArray(paginator.data) ? paginator.data : [];

      return {
        documents: list.map(fromBackendDocument),
        meta: {
          current_page: paginator?.current_page ?? 1,
          per_page: paginator?.per_page ?? list.length,
          total: paginator?.total ?? list.length,
          last_page: paginator?.last_page ?? 1,
        },
      };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch documents"));
    }
  }
);

// 7. POST /documents/upload
export const uploadDocuments = createAsyncThunk(
  "accountDocuments/uploadDocuments",
  async (
    { files, inbox_type, folder_id, bank_account_id, source = "upload" },
    { rejectWithValue }
  ) => {
    try {
      const fd = new FormData();

      if (Array.isArray(files)) {
        files.forEach((file) => fd.append("files[]", file));
      } else if (files) {
        fd.append("files[]", files);
      }

      if (inbox_type) fd.append("inbox_type", inbox_type);
      if (folder_id) fd.append("folder_id", folder_id);
      if (bank_account_id) fd.append("bank_account_id", bank_account_id);
      if (source) fd.append("source", source);

      const { data } = await apiClient.post(`${BASE}/upload`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const uploaded = data.data ?? data;
      const docs = Array.isArray(uploaded) ? uploaded : [uploaded];
      return docs.map(fromBackendDocument);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to upload documents"));
    }
  }
);

// 8. GET /documents/{id}
export const fetchDocumentById = createAsyncThunk(
  "accountDocuments/fetchDocumentById",
  async (id, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.get(`${BASE}/${id}`);
      return fromBackendDocument(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to fetch document"));
    }
  }
);

// 9. GET /documents/{id}/download   (accepts { id, name })
export const downloadDocument = createAsyncThunk(
  "accountDocuments/downloadDocument",
  async ({ id, name }, { rejectWithValue }) => {
    try {
      const response = await apiClient.get(`${BASE}/${id}/download`, {
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", name || `document-${id}`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      return true;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to download document"));
    }
  }
);

// 10. PUT /documents/{id} - Rename or Move
export const updateDocument = createAsyncThunk(
  "accountDocuments/updateDocument",
  async (
    { id, file_name, inbox_type, folder_id, bank_account_id },
    { rejectWithValue }
  ) => {
    try {
      const { data } = await apiClient.put(`${BASE}/${id}`, {
        file_name,
        inbox_type,
        folder_id,
        bank_account_id,
      });
      return fromBackendDocument(data.data ?? data);
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to update document"));
    }
  }
);

// 11. DELETE /documents/{id}
export const deleteDocument = createAsyncThunk(
  "accountDocuments/deleteDocument",
  async (id, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}`);
      return id;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete document"));
    }
  }
);

// 12. POST /documents/bulk-move
export const bulkMoveDocuments = createAsyncThunk(
  "accountDocuments/bulkMoveDocuments",
  async ({ document_ids, folder_id, inbox_type }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/bulk-move`, {
        document_ids,
        folder_id,
        inbox_type,
      });
      return { document_ids, folder_id, inbox_type, data: data.data ?? data };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to move documents"));
    }
  }
);

// 13. POST /documents/bulk-delete
export const bulkDeleteDocuments = createAsyncThunk(
  "accountDocuments/bulkDeleteDocuments",
  async (document_ids, { rejectWithValue }) => {
    try {
      await apiClient.post(`${BASE}/bulk-delete`, { document_ids });
      return document_ids;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to delete documents"));
    }
  }
);

// 14. POST /documents/{id}/associate
export const associateDocument = createAsyncThunk(
  "accountDocuments/associateDocument",
  async ({ id, entity_type, entity_id }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/associate`, {
        entity_type,
        entity_id,
      });
      return { id, entity_type, entity_id, data: data.data ?? data };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to associate document"));
    }
  }
);

// 15. DELETE /documents/{id}/associate
export const unassociateDocument = createAsyncThunk(
  "accountDocuments/unassociateDocument",
  async ({ id, entity_type, entity_id }, { rejectWithValue }) => {
    try {
      await apiClient.delete(`${BASE}/${id}/associate`, {
        data: { entity_type, entity_id },
      });
      return { id, entity_type, entity_id };
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to unassociate document"));
    }
  }
);

// 16. POST /documents/{id}/convert
// Rejects with { message, errors } so the UI can show every validation error.
export const convertDocument = createAsyncThunk(
  "accountDocuments/convertDocument",
  async ({ id, target_type, ...payload }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/convert`, {
        target_type,
        ...payload,
      });
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiErrorPayload(err, "Failed to convert document"));
    }
  }
);

// 17. POST /documents/{id}/add-to-bank
export const addToBank = createAsyncThunk(
  "accountDocuments/addToBank",
  async ({ id, bank_account_id, transactions }, { rejectWithValue }) => {
    try {
      const { data } = await apiClient.post(`${BASE}/${id}/add-to-bank`, {
        bank_account_id,
        transactions,
      });
      return data.data ?? data;
    } catch (err) {
      return rejectWithValue(apiError(err, "Failed to add document to bank"));
    }
  }
);

/* ---------- slice ---------- */

const initialState = {
  folders: [],
  documents: [],
  selectedDocument: null,
  summary: {
    all_count: 0,
    files_inbox_count: 0,
    bank_statements_count: 0,
    folders: [],
    file_types: [],
  },
  pagination: { currentPage: 1, perPage: 20, total: 0, lastPage: 1 },
  loading: false,
  uploading: false,
  error: null,
};

const documentsSlice = createSlice({
  name: "accountDocuments",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    clearSelectedDocument: (state) => {
      state.selectedDocument = null;
    },
  },
  extraReducers: (builder) => {
    // Summary
    builder.addCase(fetchDocumentsSummary.fulfilled, (state, action) => {
      state.summary = { ...initialState.summary, ...action.payload };
      // Fallback: the summary endpoint also returns folders
      if (state.folders.length === 0 && Array.isArray(action.payload?.folders)) {
        state.folders = toFolderList(action.payload.folders);
      }
    });

    // Folders
    builder
      .addCase(fetchFolders.fulfilled, (state, action) => {
        state.folders = action.payload;
      })
      .addCase(createFolder.fulfilled, (state, action) => {
        if (action.payload && !state.folders.some((f) => f.id === action.payload.id)) {
          state.folders.push(action.payload);
        }
      })
      .addCase(updateFolder.fulfilled, (state, action) => {
        const idx = state.folders.findIndex((f) => f.id === action.payload.id);
        if (idx !== -1) state.folders[idx] = action.payload;
      })
      .addCase(deleteFolder.fulfilled, (state, action) => {
        state.folders = state.folders.filter((f) => f.id !== action.payload);
      });

    // Documents List
    builder
      .addCase(fetchDocuments.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchDocuments.fulfilled, (state, action) => {
        state.loading = false;
        state.documents = action.payload.documents;
        state.pagination = {
          currentPage: action.payload.meta.current_page,
          perPage: action.payload.meta.per_page,
          total: action.payload.meta.total,
          lastPage: action.payload.meta.last_page,
        };
      });

    // Upload
    builder
      .addCase(uploadDocuments.pending, (state) => {
        state.uploading = true;
        state.error = null;
      })
      .addCase(uploadDocuments.fulfilled, (state, action) => {
        state.uploading = false;
        state.documents.unshift(...action.payload);
      });

    // Single Document
    builder
      .addCase(fetchDocumentById.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchDocumentById.fulfilled, (state, action) => {
        state.loading = false;
        state.selectedDocument = action.payload;
      })
      .addCase(updateDocument.fulfilled, (state, action) => {
        const idx = state.documents.findIndex((d) => d.id === action.payload.id);
        if (idx !== -1) state.documents[idx] = action.payload;
        if (state.selectedDocument?.id === action.payload.id) {
          state.selectedDocument = action.payload;
        }
      })
      .addCase(deleteDocument.fulfilled, (state, action) => {
        state.documents = state.documents.filter((d) => d.id !== action.payload);
        if (state.selectedDocument?.id === action.payload) {
          state.selectedDocument = null;
        }
      });

    // Bulk Actions
    builder
      .addCase(bulkMoveDocuments.fulfilled, (state, action) => {
        const { document_ids, folder_id, inbox_type } = action.payload;
        state.documents = state.documents.map((doc) =>
          document_ids.includes(doc.id)
            ? {
                ...doc,
                folderId: folder_id || null,
                inboxType: inbox_type || doc.inboxType,
              }
            : doc
        );
      })
      .addCase(bulkDeleteDocuments.fulfilled, (state, action) => {
        state.documents = state.documents.filter(
          (d) => !action.payload.includes(d.id)
        );
      });

    // Error handler for all rejected actions of this slice
    builder.addMatcher(
      (action) =>
        action.type.startsWith("accountDocuments/") &&
        action.type.endsWith("/rejected"),
      (state, action) => {
        state.loading = false;
        state.uploading = false;
        const p = action.payload;
        state.error =
          typeof p === "string"
            ? p
            : p?.message || action.error?.message || "Something went wrong";
      }
    );
  },
});

export const { clearError, clearSelectedDocument } = documentsSlice.actions;
export default documentsSlice.reducer;