import commonColors from '@theme/commonColors';
import { Theme, getCommonTheme } from '@theme/index';
import { BrandPalette, withAlpha } from '@theme/palettes';

// ─── Home module theme tokens ─────────────────────────────────────────────────

export interface HomeTheme extends Theme {
  home: {
    // Screen
    background: string;
    headlineText: string;
    subtitleText: string;

    // Top bar
    topBarBackground: string;
    topBarBorder: string;
    topBarText: string;
    topBarIcon: string;

    // Location pill
    locationPillBg: string;
    locationPillBorder: string;
    locationPinColor: string;

    // Gem badge
    gemBadgeBg: string;
    gemBadgeText: string;
    gemBadgeBorder: string;

    // Action cards
    cardBackground: string;
    cardBorder: string;
    cardTitle: string;
    cardDescription: string;
    cardIcon: string;
    cardArrow: string;

    // CTA card (shown when closet is empty)
    ctaCardBackground: string;
    ctaCardBorder: string;
    ctaCardIcon: string;

    // Bottom tab bar
    tabBarBackground: string;
    tabBarBorder: string;
    tabBarIcon: string;
    tabBarText: string;
    tabBarActiveIcon: string;
    tabBarActiveText: string;

    // FAB (create post button)
    fabBackground: string;
    fabIcon: string;

    // My Vision grid & publish sheet
    gridItemBorder: string;
    inputBackground: string;
    inputBorder: string;
    inputText: string;
    inputPlaceholder: string;
    primaryButton: string;
    primaryButtonText: string;

    // Collection color filter chips
    chipBackground: string;
    chipBorder: string;
    chipText: string;
    chipActiveBackground: string;
    chipActiveBorder: string;
    chipActiveText: string;

    // Drawer (always the active palette's `primary`, regardless of light/dark structure)
    drawerBackground: string;
    drawerBorder: string;
    drawerText: string;
    drawerSubtitle: string;
    drawerActiveBackground: string;
    drawerActiveText: string;
    drawerIcon: string;
    drawerActiveIcon: string;
    drawerCloseIcon: string;
    drawerBackdrop: string;

    // Inicio — nudge banners (avatar setup / first item)
    nudgeBackground: string;
    nudgeBorder: string;
    nudgeIcon: string;
    nudgeTitle: string;
    nudgeText: string;
    nudgeBrand: string;

    // Inicio — "first steps" checklist
    checklistBackground: string;
    checklistBorder: string;
    checklistTitle: string;
    checklistSubtitle: string;
    checklistChevron: string;
    rewardBadgeBackground: string;
    rewardBadgeText: string;
    rewardBoxBorder: string;
    progressTrack: string;
    progressFill: string;
    progressText: string;
    taskBackground: string;
    taskBorder: string;
    taskText: string;
    taskIconBackground: string;
    taskIcon: string;
    taskArrow: string;
    taskDoneBackground: string;
    taskDoneBorder: string;
    taskDoneIconBackground: string;
    taskDoneIcon: string;
    taskDoneText: string;
    claimButton: string;
    claimButtonText: string;

    // ── Inicio (redesign) ──
    // Stylist card: "¿Para qué ocasión te vestimos hoy?"
    stylistCardBackground: string;
    stylistCardTitle: string;
    stylistAccent: string;
    stylistInputBackground: string;
    stylistInputBorder: string;
    stylistInputText: string;
    stylistPlaceholder: string;
    stylistChipBorder: string;
    stylistChipText: string;
    stylistSendBackground: string;
    stylistSendIcon: string;
    // Quick access: one tint + ink per pillar
    quickLabel: string;
    quickTintAdd: string;
    quickInkAdd: string;
    quickTintCapsule: string;
    quickInkCapsule: string;
    quickTintCircular: string;
    quickInkCircular: string;
    quickTintAgenda: string;
    quickInkAgenda: string;
    lockBadgeBackground: string;
    lockBadgeIcon: string;
    lockBadgeRing: string;
    // Cards (today / week, shortcuts)
    panelBackground: string;
    panelBorder: string;
    panelTitle: string;
    panelMuted: string;
    panelSoft: string;
    selectedDayBackground: string;
    selectedDayText: string;
    planDot: string;
    todayIconBackground: string;
    weatherSun: string;
    weatherCloud: string;
    weatherRain: string;
    primaryChipBackground: string;
    primaryChipText: string;
    primaryChipIcon: string;
    // Compact "first steps"
    stepsBackground: string;
    stepsTrack: string;
    stepsFill: string;
    stepsBadgeBackground: string;
    stepsBadgeText: string;
    stepsRowBackground: string;
    linkText: string;
    // Shortcuts
    shortcutBackground: string;
    shortcutBorder: string;
    shortcutText: string;
    shortcutAddBorder: string;

    // Drawer "not visited yet" dot
    unvisitedDot: string;
    unvisitedDotRing: string;
  };
}

