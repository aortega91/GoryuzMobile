import { apiGet, apiPost } from '@api/client';
import { capsuleIdeaNames, saveCapsuleIdeas } from '@features/styles/api/stylesApi';

jest.mock('@api/client', () => ({
  apiGet: jest.fn(),
  apiPost: jest.fn(),
  apiPut: jest.fn(),
  apiDelete: jest.fn(),
}));

const mockGet = apiGet as jest.Mock;
const mockPost = apiPost as jest.Mock;

describe('capsuleIdeaNames', () => {
  it('uses the first prompt line, cut to 40 chars', () => {
    expect(capsuleIdeaNames('Boda en la playa al atardecer con amigos de la uni\nmás detalles', 1)).toEqual([
      'Boda en la playa al atardecer con amigos',
    ]);
  });

  it('numbers the ideas when there are several', () => {
    expect(capsuleIdeaNames('Cena', 3)).toEqual(['Cena 1', 'Cena 2', 'Cena 3']);
  });
});

describe('saveCapsuleIdeas', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('posts each idea as a capsule, in order, then fetches the list once', async () => {
    const order: string[] = [];
    mockPost.mockImplementation((_path: string, body: { name: string }) => {
      order.push(body.name);
      return Promise.resolve({ id: body.name });
    });
    mockGet.mockResolvedValue([{ id: 'a', name: 'A', kind: 'capsule', capsuleCategory: 'work' }]);

    const result = await saveCapsuleIdeas(
      [
        { imageData: 'data:image/png;base64,1', name: 'Idea 1' },
        { imageData: 'data:image/png;base64,2', name: 'Idea 2' },
      ],
      'Idea',
      'work',
    );

    expect(order).toEqual(['Idea 1', 'Idea 2']);
    expect(mockPost).toHaveBeenCalledWith('/outfits', {
      name: 'Idea 1',
      items: [],
      imageData: 'data:image/png;base64,1',
      kind: 'capsule',
      source: 'ai',
      designPrompt: 'Idea',
      techSheet: undefined,
      capsuleCategory: 'work',
    });
    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(result.saved).toBe(2);
    expect(result.outfits?.[0]).toMatchObject({ kind: 'capsule', capsuleCategory: 'work' });
  });

  it('keeps saving after one fails and counts only the saved ones', async () => {
    mockPost.mockRejectedValueOnce(new Error('upload failed')).mockResolvedValueOnce({ id: 'b' });
    mockGet.mockResolvedValue([]);

    const result = await saveCapsuleIdeas(
      [
        { imageData: 'x', name: 'A' },
        { imageData: 'y', name: 'B' },
      ],
      'p',
      'casual',
    );

    expect(mockPost).toHaveBeenCalledTimes(2);
    expect(result.saved).toBe(1);
  });

  it('skips the refetch when nothing was saved', async () => {
    mockPost.mockRejectedValue(new Error('down'));

    const result = await saveCapsuleIdeas([{ imageData: 'x', name: 'A' }], 'p', 'casual');

    expect(result).toEqual({ saved: 0, outfits: null });
    expect(mockGet).not.toHaveBeenCalled();
  });
});

describe('outfit normalisation', () => {
  it('defaults capsuleCategory to null for other kinds', async () => {
    const { fetchOutfits } = jest.requireActual('@features/styles/api/stylesApi');
    mockGet.mockResolvedValue([{ id: 'o', name: 'Outfit' }]);
    const [outfit] = await fetchOutfits();
    expect(outfit.kind).toBe('outfit');
    expect(outfit.capsuleCategory).toBeNull();
  });
});
