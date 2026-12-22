import type { WordEntry, WorldId } from './types';

function w(
  id: string,
  word: string,
  graphemes: string[],
  syllables: string[],
  silentIndices: number[],
  world: WorldId,
  lookalikes: string[],
): WordEntry {
  return {
    id,
    word,
    graphemes,
    syllables,
    silentIndices,
    world,
    lookalikes,
    image: `/images/words/${id}.png`,
  };
}

/**
 * 48 high-clarity, native-French concrete words (8 per world).
 * Every word and look-alike distractor (real word or CP logatome) is strictly
 * decodable using only graphemes unlocked in worlds 1..N.
 */
export const WORD_BANK: WordEntry[] = [
  // ===== WORLD 1: a, e, i, o, u, é · l, r, f, s, m, j, v, z, n =====
  w('lune', 'lune', ['l', 'u', 'n', 'e'], ['lu', 'ne'], [3], 1, ['lume', 'line', 'rune']),
  w('velo', 'vélo', ['v', 'é', 'l', 'o'], ['vé', 'lo'], [], 1, ['mélo', 'véla', 'lavo']),
  w('sofa', 'sofa', ['s', 'o', 'f', 'a'], ['so', 'fa'], [], 1, ['sova', 'fosa', 'sofi']),
  w('mur', 'mur', ['m', 'u', 'r'], ['mur'], [], 1, ['sur', 'nur', 'mul']),
  w('lama', 'lama', ['l', 'a', 'm', 'a'], ['la', 'ma'], [], 1, ['lala', 'rama', 'fama']),
  w('jus', 'jus', ['j', 'u', 's'], ['jus'], [2], 1, ['rus', 'juf', 'mus']),
  w('riz', 'riz', ['r', 'i', 'z'], ['riz'], [2], 1, ['liz', 'miz', 'raf']),
  w('fil', 'fil', ['f', 'i', 'l'], ['fil'], [], 1, ['vil', 'fir', 'mil']),

  // ===== WORLD 2: + p, t, d, b, k, c(a,o,u) =====
  w('moto', 'moto', ['m', 'o', 't', 'o'], ['mo', 'to'], [], 2, ['modo', 'loto', 'mota']),
  w('tapis', 'tapis', ['t', 'a', 'p', 'i', 's'], ['ta', 'pis'], [4], 2, ['tabis', 'lapis', 'tapi']),
  w('tomate', 'tomate', ['t', 'o', 'm', 'a', 't', 'e'], ['to', 'ma', 'te'], [5], 2, ['domate', 'tomade', 'tolate']),
  w('banane', 'banane', ['b', 'a', 'n', 'a', 'n', 'e'], ['ba', 'na', 'ne'], [5], 2, ['panane', 'bamane', 'danane']),
  w('robot', 'robot', ['r', 'o', 'b', 'o', 't'], ['ro', 'bot'], [4], 2, ['lobot', 'rodot', 'robop']),
  w('domino', 'domino', ['d', 'o', 'm', 'i', 'n', 'o'], ['do', 'mi', 'no'], [], 2, ['bomino', 'donimo', 'tomino']),
  w('cube', 'cube', ['c', 'u', 'b', 'e'], ['cu', 'be'], [3], 2, ['tube', 'cude', 'cupe']),
  w('lit', 'lit', ['l', 'i', 't'], ['lit'], [2], 2, ['dit', 'pit', 'lim']),

  // ===== WORLD 3: + ou, ch, on, oi, â =====
  w('chat', 'chat', ['ch', 'a', 't'], ['chat'], [2], 3, ['char', 'cha', 'rat']),
  w('loup', 'loup', ['l', 'ou', 'p'], ['loup'], [2], 3, ['lou', 'lout', 'roul']),
  w('chou', 'chou', ['ch', 'ou'], ['chou'], [], 3, ['clou', 'chouf', 'jou']),
  w('mouton', 'mouton', ['m', 'ou', 't', 'on'], ['mou', 'ton'], [], 3, ['boudon', 'moutoi', 'couton']),
  w('roi', 'roi', ['r', 'oi'], ['roi'], [], 3, ['toi', 'moi', 'rou']),
  w('poire', 'poire', ['p', 'oi', 'r', 'e'], ['poi', 're'], [3], 3, ['foire', 'boire', 'poure']),
  w('roue', 'roue', ['r', 'ou', 'e'], ['rou', 'e'], [2], 3, ['boue', 'moue', 'roie']),
  w('ane', 'âne', ['â', 'n', 'e'], ['â', 'ne'], [2], 3, ['âme', 'âle', 'ane']),

  // ===== WORLD 4: + an, en, in, ain, au, eau, g =====
  w('bateau', 'bateau', ['b', 'a', 't', 'eau'], ['ba', 'teau'], [], 4, ['pateau', 'bapeau', 'batou']),
  w('gateau', 'gâteau', ['g', 'â', 't', 'eau'], ['gâ', 'teau'], [], 4, ['bâteau', 'gâtau', 'râteau']),
  w('lapin', 'lapin', ['l', 'a', 'p', 'in'], ['la', 'pin'], [], 4, ['sapin', 'lapan', 'laton']),
  w('sapin', 'sapin', ['s', 'a', 'p', 'in'], ['sa', 'pin'], [], 4, ['lapin', 'sapan', 'matin']),
  w('panda', 'panda', ['p', 'an', 'd', 'a'], ['pan', 'da'], [], 4, ['banda', 'panta', 'ponda']),
  w('dent', 'dent', ['d', 'en', 't'], ['dent'], [2], 4, ['vent', 'tent', 'dant']),
  w('main', 'main', ['m', 'ain'], ['main'], [], 4, ['bain', 'pain', 'maun']),
  w('chapeau', 'chapeau', ['ch', 'a', 'p', 'eau'], ['cha', 'peau'], [], 4, ['chapau', 'bateau', 'chabou']),

  // ===== WORLD 5: + ai, ei, eu, è, ê, qu, gu, gn + clusters =====
  w('fleur', 'fleur', ['f', 'l', 'eu', 'r'], ['fleur'], [], 5, ['pleur', 'flear', 'flou']),
  w('train', 'train', ['t', 'r', 'ain'], ['train'], [], 5, ['grain', 'prain', 'trai']),
  w('tigre', 'tigre', ['t', 'i', 'g', 'r', 'e'], ['ti', 'gre'], [4], 5, ['titre', 'digre', 'tigue']),
  w('plume', 'plume', ['p', 'l', 'u', 'm', 'e'], ['plu', 'me'], [4], 5, ['blume', 'plune', 'brume']),
  w('cle', 'clé', ['c', 'l', 'é'], ['clé'], [], 5, ['blé', 'glé', 'clai']),
  w('livre', 'livre', ['l', 'i', 'v', 'r', 'e'], ['li', 'vre'], [4], 5, ['givre', 'litrè', 'livru']),
  w('fraise', 'fraise', ['f', 'r', 'ai', 's', 'e'], ['frai', 'se'], [4], 5, ['braise', 'fraize', 'frose']),
  w('brique', 'brique', ['b', 'r', 'i', 'qu', 'e'], ['bri', 'que'], [4], 5, ['trique', 'briche', 'brigu']),

  // ===== WORLD 6: + ç, c/g doux, er, ez =====
  w('garcon', 'garçon', ['g', 'a', 'r', 'ç', 'on'], ['gar', 'çon'], [], 6, ['marçon', 'garçoi', 'barçon']),
  w('girafe', 'girafe', ['g', 'i', 'r', 'a', 'f', 'e'], ['gi', 'ra', 'fe'], [5], 6, ['mirafe', 'girate', 'girale']),
  w('citron', 'citron', ['c', 'i', 't', 'r', 'on'], ['ci', 'tron'], [], 6, ['bitron', 'citran', 'citroi']),
  w('chateau', 'château', ['ch', 'â', 't', 'eau'], ['châ', 'teau'], [], 6, ['gâteau', 'châtau', 'châton']),
  w('fusee', 'fusée', ['f', 'u', 's', 'é', 'e'], ['fu', 'sée'], [4], 6, ['musée', 'rusée', 'fusé']),
  w('nez', 'nez', ['n', 'ez'], ['nez'], [], 6, ['lez', 'ner', 'mez']),
  w('rocher', 'rocher', ['r', 'o', 'ch', 'er'], ['ro', 'cher'], [], 6, ['cocher', 'rochez', 'rochar']),
  w('glace', 'glace', ['g', 'l', 'a', 'c', 'e'], ['gla', 'ce'], [4], 6, ['place', 'trace', 'glage']),
];

export function getWordsForWorld(world: WorldId, includePrior = true): WordEntry[] {
  if (includePrior) {
    return WORD_BANK.filter((entry) => entry.world <= world);
  }
  return WORD_BANK.filter((entry) => entry.world === world);
}

export function getWordById(id: string): WordEntry | undefined {
  return WORD_BANK.find((entry) => entry.id === id);
}
