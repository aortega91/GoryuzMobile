import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';

import { clearSession } from '@features/auth/sessionSlice';
import { AdHistory, dayKey, EMPTY_AD_HISTORY } from './adPolicy';
import { AdsStatus, fetchAdsStatus } from './api/adsApi';

export const loadAdsStatus = createAsyncThunk('ads/loadStatus', () => fetchAdsStatus());

export interface AdsState {
  /** Null until the server answers: no ads until then. Never persisted (see store.ts). */
  status: AdsStatus | null;
  /** Persisted, so closing the app doesn't reset the frequency limits. */
  history: AdHistory;
}

const initialState: AdsState = { status: null, history: EMPTY_AD_HISTORY };

const adsSlice = createSlice({
  name: 'ads',
  initialState,
  reducers: {
    setAdsStatus(state, action: PayloadAction<AdsStatus | null>) {
      state.status = action.payload;
    },
    freeActionCompleted(state) {
      state.history.actionsSinceAd += 1;
    },
    interstitialShown(state, action: PayloadAction<number>) {
      const today = dayKey(action.payload);
      state.history = {
        actionsSinceAd: 0,
        lastAdAt: action.payload,
        day: today,
        shownToday: state.history.day === today ? state.history.shownToday + 1 : 1,
      };
    },
    /** A rewarded ad also starts the gap, so an interstitial never follows it at once. */
    rewardedShown(state, action: PayloadAction<number>) {
      state.history.lastAdAt = action.payload;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(loadAdsStatus.fulfilled, (state, action) => {
        state.status = action.payload;
      })
      // The limits belong to the device, so only the account's status is dropped.
      .addCase(clearSession, state => {
        state.status = null;
      });
  },
});

export const { setAdsStatus, freeActionCompleted, interstitialShown, rewardedShown } = adsSlice.actions;
export default adsSlice.reducer;
