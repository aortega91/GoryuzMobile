/**
 * Phone country codes — mirror of zena `src/constants/countries.ts`: the
 * countries with their own currency in the profile, plus their dial code.
 */
export const COUNTRIES = [
  { code: 'MX', dial: '+52' },
  { code: 'CL', dial: '+56' },
  { code: 'BR', dial: '+55' },
  { code: 'CO', dial: '+57' },
  { code: 'US', dial: '+1' },
  { code: 'CA', dial: '+1' },
] as const;

export type CountryCode = (typeof COUNTRIES)[number]['code'];

/** zena's number check (the code goes in its own field). */
export const PHONE_NUMBER_REGEX = /^[\d\s\-()]{6,20}$/;

/** Unique dial codes (+1 is shared by US and CA), longest first. */
const DIAL_CODES = Array.from(new Set(COUNTRIES.map(c => c.dial))).sort((a, b) => b.length - a.length);

/** A country's default dial code; MX is the rest of the app's default. */
export function dialCodeForCountry(country?: string | null): string {
  return COUNTRIES.find(c => c.code === country)?.dial ?? '+52';
}

/**
 * Splits a phone saved before the code had its own column. A number that
 * doesn't start with a known code is kept whole as the national number —
 * the least destructive reading (zena).
 */
export function splitPhone(phone?: string | null, country?: string | null): { dial: string; number: string } {
  const raw = (phone ?? '').trim();
  const match = DIAL_CODES.find(dial => raw.startsWith(dial));
  if (match) return { dial: match, number: raw.slice(match.length).trim() };
  return { dial: dialCodeForCountry(country), number: raw };
}

/**
 * Which country to show for a dial code. Only the code is stored, and +1 is
 * shared, so the profile's country breaks the tie (US otherwise).
 */
export function countryForDial(dial: string, country?: string | null): CountryCode {
  const matches = COUNTRIES.filter(c => c.dial === dial);
  return (matches.find(c => c.code === country) ?? matches[0] ?? COUNTRIES[0]).code;
}

export const dialForCountry = (code: CountryCode) => COUNTRIES.find(c => c.code === code)?.dial ?? '+52';
