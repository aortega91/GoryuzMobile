import { createSlice, createAsyncThunk, type PayloadAction } from '@reduxjs/toolkit';
import { logError } from '@utilities/crashlytics';
import { ClothingItem } from '@features/collection/types';
import { fetchCollection } from '@features/collection/api/collectionApi';
import { Occasion } from '@features/schedule/types';
import { Outfit } from './types';
import {
  fetchOutfits,
  createOutfit,
  updateOutfit,
  deleteOutfit,
  saveCapsuleIdeas,
  CreateOutfitParams,
  OutfitPatch,
} from './api/stylesApi';

// ─── State ────────────────────────────────────────────────────────────────────

interface StylesState {
  outfits: Outfit[];
  closetItems: ClothingItem[];
  outfitsStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
  closetStatus: 'idle' | 'loading' | 'succeeded' | 'failed';
  /**
   * Set by the Closet's "create outfit" shortcut: Styles opens its creation
   * sheet straight on the outfit-method step, then clears the flag.
   */
  createChoiceRequested: boolean;
  /**
   * Non-null while the stylist chat is open (mounted by Home, so Styles and
   * Agenda can both open it). The string is the text pre-filled in its input.
   */
  stylistChatDraft: string | null;
  /** Modo Visionario as chosen where the chat was opened from (Inicio). */
  stylistChatVisionary: boolean;
  /** Inicio's occasion is sent on open (zena `pendingPrompt`); other drafts only prefill. */
  stylistChatAutoSend: boolean;
}

const initialState: StylesState = {
  outfits: [],
  closetItems: [],
  outfitsStatus: 'idle',
  closetStatus: 'idle',
  createChoiceRequested: false,
  stylistChatDraft: null,
  stylistChatVisionary: false,
  stylistChatAutoSend: false,
};

// ─── Thunks ───────────────────────────────────────────────────────────────────

export const loadOutfits = createAsyncThunk('styles/loadOutfits', async () =>
  fetchOutfits(),
);

export const loadClosetItems = createAsyncThunk('styles/loadClosetItems', async () =>
  fetchCollection(),
);

export const addOutfit = createAsyncThunk(
  'styles/addOutfit',
  async (params: CreateOutfitParams) => createOutfit(params),
);

/** Saves generated ideas as capsule outfits; resolves to how many were saved. */
export const saveIdeasToCapsule = createAsyncThunk(
  'styles/saveIdeasToCapsule',
  async (params: { ideas: { imageData: string; name: string }[]; prompt: string; category: Occasion }) =>
    saveCapsuleIdeas(params.ideas, params.prompt, params.category),
);

/** PUT /outfits/:id — name, rating, tags, preview image and tech sheet all persist server-side. */
export const editOutfit = createAsyncThunk(
  'styles/editOutfit',
  async ({ id, ...patch }: OutfitPatch & { id: string }) => {
    const saved = await updateOutfit(id, patch);
    // A base64 preview comes back as its R2 URL; keep that, not the data URL.
    const imageData = saved.imageUrl ?? patch.imageData;
    return { id, ...patch, ...(imageData !== undefined ? { imageData } : {}) };
  },
);

export const removeOutfit = createAsyncThunk(
  'styles/removeOutfit',
  async (id: string) => {
    await deleteOutfit(id);
    return id;
  },
);

// ─── Slice ────────────────────────────────────────────────────────────────────

const stylesSlice = createSlice({
  name: 'styles',
  initialState,
  reducers: {
    requestCreateChoice: state => {
      state.createChoiceRequested = true;
    },
    clearCreateChoiceRequest: state => {
      state.createChoiceRequested = false;
    },
    openStylistChat: (state, action: PayloadAction<string | undefined>) => {
      state.stylistChatDraft = action.payload ?? '';
    },
    setStylistChatMode: (state, action: PayloadAction<{ visionary: boolean; autoSend: boolean }>) => {
      state.stylistChatVisionary = action.payload.visionary;
      state.stylistChatAutoSend = action.payload.autoSend;
    },
    closeStylistChat: state => {
      state.stylistChatDraft = null;
      state.stylistChatVisionary = false;
      state.stylistChatAutoSend = false;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(loadOutfits.pending, state => {
        state.outfitsStatus = 'loading';
      })
      .addCase(loadOutfits.fulfilled, (state, action: PayloadAction<Outfit[]>) => {
        state.outfitsStatus = 'succeeded';
        state.outfits = action.payload;
      })
      .addCase(loadOutfits.rejected, (state, action) => {
        state.outfitsStatus = 'failed';
        logError(
          new Error(action.error.message ?? 'loadOutfits failed'),
          'styles/loadOutfits',
        );
      });

    builder
      .addCase(loadClosetItems.pending, state => {
        state.closetStatus = 'loading';
      })
      .addCase(loadClosetItems.fulfilled, (state, action: PayloadAction<ClothingItem[]>) => {
        state.closetStatus = 'succeeded';
        state.closetItems = action.payload;
      })
      .addCase(loadClosetItems.rejected, (state, action) => {
        state.closetStatus = 'failed';
        logError(
          new Error(action.error.message ?? 'loadClosetItems failed'),
          'styles/loadClosetItems',
        );
      });

    builder
      .addCase(addOutfit.fulfilled, (state, action: PayloadAction<Outfit>) => {
        state.outfits.unshift(action.payload);
      })
      .addCase(addOutfit.rejected, (_, action) => {
        logError(
          new Error(action.error.message ?? 'addOutfit failed'),
          'styles/addOutfit',
        );
      });

    builder.addCase(saveIdeasToCapsule.fulfilled, (state, action) => {
      if (action.payload.outfits) state.outfits = action.payload.outfits;
    });

    builder
      .addCase(editOutfit.fulfilled, (state, action) => {
        const { id, ...updates } = action.payload;
        const outfit = state.outfits.find(o => o.id === id);
        if (outfit) {
          Object.assign(outfit, updates);
        }
      })
      .addCase(editOutfit.rejected, (_, action) => {
        logError(
          new Error(action.error.message ?? 'editOutfit failed'),
          'styles/editOutfit',
        );
      });

    builder
      .addCase(removeOutfit.fulfilled, (state, action: PayloadAction<string>) => {
        state.outfits = state.outfits.filter(o => o.id !== action.payload);
      })
      .addCase(removeOutfit.rejected, (_, action) => {
        logError(
          new Error(action.error.message ?? 'removeOutfit failed'),
          'styles/removeOutfit',
        );
      });
  },
});

export const {
  requestCreateChoice,
  clearCreateChoiceRequest,
  openStylistChat,
  setStylistChatMode,
  closeStylistChat,
} = stylesSlice.actions;

export default stylesSlice.reducer;
