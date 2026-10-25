import { createSlice, PayloadAction } from '@reduxjs/toolkit';

import { clearSession } from '@features/auth/sessionSlice';

/**
 * Failed bulk-upload banners the user closed. Persisted (zena keeps it in
 * localStorage) because the closet unmounts on every module switch: without
 * it the red banner came back each time the user returned.
 */
export interface ClosetIngestState {
  dismissedJobIds: string[];
}

const initialState: ClosetIngestState = {
  dismissedJobIds: [],
};

/** Only the latest are kept, so the list cannot grow without bound. */
const MAX_DISMISSED = 30;

const closetIngestSlice = createSlice({
  name: 'closetIngest',
  initialState,
  reducers: {
    dismissIngestJob(state, action: PayloadAction<string>) {
      if (state.dismissedJobIds.includes(action.payload)) return;
      state.dismissedJobIds = [...state.dismissedJobIds, action.payload].slice(-MAX_DISMISSED);
    },
  },
  extraReducers: builder => {
    builder.addCase(clearSession, () => initialState);
  },
});

export const { dismissIngestJob } = closetIngestSlice.actions;
export default closetIngestSlice.reducer;
