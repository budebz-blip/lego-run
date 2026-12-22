import type { CatalogPart, MinifigLoadout } from './types';

export const BASE_COLORS = [
  '#ffdd00',
  '#e3000b',
  '#f97316',
  '#16a34a',
  '#06b6d4',
  '#0067c5',
  '#7c3aed',
  '#ec4899',
  '#78350f',
  '#1e293b',
  '#f8fafc',
];

export const SKIN_COLORS = ['#ffdd00', '#fde68a', '#e0ac69', '#b87333', '#7c4a2d'];

export interface HeroPreset {
  id: string;
  name: string;
  icon: string;
  accent: string;
  loadout: MinifigLoadout;
}

export const MINIFIG_CATALOG: CatalogPart[] = [
  // Hair, Helmets & Cowls
  { id: 'hair-none', name: 'Classique', category: 'hair', price: 0, defaultColor: '#ffdd00', style: 'none' },
  { id: 'hair-swoop', name: 'Mèche', category: 'hair', price: 0, defaultColor: '#78350f', style: 'swoop' },
  { id: 'hair-bob', name: 'Carré', category: 'hair', price: 20, defaultColor: '#92400e', style: 'bob' },
  { id: 'hair-spiky', name: 'Hérisson', category: 'hair', price: 30, defaultColor: '#f59e0b', style: 'spiky' },
  { id: 'hair-ponytail', name: 'Queue', category: 'hair', price: 35, defaultColor: '#7c2d12', style: 'ponytail' },
  { id: 'hair-afro', name: 'Bouclé', category: 'hair', price: 40, defaultColor: '#1e293b', style: 'afro' },
  { id: 'hair-cap', name: 'Casquette', category: 'hair', price: 40, defaultColor: '#e3000b', style: 'cap' },
  { id: 'hair-hardhat', name: 'Chantier', category: 'hair', price: 45, defaultColor: '#facc15', style: 'hardhat' },
  { id: 'hair-police', name: 'Police', category: 'hair', price: 50, defaultColor: '#1e3a8a', style: 'police' },
  { id: 'hair-firehat', name: 'Pompier', category: 'hair', price: 55, defaultColor: '#facc15', style: 'firehat' },
  { id: 'hair-pirate', name: 'Pirate', category: 'hair', price: 70, defaultColor: '#1e293b', style: 'pirate' },
  { id: 'hair-wizard', name: 'Magicien', category: 'hair', price: 80, defaultColor: '#4c1d95', style: 'wizard' },
  { id: 'hair-knight', name: 'Heaume', category: 'hair', price: 90, defaultColor: '#94a3b8', style: 'knight' },
  { id: 'hair-astro', name: 'Cosmonaute', category: 'hair', price: 95, defaultColor: '#f8fafc', style: 'astro' },
  { id: 'hair-trooper', name: 'Soldat', category: 'hair', price: 100, defaultColor: '#f8fafc', style: 'trooper' },
  { id: 'hair-spider', name: 'Araignée', category: 'hair', price: 110, defaultColor: '#e3000b', style: 'spider' },
  { id: 'hair-bat', name: 'Chauve-Souris', category: 'hair', price: 115, defaultColor: '#1e293b', style: 'bat' },
  { id: 'hair-wolverine', name: 'Griffes', category: 'hair', price: 120, defaultColor: '#facc15', style: 'wolverine' },
  { id: 'hair-crown', name: 'Couronne', category: 'hair', price: 140, defaultColor: '#facc15', style: 'crown' },

  // Shirts / Torsos
  { id: 'shirt-plain', name: 'T-shirt', category: 'shirt', price: 0, defaultColor: '#e3000b', style: 'plain' },
  { id: 'shirt-stripes', name: 'Rayures', category: 'shirt', price: 25, defaultColor: '#0067c5', style: 'stripes' },
  { id: 'shirt-star', name: 'Étoile', category: 'shirt', price: 35, defaultColor: '#7c3aed', style: 'star' },
  { id: 'shirt-overalls', name: 'Salopette', category: 'shirt', price: 40, defaultColor: '#16a34a', style: 'overalls' },
  { id: 'shirt-worker', name: 'Ouvrier', category: 'shirt', price: 45, defaultColor: '#f97316', style: 'worker' },
  { id: 'shirt-police', name: 'Policier', category: 'shirt', price: 50, defaultColor: '#2563eb', style: 'police' },
  { id: 'shirt-fireman', name: 'Pompier', category: 'shirt', price: 55, defaultColor: '#1e293b', style: 'fireman' },
  { id: 'shirt-explorer', name: 'Aventurier', category: 'shirt', price: 65, defaultColor: '#d97706', style: 'explorer' },
  { id: 'shirt-knight', name: 'Chevalier', category: 'shirt', price: 85, defaultColor: '#94a3b8', style: 'knight' },
  { id: 'shirt-trooper', name: 'Soldat', category: 'shirt', price: 90, defaultColor: '#f8fafc', style: 'trooper' },
  { id: 'shirt-spider', name: 'Araignée', category: 'shirt', price: 100, defaultColor: '#e3000b', style: 'spider' },
  { id: 'shirt-bat', name: 'Chauve-Souris', category: 'shirt', price: 105, defaultColor: '#334155', style: 'bat' },
  { id: 'shirt-wolverine', name: 'Griffes', category: 'shirt', price: 110, defaultColor: '#facc15', style: 'wolverine' },
  { id: 'shirt-hero', name: 'Héros', category: 'shirt', price: 95, defaultColor: '#e3000b', style: 'hero' },

  // Pants / Legs
  { id: 'pants-plain', name: 'Classique', category: 'pants', price: 0, defaultColor: '#0067c5', style: 'plain' },
  { id: 'pants-shorts', name: 'Short', category: 'pants', price: 25, defaultColor: '#f97316', style: 'shorts' },
  { id: 'pants-boots', name: 'Bottes', category: 'pants', price: 35, defaultColor: '#1e293b', style: 'boots' },
  { id: 'pants-stripes', name: 'Pyjama', category: 'pants', price: 40, defaultColor: '#06b6d4', style: 'stripes' },
  { id: 'pants-trooper', name: 'Soldat', category: 'pants', price: 65, defaultColor: '#f8fafc', style: 'armor' },
  { id: 'pants-spider', name: 'Araignée', category: 'pants', price: 75, defaultColor: '#0055bf', style: 'spider' },
  { id: 'pants-wolverine', name: 'Griffes', category: 'pants', price: 80, defaultColor: '#facc15', style: 'wolverine' },
  { id: 'pants-armor', name: 'Armure', category: 'pants', price: 85, defaultColor: '#94a3b8', style: 'armor' },

  // Accessories
  { id: 'acc-none', name: 'Aucun', category: 'accessory', price: 0, defaultColor: '#94a3b8', style: 'none' },
  { id: 'acc-glasses', name: 'Lunettes', category: 'accessory', price: 25, defaultColor: '#0f172a', style: 'glasses' },
  { id: 'acc-scarf', name: 'Écharpe', category: 'accessory', price: 35, defaultColor: '#f43f5e', style: 'scarf' },
  { id: 'acc-wrench', name: 'Clé', category: 'accessory', price: 40, defaultColor: '#94a3b8', style: 'wrench' },
  { id: 'acc-backpack', name: 'Sac', category: 'accessory', price: 45, defaultColor: '#16a34a', style: 'backpack' },
  { id: 'acc-headphones', name: 'Casque', category: 'accessory', price: 55, defaultColor: '#facc15', style: 'headphones' },
  { id: 'acc-hose', name: 'Lance', category: 'accessory', price: 60, defaultColor: '#ef4444', style: 'hose' },
  { id: 'acc-baton', name: 'Sirène', category: 'accessory', price: 60, defaultColor: '#1e293b', style: 'baton' },
  { id: 'acc-cape', name: 'Cape', category: 'accessory', price: 70, defaultColor: '#dc2626', style: 'cape' },
  { id: 'acc-batcape', name: 'Cape sombre', category: 'accessory', price: 75, defaultColor: '#0f172a', style: 'batcape' },
  { id: 'acc-sword', name: 'Épée', category: 'accessory', price: 85, defaultColor: '#cbd5e1', style: 'sword' },
  { id: 'acc-wand', name: 'Baguette', category: 'accessory', price: 85, defaultColor: '#a855f7', style: 'wand' },
  { id: 'acc-shield', name: 'Bouclier', category: 'accessory', price: 95, defaultColor: '#2563eb', style: 'shield' },
  { id: 'acc-claws', name: 'Griffes', category: 'accessory', price: 110, defaultColor: '#e2e8f0', style: 'claws' },
  { id: 'acc-jetpack', name: 'Jetpack', category: 'accessory', price: 130, defaultColor: '#64748b', style: 'jetpack' },
];

