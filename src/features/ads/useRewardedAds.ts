import { useSelector } from 'react-redux';

import { RootState } from '@utilities/store';
import { REWARDED_UNIT_ID } from './adUnits';
import { selectShowAds } from './adsService';
import type { AdsStatus } from './api/adsApi';

/** The rewarded-ad offer for this user, or null when there is none to make. */
function useRewardedAds(): AdsStatus['rewarded'] | null {
  const showAds = useSelector(selectShowAds);
  const rewarded = useSelector((state: RootState) => state.ads.status?.rewarded);
  return showAds && REWARDED_UNIT_ID && rewarded?.enabled ? rewarded : null;
}

export default useRewardedAds;