// ─── Light-structural variant — used by natural/moderno/elegancia ─────────────
// (every palette except `boutique`, the only one flagged `dark` in the reference)

function buildHomeLight(palette: BrandPalette): HomeTheme {
  const accent600 = palette.accent[600];
  const accent500 = palette.accent[500];
  const accent400 = palette.accent[400];
  const accent100 = palette.accent[100];
  // The reference's bare `accent` var (`bg-accent`, `border-accent`, …).
  const accentDefaultL = palette.accentDefault;

  return {
    ...getCommonTheme(palette),
    home: {
      background: commonColors.offWhite,
      headlineText: palette.primary,
      subtitleText: 'rgba(15,30,53,0.55)',

      topBarBackground: commonColors.white,
      topBarBorder: commonColors.grayLight,
      topBarText: palette.primary,
      topBarIcon: commonColors.grayDark,

      locationPillBg: commonColors.offWhite,
      locationPillBorder: '#F3F4F6',
      locationPinColor: accent500,

      // Gem/coin badge is a fixed purple in the reference — not theme-tied.
      gemBadgeBg: '#EDE9F7',
      gemBadgeText: '#5B21B6',
      gemBadgeBorder: '#C4B5FD',

      cardBackground: commonColors.white,
      cardBorder: commonColors.grayLight,
      cardTitle: palette.primary,
      cardDescription: commonColors.gray,
      cardIcon: accent600,
      cardArrow: commonColors.gray,

      ctaCardBackground: accent100,
      ctaCardBorder: accent400,
      ctaCardIcon: accent500,

      tabBarBackground: commonColors.white,
      tabBarBorder: commonColors.grayLight,
      tabBarIcon: commonColors.gray,
      tabBarText: commonColors.gray,
      tabBarActiveIcon: accent600,
      tabBarActiveText: accent600,

      fabBackground: accent600,
      fabIcon: commonColors.white,

      gridItemBorder: commonColors.grayLight,
      inputBackground: commonColors.slateBackground,
      inputBorder: commonColors.grayLight,
      inputText: palette.primary,
      inputPlaceholder: commonColors.gray,
      primaryButton: accent600,
      primaryButtonText: commonColors.white,
      chipBackground: commonColors.white,
      chipBorder: commonColors.grayLight,
      chipText: commonColors.grayDark,
      chipActiveBackground: accent600,
      chipActiveBorder: accent600,
      chipActiveText: commonColors.white,

      // Sidebar aside is always `bg-primary` in the reference, its active nav
      // item always `bg-[#1F2937]` (fixed slate) with white text/icon — only
      // the `dark` class (boutique only) swaps that text/icon to the accent.
      drawerBackground: palette.primary,
      drawerBorder: 'transparent',
      drawerText: commonColors.gray,
      drawerSubtitle: palette.accentDefault,
      drawerActiveBackground: commonColors.darkCard,
      drawerActiveText: commonColors.white,
      drawerIcon: commonColors.gray,
      drawerActiveIcon: commonColors.white,
      drawerCloseIcon: commonColors.gray,
      drawerBackdrop: withAlpha(palette.primary, 0.4),

      nudgeBackground: withAlpha(accentDefaultL, 0.1),
      nudgeBorder: accentDefaultL,
      nudgeIcon: accentDefaultL,
      nudgeTitle: '#1F2937',
      nudgeText: '#4B5563',
      nudgeBrand: palette.primary,

      checklistBackground: commonColors.white,
      checklistBorder: '#F3F4F6',
      checklistTitle: palette.primary,
      checklistSubtitle: commonColors.grayDark,
      checklistChevron: commonColors.gray,
      rewardBadgeBackground: '#FAF5FF',
      rewardBadgeText: '#7E22CE',
      rewardBoxBorder: '#F3E8FF',
      progressTrack: '#F3F4F6',
      progressFill: accentDefaultL,
      progressText: commonColors.grayDark,
      taskBackground: commonColors.offWhite,
      taskBorder: '#F3F4F6',
      taskText: '#374151',
      taskIconBackground: commonColors.white,
      taskIcon: accentDefaultL,
      taskArrow: '#D1D5DB',
      taskDoneBackground: '#F0FDF4',
      taskDoneBorder: '#BBF7D0',
      taskDoneIconBackground: '#22C55E',
      taskDoneIcon: commonColors.white,
      taskDoneText: commonColors.gray,
      claimButton: accentDefaultL,
      claimButtonText: commonColors.white,

      // ── Inicio (redesign) ──
      stylistCardBackground: palette.primary,
      stylistCardTitle: commonColors.white,
      stylistAccent: palette.accent[300],
      stylistInputBackground: withAlpha(commonColors.white, 0.08),
      stylistInputBorder: withAlpha(commonColors.white, 0.14),
      stylistInputText: commonColors.white,
      stylistPlaceholder: withAlpha(commonColors.white, 0.55),
      stylistChipBorder: withAlpha(palette.accent[300], 0.45),
      stylistChipText: palette.accent[200],
      stylistSendBackground: palette.accent[300],
      stylistSendIcon: palette.primary,
      quickLabel: palette.primary,
      quickTintAdd: commonColors.tintSand,
      quickInkAdd: commonColors.inkSand,
      quickTintCapsule: commonColors.tintSage,
      quickInkCapsule: commonColors.inkSage,
      quickTintCircular: commonColors.tintRose,
      quickInkCircular: commonColors.inkRose,
      quickTintAgenda: commonColors.tintSky,
      quickInkAgenda: commonColors.inkSky,
      lockBadgeBackground: palette.primary,
      lockBadgeIcon: commonColors.white,
      lockBadgeRing: commonColors.offWhite,
      panelBackground: commonColors.white,
      panelBorder: palette.accent[200],
      panelTitle: palette.primary,
      panelMuted: palette.accent[700],
      panelSoft: palette.accent[50],
      selectedDayBackground: palette.primary,
      selectedDayText: commonColors.white,
      planDot: palette.accent[600],
      todayIconBackground: palette.accent[100],
      weatherSun: commonColors.weatherSun,
      weatherCloud: commonColors.weatherCloud,
      weatherRain: commonColors.weatherRain,
      primaryChipBackground: palette.primary,
      primaryChipText: commonColors.white,
      primaryChipIcon: palette.accent[300],
      stepsBackground: palette.accent[100],
      stepsTrack: palette.accent[200],
      stepsFill: palette.accent[600],
      stepsBadgeBackground: palette.primary,
      stepsBadgeText: palette.accent[200],
      stepsRowBackground: commonColors.white,
      linkText: palette.accent[700],
      shortcutBackground: commonColors.white,
      shortcutBorder: palette.accent[200],
      shortcutText: palette.primary,
      shortcutAddBorder: palette.accent[300],

      unvisitedDot: accent600,
      unvisitedDotRing: commonColors.white,
    },
  };
}

