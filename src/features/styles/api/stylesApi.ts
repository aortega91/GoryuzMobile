import { apiGet, apiPost, apiPut, apiDelete } from '@api/client';
import { Occasion } from '@features/schedule/types';
import { Outfit, OutfitKind, TechSheet } from '../types';

type RawOutfit = Partial<Outfit> & {
  id: string;
  name: string;
  kind?: OutfitKind | null;
  tags?: string[] | null;
};

function normalise(raw: RawOutfit): Outfit {
  return {
    id: raw.id,
    name: raw.name,
    imageData: raw.imageData ?? null,
    items: raw.items ?? [],
    tags: raw.tags ?? [],
    rating: raw.rating ?? null,
    source: raw.source ?? null,
    createdAt: raw.createdAt ?? '',
    kind: raw.kind ?? 'outfit',
    designPrompt: raw.designPrompt ?? null,
    techSheet: raw.techSheet ?? null,
    capsuleCategory: raw.capsuleCategory ?? null,
  };
}

export async function fetchOutfits(): Promise<Outfit[]> {
  const data = await apiGet<RawOutfit[]>('/outfits');
  return data.map(normalise);
}

export interface CreateOutfitParams {
  name: string;
  itemIds: string[];
  /** Base64 data URL — the backend uploads it to R2 */
  imageData?: string;
  kind?: OutfitKind;
  source?: 'manual' | 'ai';
  designPrompt?: string;
  techSheet?: TechSheet | null;
  /** Only stored by the backend when kind is 'capsule' */
  capsuleCategory?: Occasion;
}

function postOutfit(params: CreateOutfitParams): Promise<{ id: string }> {
  return apiPost<{ id: string }>('/outfits', {
    name: params.name,
    items: params.itemIds.map(itemId => ({ id: itemId })),
    imageData: params.imageData,
    kind: params.kind,
    source: params.source,
    designPrompt: params.designPrompt,
    techSheet: params.techSheet,
    capsuleCategory: params.capsuleCategory,
  });
}

export async function createOutfit(params: CreateOutfitParams): Promise<Outfit> {
  const { id } = await postOutfit(params);
  const all = await fetchOutfits();
  const created = all.find(o => o.id === id);
  if (!created) throw new Error('Created outfit not found after fetch');
  return created;
}

/** Name of each saved idea: the first line of the prompt, numbered when several (zena). */
export function capsuleIdeaNames(prompt: string, total: number): string[] {
  const base = prompt.split('\n')[0].slice(0, 40).trim();
  return Array.from({ length: total }, (_, i) => (total > 1 ? `${base} ${i + 1}` : base));
}

/**
 * Saves "Crear ideas" results into Atuendos › Cápsula (zena handleSaveIdeas).
 * One at a time: each is a multi-MB upload to R2 and the grid keeps the ideas'
 * order. A failed idea doesn't stop the rest. The list is fetched once at the
 * end instead of after every idea.
 */
export async function saveCapsuleIdeas(
  ideas: { imageData: string; name: string }[],
  prompt: string,
  category: Occasion,
): Promise<{ saved: number; outfits: Outfit[] | null }> {
  const saved = await ideas.reduce<Promise<number>>(
    (prev, idea) =>
      prev.then(n =>
        postOutfit({
          name: idea.name,
          itemIds: [],
          imageData: idea.imageData,
          kind: 'capsule',
          source: 'ai',
          designPrompt: prompt,
          capsuleCategory: category,
        }).then(
          () => n + 1,
          // Already logged to Crashlytics by apiRequest; keep saving the others.
          () => n,
        ),
      ),
    Promise.resolve(0),
  );
  if (saved === 0) return { saved, outfits: null };
  try {
    return { saved, outfits: await fetchOutfits() };
  } catch {
    return { saved, outfits: null };
  }
}

export interface OutfitPatch {
  name?: string;
  rating?: number | null;
  tags?: string[];
  /** New preview — base64 data URL or an R2 URL */
  imageData?: string;
  techSheet?: TechSheet | null;
}

/**
 * PUT /outfits/:id only touches the fields present in the body. Returns the
 * stored values (e.g. `imageUrl` once a base64 preview was uploaded to R2).
 */
export function updateOutfit(
  id: string,
  patch: OutfitPatch,
): Promise<{ success: boolean; id: string; imageUrl?: string } & OutfitPatch> {
  return apiPut(`/outfits/${id}`, patch);
}

export async function deleteOutfit(id: string): Promise<void> {
  await apiDelete(`/outfits/${id}`);
}

/**
 * @deprecated zena never shipped `/outfits/suggest`. Only the dormant Discover
 * module still imports this; the AI suggestions come from the stylist chat (/gemini/chat).
 */
export async function suggestOutfit(params: {
  prompt: string;
  closetItemIds: string[];
}): Promise<{ itemIds: string[]; name: string }> {
  return apiPost<{ itemIds: string[]; name: string }>('/outfits/suggest', params);
}
