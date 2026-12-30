/**
 * Beauty questionnaire options — ids mirror zena `src/constants/beautyOptions.ts`
 * exactly: the server translates each id into the prompt text itself
 * (`describeBeautyAnswers`), so an id it doesn't know is silently dropped.
 * Labels live in i18n under `styles.beautyOpt.<question>.<id>`.
 */

export type BeautyQuestion =
  | 'hairMode'
  | 'faceShape'
  | 'hairTexture'
  | 'hairThickness'
  | 'beardDensity'
  | 'skinType'
  | 'lipThickness'
  | 'eyeStyle'
  | 'nailThickness'
  | 'nailLength';

export const BEAUTY_OPTIONS: Record<BeautyQuestion, string[]> = {
  hairMode: ['hair', 'beard', 'both'],
  faceShape: ['oval', 'round', 'square', 'heart', 'long'],
  hairTexture: ['straight', 'wavy', 'curly', 'afro'],
  hairThickness: ['fine', 'medium', 'thick'],
  beardDensity: ['low', 'medium', 'full'],
  skinType: ['combination', 'oily', 'dry', 'sensitive'],
  lipThickness: ['thin', 'medium', 'full'],
  eyeStyle: ['smokey', 'liner', 'cat-eye', 'natural'],
  nailThickness: ['thin', 'medium', 'strong'],
  nailLength: ['short', 'medium', 'long', 'extra-long'],
};

export const NAIL_TARGETS = ['hands', 'feet'] as const;
export const NAIL_SHAPES = ['almond', 'stiletto', 'square', 'coffin'] as const;

