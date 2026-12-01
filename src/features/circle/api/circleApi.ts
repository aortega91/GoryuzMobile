import { ApiError, apiDelete, apiGet, apiPost } from '@api/client';
import { AmbassadorSelf, ContractFileKind, EditableField } from '../types';

/**
 * zena `GET /ambassador/me`. `null` when the account is not an active
 * ambassador (404) — then the module doesn't exist for them. That 404 is the
 * normal answer for almost everyone, so it is never logged.
 */
export async function fetchAmbassadorSelf(): Promise<AmbassadorSelf | null> {
  try {
    return await apiGet<AmbassadorSelf>('/ambassador/me', { quietStatuses: [404] });
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 401)) return null;
    throw err;
  }
}

/** Fills the fields they are missing; the server ignores ones that have a value. */
export async function updateAmbassadorSelf(
  fields: Partial<Record<EditableField, string>>,
): Promise<void> {
  await apiPost('/ambassador/me', fields);
}

/** One screenshot per completed task of the current month. 409 over the target, 413 > 8 MB. */
export async function uploadEvidence(
  taskId: string,
  image: { base64: string; mimeType: string },
): Promise<void> {
  await apiPost('/ambassador/evidence', {
    taskId,
    imageBase64: image.base64,
    mimeType: image.mimeType,
  });
}

/** Withdraws an evidence still under review. */
export async function deleteEvidence(id: string): Promise<void> {
  await apiDelete('/ambassador/evidence', { id });
}

/** 400 with `code: clabe | rfc | bank` on invalid data. */
export async function saveBankDetails(input: {
  holder: string;
  clabe: string;
  bankName?: string;
  rfc?: string;
}): Promise<void> {
  await apiPost('/ambassador/bank', input);
}

export async function signContract(input: {
  contractId: string;
  signerName: string;
  signaturePng: string;
  selfie: { base64: string; mimeType: string };
}): Promise<void> {
  await apiPost('/ambassador/contract/sign', {
    contractId: input.contractId,
    signerName: input.signerName,
    signaturePng: input.signaturePng,
    selfieBase64: input.selfie.base64,
    selfieMimeType: input.selfie.mimeType,
    accepted: true,
  });
}

/** Path of one of the contract's files (binary, Bearer-authenticated). */
export const contractFilePath = (contractId: string, kind: ContractFileKind) =>
  `/ambassador/contract/file?id=${encodeURIComponent(contractId)}&kind=${kind}`;

/** The server's error text (Spanish), when it sent one. */
export function serverMessage(err: unknown): string | undefined {
  if (!(err instanceof ApiError)) return undefined;
  const body = err.body as { error?: string } | undefined;
  return body?.error || undefined;
}