export const HERO_PRESETS: HeroPreset[] = [
  {
    id: 'preset-trooper',
    name: 'Soldat',
    icon: '🪖',
    accent: '#e2e8f0',
    loadout: {
      skinColor: '#f8fafc',
      hairId: 'hair-trooper',
      hairColor: '#f8fafc',
      shirtId: 'shirt-trooper',
      shirtColor: '#f8fafc',
      pantsId: 'pants-trooper',
      pantsColor: '#f8fafc',
      accessoryId: 'acc-none',
      accessoryColor: '#0f172a',
    },
  },
  {
    id: 'preset-fireman',
    name: 'Pompier',
    icon: '🚒',
    accent: '#ef4444',
    loadout: {
      skinColor: '#ffdd00',
      hairId: 'hair-firehat',
      hairColor: '#facc15',
      shirtId: 'shirt-fireman',
      shirtColor: '#1e293b',
      pantsId: 'pants-boots',
      pantsColor: '#1e293b',
      accessoryId: 'acc-hose',
      accessoryColor: '#ef4444',
    },
  },
  {
    id: 'preset-spider',
    name: 'Araignée',
    icon: '🕷️',
    accent: '#e3000b',
    loadout: {
      skinColor: '#e3000b',
      hairId: 'hair-spider',
      hairColor: '#e3000b',
      shirtId: 'shirt-spider',
      shirtColor: '#e3000b',
      pantsId: 'pants-spider',
      pantsColor: '#0055bf',
      accessoryId: 'acc-none',
      accessoryColor: '#e3000b',
    },
  },
  {
    id: 'preset-bat',
    name: 'Chauve-Souris',
    icon: '🦇',
    accent: '#1e293b',
    loadout: {
      skinColor: '#fde68a',
      hairId: 'hair-bat',
      hairColor: '#1e293b',
      shirtId: 'shirt-bat',
      shirtColor: '#334155',
      pantsId: 'pants-boots',
      pantsColor: '#1e293b',
      accessoryId: 'acc-batcape',
      accessoryColor: '#0f172a',
    },
  },
  {
    id: 'preset-police',
    name: 'Policier',
    icon: '🚓',
    accent: '#2563eb',
    loadout: {
      skinColor: '#ffdd00',
      hairId: 'hair-police',
      hairColor: '#1e3a8a',
      shirtId: 'shirt-police',
      shirtColor: '#2563eb',
      pantsId: 'pants-boots',
      pantsColor: '#1e293b',
      accessoryId: 'acc-baton',
      accessoryColor: '#1e293b',
    },
  },
  {
    id: 'preset-worker',
    name: 'Ouvrier',
    icon: '🚧',
    accent: '#f97316',
    loadout: {
      skinColor: '#ffdd00',
      hairId: 'hair-hardhat',
      hairColor: '#facc15',
      shirtId: 'shirt-worker',
      shirtColor: '#f97316',
      pantsId: 'pants-plain',
      pantsColor: '#0067c5',
      accessoryId: 'acc-wrench',
      accessoryColor: '#94a3b8',
    },
  },
  {
    id: 'preset-knight',
    name: 'Chevalier',
    icon: '⚔️',
    accent: '#94a3b8',
    loadout: {
      skinColor: '#ffdd00',
      hairId: 'hair-knight',
      hairColor: '#94a3b8',
      shirtId: 'shirt-knight',
      shirtColor: '#94a3b8',
      pantsId: 'pants-armor',
      pantsColor: '#94a3b8',
      accessoryId: 'acc-sword',
      accessoryColor: '#cbd5e1',
    },
  },
  {
    id: 'preset-wolverine',
    name: 'Griffes',
    icon: '⚡',
    accent: '#facc15',
    loadout: {
      skinColor: '#fde68a',
      hairId: 'hair-wolverine',
      hairColor: '#facc15',
      shirtId: 'shirt-wolverine',
      shirtColor: '#facc15',
      pantsId: 'pants-wolverine',
      pantsColor: '#facc15',
      accessoryId: 'acc-claws',
      accessoryColor: '#e2e8f0',
    },
  },
];

export const STARTER_LOADOUT: MinifigLoadout = {
  skinColor: '#ffdd00',
  hairId: 'hair-none',
  hairColor: '#78350f',
  shirtId: 'shirt-plain',
  shirtColor: '#e3000b',
  pantsId: 'pants-plain',
  pantsColor: '#0067c5',
  accessoryId: 'acc-none',
  accessoryColor: '#f43f5e',
};

export function getPartById(id: string): CatalogPart | undefined {
  return MINIFIG_CATALOG.find((p) => p.id === id);
}
