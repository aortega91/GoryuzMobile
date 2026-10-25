export type ClothingCategory =
  | 'Tops'
  | 'Bottoms'
  | 'One-Pieces'
  | 'Outerwear'
  | 'Footwear'
  | 'Accessories';

export const CLOTHING_CATEGORIES: ClothingCategory[] = [
  'Tops',
  'Bottoms',
  'One-Pieces',
  'Outerwear',
  'Footwear',
  'Accessories',
];

export interface ClothingItem {
  id: string;
  name: string;
  category: ClothingCategory;
  imageData: string; // URL (after save) or base64 data URL (before save)
  originalDescription?: string;
}

export type SecondLifeMode = 'sell' | 'gift' | 'exchange';
