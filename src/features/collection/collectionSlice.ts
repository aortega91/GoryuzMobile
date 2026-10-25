import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';

import { logError } from '@utilities/crashlytics';
import { clearSession } from '@features/auth/sessionSlice';
import {
  fetchCollection,
  updateCollectionItem,
  updateItemImage,
  removeCollectionItem,
} from './api/collectionApi';
import { ClothingItem } from './types';

// ─── State ────────────────────────────────────────────────────────────────────

export interface CollectionState {
  items: ClothingItem[];
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
  error: string | null;
}

const initialState: CollectionState = {
  items: [],
  status: 'idle',
  error: null,
};

// ─── Async thunks ─────────────────────────────────────────────────────────────

export const loadCollection = createAsyncThunk(
  'collection/load',
  async () => fetchCollection(),
);

export const renameItem = createAsyncThunk(
  'collection/rename',
  async ({ id, name }: { id: string; name: string }) => {
    await updateCollectionItem(id, name);
    return { id, name };
  },
);

export const persistItemImage = createAsyncThunk(
  'collection/persistItemImage',
  async ({ id, imageData }: { id: string; imageData: string }) => {
    const imageUrl = await updateItemImage(id, imageData);
    return { id, imageUrl };
  },
);

export const deleteItem = createAsyncThunk(
  'collection/delete',
  async (id: string) => {
    await removeCollectionItem(id);
    return id;
  },
);

// ─── Slice ────────────────────────────────────────────────────────────────────

const collectionSlice = createSlice({
  name: 'collection',
  initialState,
  reducers: {
    resetCollection(state) {
      state.items = [];
      state.status = 'idle';
      state.error = null;
    },
    removeItemLocally(state, action: import('@reduxjs/toolkit').PayloadAction<string>) {
      state.items = state.items.filter(i => i.id !== action.payload);
    },
  },
  extraReducers: builder => {
    // loadCollection
    builder
      .addCase(loadCollection.pending, state => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(loadCollection.fulfilled, (state, action) => {
        state.items = action.payload;
        state.status = 'succeeded';
      })
      .addCase(loadCollection.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.error.message ?? 'Failed to load collection';
        logError(new Error(state.error), 'loadCollection');
      });

    // renameItem
    builder
      .addCase(renameItem.fulfilled, (state, action) => {
        const item = state.items.find(i => i.id === action.payload.id);
        if (item) {
          item.name = action.payload.name;
        }
      })
      .addCase(renameItem.rejected, (_state, action) => {
        logError(
          new Error(action.error.message ?? 'Failed to rename item'),
          'renameItem',
        );
      });

    // persistItemImage
    builder
      .addCase(persistItemImage.fulfilled, (state, action) => {
        const item = state.items.find(i => i.id === action.payload.id);
        if (item) {
          item.imageData = action.payload.imageUrl;
        }
      })
      .addCase(persistItemImage.rejected, (_state, action) => {
        logError(
          new Error(action.error.message ?? 'Failed to persist regenerated item image'),
          'persistItemImage',
        );
      });

    // deleteItem
    builder
      .addCase(deleteItem.fulfilled, (state, action) => {
        state.items = state.items.filter(i => i.id !== action.payload);
      })
      .addCase(deleteItem.rejected, (_state, action) => {
        logError(
          new Error(action.error.message ?? 'Failed to delete item'),
          'deleteItem',
        );
      });

    // Clear collection when user signs out
    builder.addCase(clearSession, state => {
      state.items = [];
      state.status = 'idle';
      state.error = null;
    });
  },
});

export const { resetCollection, removeItemLocally } = collectionSlice.actions;
export default collectionSlice.reducer;
