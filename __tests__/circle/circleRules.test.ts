import {
  bankFromClabe,
  circleLocale,
  formatMoney,
  isValidClabe,
  isValidRfc,
  maskClabe,
} from '@features/circle/circleRules';

// Same cases as zena `tests/unit/lib/ambassadors.test.ts`, so both sides agree.
describe('CLABE', () => {
  it('checks length and the 3-7-1 check digit', () => {
    expect(isValidClabe('032180000118359719')).toBe(true);
    expect(isValidClabe('0321 8000 0118 3597 19')).toBe(true);
    expect(isValidClabe('032180000118359718')).toBe(false);
    expect(isValidClabe('03218000011835971')).toBe(false);
  });

  it('names the bank from the first three digits', () => {
    expect(bankFromClabe('012180000118359719')).toBe('BBVA México');
    expect(bankFromClabe('999180000118359719')).toBeNull();
  });

  it('masks all but the last four digits', () => {
    expect(maskClabe('032180000118359719')).toBe('•••• 9719');
    expect(maskClabe(null)).toBeNull();
  });
});

describe('RFC', () => {
  it('accepts a person (13) or a company (12)', () => {
    expect(isValidRfc('GODE561231GR8')).toBe(true);
    expect(isValidRfc('ABC010101AB1')).toBe(true);
    expect(isValidRfc('12345')).toBe(false);
  });
});

describe('formatMoney', () => {
  it('formats cents in the currency', () => {
    expect(formatMoney(12345, 'mxn', 'es-MX')).toMatch(/123\.45/);
  });

  it('falls back when the currency code is unknown to Intl', () => {
    expect(formatMoney(500, 'xx', 'es-MX')).toBe('5.00 XX');
  });
});

describe('circleLocale', () => {
  it('defaults to Mexican Spanish', () => {
    expect(circleLocale('es')).toBe('es-MX');
    expect(circleLocale(undefined)).toBe('es-MX');
    expect(circleLocale('en')).toBe('en-US');
    expect(circleLocale('pt')).toBe('pt-BR');
  });
});
