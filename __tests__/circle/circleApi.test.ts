import { ApiError, apiGet } from '@api/client';
import { fetchAmbassadorSelf } from '@features/circle/api/circleApi';

jest.mock('@api/client', () => {
  function MockApiError(this: any, status: number, endpoint: string, message: string, body?: unknown) {
    Object.assign(this, { status, endpoint, message, body });
  }
  MockApiError.prototype = Object.create(Error.prototype);
  return { ApiError: MockApiError, apiGet: jest.fn(), apiPost: jest.fn(), apiDelete: jest.fn() };
});

const mockGet = apiGet as jest.Mock;

describe('fetchAmbassadorSelf', () => {
  beforeEach(() => mockGet.mockReset());

  it('asks for /ambassador/me with 404 as a quiet status', async () => {
    mockGet.mockResolvedValue({ code: 'ANA' });
    await expect(fetchAmbassadorSelf()).resolves.toEqual({ code: 'ANA' });
    expect(mockGet).toHaveBeenCalledWith('/ambassador/me', { quietStatuses: [404] });
  });

  it('returns null for a non-ambassador (404)', async () => {
    mockGet.mockRejectedValue(new ApiError(404, '/ambassador/me', 'x'));
    await expect(fetchAmbassadorSelf()).resolves.toBeNull();
  });

  it('rethrows other failures', async () => {
    mockGet.mockRejectedValue(new ApiError(500, '/ambassador/me', 'x'));
    await expect(fetchAmbassadorSelf()).rejects.toBeInstanceOf(ApiError);
  });
});
