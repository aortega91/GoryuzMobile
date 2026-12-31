/**
 * adUnits.ts — which AdMob ad units this build uses.
 *
 * Release builds read ours from `.env.production`; without them the format is
 * off. Debug builds use Google's demo units, because loading our real ones in
 * development counts as invalid traffic and can suspend the AdMob account.
 * Demo units never call our server, so to test the gems end to end put the
 * preview rewarded unit AND this phone's test device id in `.env`.
 */

import { Platform } from 'react-native';
import Config from 'react-native-config';
import { TestIds } from 'react-native-google-mobile-ads';

const pick = (android?: string, ios?: string) =>
  (Platform.OS === 'ios' ? ios : android)?.trim() || null;

/** Printed by the SDK in logcat / the Xcode console on the first ad request. */
export const TEST_DEVICE_IDS = (Config.ADMOB_TEST_DEVICE_IDS ?? '')
  .split(',')
  .map(id => id.trim())
  .filter(Boolean);

const realRewarded = pick(Config.ADMOB_ANDROID_REWARDED_ID, Config.ADMOB_IOS_REWARDED_ID);

export const INTERSTITIAL_UNIT_ID: string | null = __DEV__
  ? TestIds.INTERSTITIAL
  : pick(Config.ADMOB_ANDROID_INTERSTITIAL_ID, Config.ADMOB_IOS_INTERSTITIAL_ID);

export const REWARDED_UNIT_ID: string | null =
  __DEV__ && !(realRewarded && TEST_DEVICE_IDS.length > 0) ? TestIds.REWARDED : realRewarded;
