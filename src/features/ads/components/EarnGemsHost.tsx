import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { AppDispatch, RootState } from '@utilities/store';
import { loadAdsStatus } from '../adsSlice';
import { preloadInterstitial, selectShowAds } from '../adsService';
import { subscribeEarnGems } from '../earnGems';
import useRewardedAds from '../useRewardedAds';
import EarnGemsSheet from './EarnGemsSheet';

interface Props {
  onViewPlan: () => void;
}

/**
 * Mounted once (Home). Starts the ads for the users who see them — nobody else
 * loads the SDK or gets the consent form — and shows the "Gana gemas" sheet.
 */
function EarnGemsHost({ onViewPlan }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const profileId = useSelector((state: RootState) => state.profile.data?.id);
  const plan = useSelector((state: RootState) => state.profile.data?.plan);
  const showAds = useSelector(selectShowAds);
  const rewarded = useRewardedAds();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (profileId) dispatch(loadAdsStatus());
  }, [dispatch, profileId, plan]);

  useEffect(() => {
    if (showAds) preloadInterstitial();
  }, [showAds]);

  useEffect(() => subscribeEarnGems(() => setOpen(true)), []);

  if (!open || !rewarded) return null;
  return <EarnGemsSheet rewarded={rewarded} onViewPlan={onViewPlan} onClose={() => setOpen(false)} />;
}

export default EarnGemsHost;
