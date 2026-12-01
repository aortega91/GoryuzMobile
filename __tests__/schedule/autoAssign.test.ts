import { ApiError, apiPost } from '@api/client';
import {
  classifyAutoAssignError,
  initialStartKey,
  rangeKeys,
  splitEligibleDays,
  wearableOutfits,
} from '@features/schedule/autoAssign';
import { proposeAutoAssign } from '@features/schedule/api/autoAssignApi';
import { ScheduleOutfit } from '@features/schedule/types';

jest.mock('@api/client', () => {
  function MockApiError(this: any, status: number, endpoint: string, message: string, body?: unknown) {
    Object.assign(this, { status, endpoint, message, body });
  }
  MockApiError.prototype = Object.create(Error.prototype);
  return { ApiError: MockApiError, apiPost: jest.fn() };
});

const mockPost = apiPost as jest.Mock;

const outfit = (id: string, kind?: string): ScheduleOutfit => ({
  id,
  name: id,
  imageData: null,
  items: [],
  kind,
});

describe('wearableOutfits', () => {
  it('keeps outfit, capsule, mix and kind-less outfits, drops beauty', () => {
    const list = [outfit('a'), outfit('b', 'beauty'), outfit('c', 'capsule'), outfit('d', 'mix'), outfit('e', 'outfit')];
    expect(wearableOutfits(list).map(o => o.id)).toEqual(['a', 'c', 'd', 'e']);
  });
});

describe('initialStartKey', () => {
  it('never starts before today', () => {
    expect(initialStartKey(new Date(2026, 10, 20), '2026-12-01')).toBe('2026-12-01');
  });

  it('starts on the Agenda day when it is in the future', () => {
    expect(initialStartKey(new Date(2026, 11, 5), '2026-12-01')).toBe('2026-12-05');
  });
});

describe('rangeKeys', () => {
  it('crosses month and year ends', () => {
    expect(rangeKeys('2026-12-30', 4)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
  });
});

describe('splitEligibleDays', () => {
  it('skips days that already hold the cap', () => {
    const counts: Record<string, number> = { '2026-12-02': 3, '2026-12-03': 2 };
    const result = splitEligibleDays(
      ['2026-12-01', '2026-12-02', '2026-12-03'],
      key => counts[key] ?? 0,
      3,
    );
    expect(result).toEqual({ eligible: ['2026-12-01', '2026-12-03'], fullCount: 1 });
  });
});

describe('classifyAutoAssignError', () => {
  it('maps 402 to insufficient gems', () => {
    const err = new ApiError(402, '/gemini/auto-assign', 'x', { error: 'Insufficient tokens' });
    expect(classifyAutoAssignError(err)).toEqual({ kind: 'insufficient' });
  });

  it('maps 409 to no outfits', () => {
    const err = new ApiError(409, '/gemini/auto-assign', 'x', { error: 'No tienes atuendos guardados para asignar.' });
    expect(classifyAutoAssignError(err).kind).toBe('noOutfits');
  });

  it('hides machine-readable errors such as plan_restricted', () => {
    const err = new ApiError(403, '/gemini/auto-assign', 'x', { error: 'Plan restricted', code: 'plan_restricted' });
    expect(classifyAutoAssignError(err)).toEqual({ kind: 'other' });
  });

  it('passes other server messages through', () => {
    const err = new ApiError(500, '/gemini/auto-assign', 'x', { error: 'La IA no respondió' });
    expect(classifyAutoAssignError(err)).toEqual({ kind: 'other', message: 'La IA no respondió' });
  });

  it('treats non-API failures as generic', () => {
    expect(classifyAutoAssignError(new Error('boom'))).toEqual({ kind: 'other' });
  });
});

describe('proposeAutoAssign', () => {
  beforeEach(() => mockPost.mockReset());

  it('posts the days and motive and returns the assignments', async () => {
    const assignments = [{ date: '2026-12-01', outfitId: 'a', occasion: 'work', reason: 'r' }];
    mockPost.mockResolvedValue({ assignments });
    const input = {
      motive: 'oficina',
      days: [{ date: '2026-12-01', weather: { type: 'sunny', min: 10, max: 20 } }],
    };
    await expect(proposeAutoAssign(input)).resolves.toEqual(assignments);
    expect(mockPost).toHaveBeenCalledWith('/gemini/auto-assign', input);
  });
});