// ─── Dark-structural variant — used only by `boutique` ────────────────────────

function buildHomeDark(palette: BrandPalette): HomeTheme {
  const { accentDefault } = palette;
  const accent400 = palette.accent[400];

  return {
    ...getCommonTheme(palette),
    home: {
      background: commonColors.darkSurface,
      headlineText: commonColors.white,
      subtitleText: 'rgba(255,255,255,0.55)',

      topBarBackground: commonColors.darkCard,
      topBarBorder: commonColors.darkBorder,
      topBarText: commonColors.white,
      topBarIcon: 'rgba(255,255,255,0.60)',

      locationPillBg: commonColors.darkCard,
      locationPillBorder: commonColors.darkBorder,
      locationPinColor: accent400,

      gemBadgeBg: '#2D1B69',
      gemBadgeText: '#C4B5FD',
      gemBadgeBorder: '#4C1D95',

      cardBackground: commonColors.darkCard,
      cardBorder: commonColors.darkBorder,
      cardTitle: commonColors.white,
      cardDescription: 'rgba(255,255,255,0.55)',
      cardIcon: accent400,
      cardArrow: 'rgba(255,255,255,0.35)',

      ctaCardBackground: withAlpha(accentDefault, 0.15),
      ctaCardBorder: accent400,
      ctaCardIcon: accent400,

      tabBarBackground: commonColors.darkCard,
      tabBarBorder: commonColors.darkBorder,
      tabBarIcon: 'rgba(255,255,255,0.40)',
      tabBarText: 'rgba(255,255,255,0.40)',
      tabBarActiveIcon: accentDefault,
      tabBarActiveText: accentDefault,

      fabBackground: accentDefault,
      fabIcon: commonColors.white,

      gridItemBorder: commonColors.darkBorder,
      inputBackground: commonColors.darkSurface,
      inputBorder: commonColors.darkBorder,
      inputText: commonColors.offWhite,
      inputPlaceholder: commonColors.grayDark,
      primaryButton: accentDefault,
      primaryButtonText: commonColors.white,
      chipBackground: commonColors.darkCard,
      chipBorder: commonColors.darkBorder,
      chipText: commonColors.gray,
      chipActiveBackground: accentDefault,
      chipActiveBorder: accentDefault,
      chipActiveText: commonColors.white,

      drawerBackground: palette.primary,
      drawerBorder: 'transparent',
      drawerText: commonColors.gray,
      drawerSubtitle: accentDefault,
      drawerActiveBackground: commonColors.darkCard,
      // `dark:text-accent` wins over the plain `text-white` once the `dark`
      // class is active — only true for boutique.
      drawerActiveText: accentDefault,
      drawerIcon: commonColors.gray,
      drawerActiveIcon: accentDefault,
      drawerCloseIcon: commonColors.gray,
      drawerBackdrop: 'rgba(0,0,0,0.60)',

      nudgeBackground: withAlpha(accentDefault, 0.2),
      nudgeBorder: accentDefault,
      nudgeIcon: accentDefault,
      nudgeTitle: commonColors.grayLight,
      nudgeText: '#D1D5DB',
      nudgeBrand: accentDefault,

      checklistBackground: commonColors.darkSurface,
      checklistBorder: commonColors.darkCard,
      checklistTitle: commonColors.white,
      checklistSubtitle: commonColors.gray,
      checklistChevron: commonColors.gray,
      rewardBadgeBackground: 'rgba(59,7,100,0.3)',
      rewardBadgeText: '#D8B4FE',
      rewardBoxBorder: 'rgba(88,28,135,0.4)',
      progressTrack: commonColors.darkCard,
      progressFill: accentDefault,
      progressText: commonColors.gray,
      taskBackground: 'rgba(31,41,55,0.5)',
      taskBorder: commonColors.darkCard,
      taskText: commonColors.grayLight,
      taskIconBackground: commonColors.darkSurface,
      taskIcon: accentDefault,
      taskArrow: '#4B5563',
      taskDoneBackground: 'rgba(5,46,22,0.2)',
      taskDoneBorder: 'rgba(20,83,45,0.4)',
      taskDoneIconBackground: '#22C55E',
      taskDoneIcon: commonColors.white,
      taskDoneText: commonColors.grayDark,
      claimButton: accentDefault,
      claimButtonText: commonColors.white,

      // ── Inicio (redesign) ──
      stylistCardBackground: commonColors.darkCard,
      stylistCardTitle: commonColors.white,
      stylistAccent: accent400,
      stylistInputBackground: withAlpha(commonColors.white, 0.06),
      stylistInputBorder: commonColors.darkBorder,
      stylistInputText: commonColors.white,
      stylistPlaceholder: withAlpha(commonColors.white, 0.5),
      stylistChipBorder: withAlpha(accent400, 0.45),
      stylistChipText: palette.accent[200],
      stylistSendBackground: accent400,
      stylistSendIcon: commonColors.darkSurface,
      quickLabel: commonColors.white,
      quickTintAdd: commonColors.tintSandDark,
      quickInkAdd: commonColors.inkSandDark,
      quickTintCapsule: commonColors.tintSageDark,
      quickInkCapsule: commonColors.inkSageDark,
      quickTintCircular: commonColors.tintRoseDark,
      quickInkCircular: commonColors.inkRoseDark,
      quickTintAgenda: commonColors.tintSkyDark,
      quickInkAgenda: commonColors.inkSkyDark,
      lockBadgeBackground: accent400,
      lockBadgeIcon: commonColors.darkSurface,
      lockBadgeRing: commonColors.darkSurface,
      panelBackground: commonColors.darkCard,
      panelBorder: commonColors.darkBorder,
      panelTitle: commonColors.white,
      panelMuted: withAlpha(commonColors.white, 0.65),
      panelSoft: withAlpha(commonColors.white, 0.05),
      selectedDayBackground: accent400,
      selectedDayText: commonColors.darkSurface,
      planDot: accent400,
      todayIconBackground: withAlpha(accent400, 0.15),
      weatherSun: commonColors.weatherSunDark,
      weatherCloud: commonColors.weatherCloudDark,
      weatherRain: commonColors.weatherRainDark,
      primaryChipBackground: accent400,
      primaryChipText: commonColors.darkSurface,
      primaryChipIcon: commonColors.darkSurface,
      stepsBackground: commonColors.darkCard,
      stepsTrack: commonColors.darkBorder,
      stepsFill: accent400,
      stepsBadgeBackground: accent400,
      stepsBadgeText: commonColors.darkSurface,
      stepsRowBackground: withAlpha(commonColors.white, 0.05),
      linkText: accent400,
      shortcutBackground: commonColors.darkCard,
      shortcutBorder: commonColors.darkBorder,
      shortcutText: commonColors.white,
      shortcutAddBorder: withAlpha(accent400, 0.5),

      unvisitedDot: accentDefault,
      unvisitedDotRing: commonColors.darkCard,
    },
  };
}

export function getHomeTheme(palette: BrandPalette): HomeTheme {
  return palette.dark ? buildHomeDark(palette) : buildHomeLight(palette);
}
