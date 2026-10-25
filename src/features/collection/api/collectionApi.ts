import { apiGet, apiPut, apiDelete } from '@api/client';
import { ClothingItem } from '../types';

export async function fetchCollection(): Promise<ClothingItem[]> {
  return apiGet<ClothingItem[]>('/closet');
}

export async function updateCollectionItem(id: string, name: string): Promise<void> {
  await apiPut(`/closet/${id}`, { name });
}

interface UpdateItemImageResponse {
  success: true;
  name: string;
  imageUrl: string;
}

export async function updateItemImage(id: string, imageData: string): Promise<string> {
  const response = await apiPut<UpdateItemImageResponse>(`/closet/${id}`, { imageData });
  return response.imageUrl;
}

export async function removeCollectionItem(id: string): Promise<void> {
  await apiDelete(`/closet/${id}`);
}
