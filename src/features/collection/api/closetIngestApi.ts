/**
 * closetIngestApi.ts — Collection feature API
 *
 * Bulk garment upload (`/closet/ingest`), port of zena
 * `src/services/api/closetIngest.ts`. The cut-out of each garment is done by
 * zena's `goryuz-closet` worker in the background, so the app only creates the
 * job, polls it, and approves or rejects it. Gems are charged on approval.
 */

import { ApiError, apiDelete, apiGet, apiPost } from '@api/client';

// ─── Types ────────────────────────────────────────────────────────────────────

/** Photos per upload — the server enforces the same cap. */
export const MAX_INGEST_PHOTOS = 10;

export type IngestJobStatus = 'processing' | 'ready' | 'failed' | 'consumed';

export interface IngestItem {
  id: string;
  name: string;
  category: string;
  status: 'pending' | 'ready' | 'failed';
  /** Servable path (`/api/images/...`), or null while not cut out yet. */
  imageData: string | null;
}

export interface IngestJob {
  id: string;
  status: IngestJobStatus;
  totalItems: number;
  readyItems: number;
  gemCost: number;
  /** Unix seconds. */
  createdAt: number | null;
  items: IngestItem[];
}

export interface IngestPhotoInput {
  imageUrl: string;
  mimeType: string;
  items: { name: string; category: string }[];
}

/**
 * A job still "processing" after this long is stuck, not slow: the worst
 * legitimate case (10 photos, ~30 garments) finishes well before. Same
 * threshold as zena's `useClosetIngest`.
 */
const STALL_AFTER_MS = 10 * 60 * 1000;

export function isJobStalled(job: Pick<IngestJob, 'status' | 'createdAt'>): boolean {
  return (
    job.status === 'processing'
    && !!job.createdAt
    && Date.now() - job.createdAt * 1000 > STALL_AFTER_MS
  );
}

/**
 * The `error` string the server put in its JSON body ("Insufficient tokens",
 * "Ingest in progress", "Ingest unavailable"…) — zena branches on these.
 */
export function ingestErrorOf(err: unknown): string | undefined {
  if (!(err instanceof ApiError)) return undefined;
  return (err.body as { error?: string } | undefined)?.error;
}

// ─── API calls ────────────────────────────────────────────────────────────────

/** Uploads a photo to R2 and returns its `/api/images/...` url. */
export async function uploadIngestPhoto(base64: string, mimeType: string): Promise<string> {
  const { url } = await apiPost<{ url: string }>('/images/upload', {
    imageData: `data:${mimeType};base64,${base64}`,
    folder: 'ingest',
  });
  return url;
}

export function createIngestJob(
  photos: IngestPhotoInput[],
): Promise<{ id: string; totalItems: number; gemCost: number }> {
  return apiPost('/closet/ingest', { photos });
}

/** Jobs still processing or waiting for the user's review. */
export function fetchIngestJobs(): Promise<IngestJob[]> {
  return apiGet<IngestJob[]>('/closet/ingest');
}

export function fetchIngestJob(jobId: string): Promise<IngestJob> {
  return apiGet<IngestJob>(`/closet/ingest/${jobId}`);
}

/** Adds the chosen garments to the closet. This is where gems are charged. */
export function approveIngestItems(jobId: string, itemIds: string[]): Promise<{ success: true }> {
  return apiPost(`/closet/ingest/${jobId}/approve`, { itemIds });
}

/** Re-queues whatever was not cut out. Free. */
export function retryIngestJob(jobId: string): Promise<IngestJob> {
  return apiPost<IngestJob>(`/closet/ingest/${jobId}/retry`, {});
}

/** Discards the job and its images. Free. */
export function rejectIngestJob(jobId: string): Promise<{ success: true }> {
  return apiDelete(`/closet/ingest/${jobId}`);
}

/** Redoes one garment's cut-out. Free. Returns the new image path. */
export async function regenerateIngestItem(jobId: string, itemId: string): Promise<string> {
  const { imageData } = await apiPost<{ imageData: string }>(
    `/closet/ingest/${jobId}/regenerate`,
    { itemId },
  );
  return imageData;
}
