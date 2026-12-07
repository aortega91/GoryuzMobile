import { Platform } from 'react-native';

/**
 * Whether the app may lead the user to buy a plan or gems.
 *
 * Off on Android: purchases go through zena's web checkout (the Subscription
 * WebView), and Google Play's Payments policy forbids selling digital goods
 * outside Play Billing. Until Billing is integrated, Android shows the plan and
 * what each feature needs, but no way to buy. Flip this back once it is.
 */
export const purchasesEnabled = Platform.OS !== 'android';
