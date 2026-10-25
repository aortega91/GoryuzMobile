import { apiPost } from '@api/client';

interface IdentifiedItem {
  name: string;
  category: string;
}

interface ExtractResponse {
  imageData: string;
}

export async function identifyItems(
  imageBase64: string,
  mimeType: string,
): Promise<IdentifiedItem[]> {
  return apiPost<IdentifiedItem[]>('/gemini/identify', { imageBase64, mimeType });
}

export async function regenerateItem(itemId: string): Promise<string> {
  const response = await apiPost<ExtractResponse>('/gemini/regenerate-item', { itemId });
  // Backend returns raw base64 without a data URL prefix; add it so RN Image can render it
  const data = response.imageData;
  return data.startsWith('data:') ? data : `data:image/png;base64,${data}`;
}
