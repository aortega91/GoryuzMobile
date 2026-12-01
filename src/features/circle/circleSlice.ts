import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { clearSession } from '@features/auth/sessionSlice';
import { logError } from '@utilities/crashlytics';
import { fetchAmbassadorSelf } from './api/circleApi';
import { AmbassadorSelf } from './types';

/**
 * Círculo state. The drawer reads `isAmbassador` to show the module, the
 * screen reads `data`. `data === null` after a successful load = not an
 * ambassador.
 */
interface CircleState {
  data: AmbassadorSelf | null;
  status: 'idle' | 'loading' | 'succeeded' | 'failed';
}

const initialState: CircleState = { data: null, status: 'idle' };

export const loadCircle = createAsyncThunk('circle/load', () => fetchAmbassadorSelf());

const circleSlice = createSlice({
  name: 'circle',
  initialState,
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(loadCircle.pending, state => {
        state.status = 'loading';
      })
      .addCase(loadCircle.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.data = action.payload;
      })
      .addCase(loadCircle.rejected, (state, action) => {
        // Keep what was loaded: a failed refresh shouldn't hide the module.
        state.status = 'failed';
        logError(new Error(action.error.message ?? 'loadCircle failed'), 'circle/load');
      })
      .addCase(clearSession, () => initialState);
  },
});

export default circleSlice.reducer;
