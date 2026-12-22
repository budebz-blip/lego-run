import type { CatalogPart, MinifigLoadout } from './types';

export const BASE_COLORS = [
  '#e11d48',
  '#f97316',
  '#facc15',
  '#16a34a',
  '#06b6d4',
  '#2563eb',
  '#9333ea',
  '#ec4899',
  '#78350f',
  '#1e293b',
  '#f8fafc',
];

export const SKIN_COLORS = ['#facc15', '#fde68a', '#e0ac69', '#b87333', '#7c4a2d'];

export const MINIFIG_CATALOG: CatalogPart[] = [
  // Hair & Headgear
  { id: 'hair-none', name: 'Classique', category: 'hair', price: 0, defaultColor: '#facc15', style: 'none' },
  { id: 'hair-swoop', name: 'Mèche', category: 'hair', price: 0, defaultColor: '#78350f', style: 'swoop' },
  { id: 'hair-bob', name: 'Carré', category: 'hair', price: 20, defaultColor: '#92400e', style: 'bob' },
  { id: 'hair-spiky', name: 'Hérisson', category: 'hair', price: 30, defaultColor: '#f59e0b', style: 'spiky' },
  { id: 'hair-ponytail', name: 'Queue', category: 'hair', price: 35, defaultColor: '#7c2d12', style: 'ponytail' },
  { id: 'hair-afro', name: 'Bouclé', category: 'hair', price: 40, defaultColor: '#1e293b', style: 'afro' },
  { id: 'hair-cap', name: 'Casquette', category: 'hair', price: 45, defaultColor: '#e11d48', style: 'cap' },
  { id: 'hair-pirate', name: 'Pirate', category: 'hair', price: 75, defaultColor: '#1e293b', style: 'pirate' },
  { id: 'hair-wizard', name: 'Magicien', category: 'hair', price: 90, defaultColor: '#4c1d95', style: 'wizard' },
  { id: 'hair-astro', name: 'Cosmonaute', category: 'hair', price: 110, defaultColor: '#f8fafc', style: 'astro' },
  { id: 'hair-crown', name: 'Couronne', category: 'hair', price: 140, defaultColor: '#facc15', style: 'crown' },

  // Shirts / Torsos
  { id: 'shirt-plain', name: 'T-shirt', category: 'shirt', price: 0, defaultColor: '#ef4444', style: 'plain' },
  { id: 'shirt-stripes', name: 'Rayures', category: 'shirt', price: 25, defaultColor: '#2563eb', style: 'stripes' },
  { id: 'shirt-star', name: 'Étoile', category: 'shirt', price: 35, defaultColor: '#9333ea', style: 'star' },
  { id: 'shirt-overalls', name: 'Salopette', category: 'shirt', price: 45, defaultColor: '#16a34a', style: 'overalls' },
  { id: 'shirt-explorer', name: 'Aventurier', category: 'shirt', price: 65, defaultColor: '#d97706', style: 'explorer' },
  { id: 'shirt-hero', name: 'Héros', category: 'shirt', price: 85, defaultColor: '#e11d48', style: 'hero' },
  { id: 'shirt-knight', name: 'Chevalier', category: 'shirt', price: 120, defaultColor: '#64748b', style: 'knight' },

  // Pants / Legs
  { id: 'pants-plain', name: 'Classique', category: 'pants', price: 0, defaultColor: '#1d4ed8', style: 'plain' },
  { id: 'pants-shorts', name: 'Short', category: 'pants', price: 25, defaultColor: '#f97316', style: 'shorts' },
  { id: 'pants-boots', name: 'Bottes', category: 'pants', price: 40, defaultColor: '#1e293b', style: 'boots' },
  { id: 'pants-stripes', name: 'Pyjama', category: 'pants', price: 50, defaultColor: '#06b6d4', style: 'stripes' },
  { id: 'pants-armor', name: 'Armure', category: 'pants', price: 95, defaultColor: '#94a3b8', style: 'armor' },

  // Accessories
  { id: 'acc-none', name: 'Aucun', category: 'accessory', price: 0, defaultColor: '#94a3b8', style: 'none' },
  { id: 'acc-glasses', name: 'Lunettes', category: 'accessory', price: 30, defaultColor: '#0f172a', style: 'glasses' },
  { id: 'acc-scarf', name: 'Écharpe', category: 'accessory', price: 40, defaultColor: '#f43f5e', style: 'scarf' },
  { id: 'acc-backpack', name: 'Sac à dos', category: 'accessory', price: 55, defaultColor: '#16a34a', style: 'backpack' },
  { id: 'acc-headphones', name: 'Casque', category: 'accessory', price: 65, defaultColor: '#facc15', style: 'headphones' },
  { id: 'acc-cape', name: 'Cape', category: 'accessory', price: 80, defaultColor: '#dc2626', style: 'cape' },
  { id: 'acc-wand', name: 'Baguette', category: 'accessory', price: 95, defaultColor: '#a855f7', style: 'wand' },
  { id: 'acc-shield', name: 'Bouclier', category: 'accessory', price: 110, defaultColor: '#2563eb', style: 'shield' },
  { id: 'acc-jetpack', name: 'Jetpack', category: 'accessory', price: 150, defaultColor: '#64748b', style: 'jetpack' },
];

export const STARTER_LOADOUT: MinifigLoadout = {
  skinColor: '#facc15',
  hairId: 'hair-swoop',
  hairColor: '#78350f',
  shirtId: 'shirt-plain',
  shirtColor: '#ef4444',
  pantsId: 'pants-plain',
  pantsColor: '#1d4ed8',
  accessoryId: 'acc-none',
  accessoryColor: '#f43f5e',
};

export function getPartById(id: string): CatalogPart | undefined {
  return MINIFIG_CATALOG.find((p) => p.id === id);
}
