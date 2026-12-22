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
 * 120 high-clarity, native-French concrete words (20 per world).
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
  w('rue', 'rue', ['r', 'u', 'e'], ['rue'], [2], 1, ['nue', 'sue', 'lue']),
  w('sol', 'sol', ['s', 'o', 'l'], ['sol'], [], 1, ['vol', 'mol', 'fol']),
  w('vis', 'vis', ['v', 'i', 's'], ['vis'], [], 1, ['ris', 'mis', 'lis']),
  w('mer', 'mer', ['m', 'e', 'r'], ['mer'], [], 1, ['fer', 'ser', 'ver']),
  w('fer', 'fer', ['f', 'e', 'r'], ['fer'], [], 1, ['mer', 'ser', 'ver']),
  w('ver', 'ver', ['v', 'e', 'r'], ['ver'], [], 1, ['mer', 'fer', 'ser']),
  w('ami', 'ami', ['a', 'm', 'i'], ['a', 'mi'], [], 1, ['afi', 'ani', 'ali']),
  w('os', 'os', ['o', 's'], ['os'], [], 1, ['or', 'of', 'om']),
  w('or', 'or', ['o', 'r'], ['or'], [], 1, ['os', 'ol', 'of']),
  w('fee', 'fée', ['f', 'é', 'e'], ['fée'], [2], 1, ['lée', 'mée', 'fér']),
  w('rose', 'rose', ['r', 'o', 's', 'e'], ['ro', 'se'], [3], 1, ['lose', 'mose', 'rase']),
  w('vase', 'vase', ['v', 'a', 's', 'e'], ['va', 'se'], [3], 1, ['rase', 'mase', 'lase']),

  // ===== WORLD 2: + p, t, d, b, k, c(a,o,u) =====
  w('moto', 'moto', ['m', 'o', 't', 'o'], ['mo', 'to'], [], 2, ['modo', 'loto', 'mota']),
  w('tapis', 'tapis', ['t', 'a', 'p', 'i', 's'], ['ta', 'pis'], [4], 2, ['tabis', 'lapis', 'tapi']),
  w('tomate', 'tomate', ['t', 'o', 'm', 'a', 't', 'e'], ['to', 'ma', 'te'], [5], 2, ['domate', 'tomade', 'tolate']),
  w('banane', 'banane', ['b', 'a', 'n', 'a', 'n', 'e'], ['ba', 'na', 'ne'], [5], 2, ['panane', 'bamane', 'danane']),
  w('robot', 'robot', ['r', 'o', 'b', 'o', 't'], ['ro', 'bot'], [4], 2, ['lobot', 'rodot', 'robop']),
  w('domino', 'domino', ['d', 'o', 'm', 'i', 'n', 'o'], ['do', 'mi', 'no'], [], 2, ['bomino', 'donimo', 'tomino']),
  w('cube', 'cube', ['c', 'u', 'b', 'e'], ['cu', 'be'], [3], 2, ['tube', 'cude', 'cupe']),
  w('lit', 'lit', ['l', 'i', 't'], ['lit'], [2], 2, ['dit', 'pit', 'lim']),
  w('bal', 'bal', ['b', 'a', 'l'], ['bal'], [], 2, ['mal', 'sal', 'fal']),
  w('bus', 'bus', ['b', 'u', 's'], ['bus'], [], 2, ['mus', 'lus', 'rus']),
  w('pot', 'pot', ['p', 'o', 't'], ['pot'], [2], 2, ['mot', 'lot', 'sot']),
  w('rat', 'rat', ['r', 'a', 't'], ['rat'], [2], 2, ['mat', 'fat', 'sat']),
  w('sac', 'sac', ['s', 'a', 'c'], ['sac'], [], 2, ['lac', 'mac', 'fac']),
  w('lac', 'lac', ['l', 'a', 'c'], ['lac'], [], 2, ['sac', 'mac', 'bac']),
  w('bol', 'bol', ['b', 'o', 'l'], ['bol'], [], 2, ['sol', 'vol', 'mol']),
  w('dos', 'dos', ['d', 'o', 's'], ['dos'], [2], 2, ['nos', 'ros', 'mos']),
  w('bec', 'bec', ['b', 'e', 'c'], ['bec'], [], 2, ['sec', 'mec', 'pec']),
  w('kaki', 'kaki', ['k', 'a', 'k', 'i'], ['ka', 'ki'], [], 2, ['maki', 'lapi', 'baki']),
  w('pipe', 'pipe', ['p', 'i', 'p', 'e'], ['pi', 'pe'], [3], 2, ['bipe', 'ripe', 'lipe']),
  w('robe', 'robe', ['r', 'o', 'b', 'e'], ['ro', 'be'], [3], 2, ['lobe', 'rode', 'rube']),

  // ===== WORLD 3: + ou, ch, on, oi, â =====
  w('chat', 'chat', ['ch', 'a', 't'], ['chat'], [2], 3, ['char', 'cha', 'rat']),
  w('loup', 'loup', ['l', 'ou', 'p'], ['loup'], [2], 3, ['lou', 'lout', 'roul']),
  w('chou', 'chou', ['ch', 'ou'], ['chou'], [], 3, ['clou', 'chouf', 'jou']),
  w('mouton', 'mouton', ['m', 'ou', 't', 'on'], ['mou', 'ton'], [], 3, ['boudon', 'moutoi', 'couton']),
  w('roi', 'roi', ['r', 'oi'], ['roi'], [], 3, ['toi', 'moi', 'rou']),
  w('poire', 'poire', ['p', 'oi', 'r', 'e'], ['poi', 're'], [3], 3, ['foire', 'boire', 'poure']),
  w('roue', 'roue', ['r', 'ou', 'e'], ['rou', 'e'], [2], 3, ['boue', 'moue', 'roie']),
  w('ane', 'âne', ['â', 'n', 'e'], ['â', 'ne'], [2], 3, ['âme', 'âle', 'ane']),
  w('lion', 'lion', ['l', 'i', 'on'], ['li', 'on'], [], 3, ['pion', 'bion', 'rion']),
  w('pois', 'pois', ['p', 'oi', 's'], ['pois'], [2], 3, ['bois', 'fois', 'mois']),
  w('bois', 'bois', ['b', 'oi', 's'], ['bois'], [2], 3, ['pois', 'fois', 'mois']),
  w('toit', 'toit', ['t', 'oi', 't'], ['toit'], [2], 3, ['boit', 'doit', 'roit']),
  w('four', 'four', ['f', 'ou', 'r'], ['four'], [], 3, ['tour', 'pour', 'cour']),
  w('tour', 'tour', ['t', 'ou', 'r'], ['tour'], [], 3, ['four', 'pour', 'cour']),
  w('pont', 'pont', ['p', 'on', 't'], ['pont'], [2], 3, ['mont', 'sont', 'bont']),
  w('rond', 'rond', ['r', 'on', 'd'], ['rond'], [2], 3, ['bond', 'fond', 'mond']),
  w('niche', 'niche', ['n', 'i', 'ch', 'e'], ['ni', 'che'], [3], 3, ['riche', 'biche', 'miche']),
  w('boue', 'boue', ['b', 'ou', 'e'], ['bou', 'e'], [2], 3, ['roue', 'moue', 'loue']),
  w('mouche', 'mouche', ['m', 'ou', 'ch', 'e'], ['mou', 'che'], [3], 3, ['bouche', 'douche', 'couche']),
  w('bouton', 'bouton', ['b', 'ou', 't', 'on'], ['bou', 'ton'], [], 3, ['mouton', 'boutoi', 'routon']),

  // ===== WORLD 4: + an, en, in, ain, au, eau, g =====
  w('bateau', 'bateau', ['b', 'a', 't', 'eau'], ['ba', 'teau'], [], 4, ['pateau', 'bapeau', 'batou']),
  w('gateau', 'gâteau', ['g', 'â', 't', 'eau'], ['gâ', 'teau'], [], 4, ['bâteau', 'gâtau', 'râteau']),
  w('lapin', 'lapin', ['l', 'a', 'p', 'in'], ['la', 'pin'], [], 4, ['sapin', 'lapan', 'laton']),
  w('sapin', 'sapin', ['s', 'a', 'p', 'in'], ['sa', 'pin'], [], 4, ['lapin', 'sapan', 'matin']),
  w('panda', 'panda', ['p', 'an', 'd', 'a'], ['pan', 'da'], [], 4, ['banda', 'panta', 'ponda']),
  w('dent', 'dent', ['d', 'en', 't'], ['dent'], [2], 4, ['vent', 'tent', 'dant']),
  w('main', 'main', ['m', 'ain'], ['main'], [], 4, ['bain', 'pain', 'maun']),
  w('chapeau', 'chapeau', ['ch', 'a', 'p', 'eau'], ['cha', 'peau'], [], 4, ['chapau', 'bateau', 'chabou']),
  w('pain', 'pain', ['p', 'ain'], ['pain'], [], 4, ['bain', 'main', 'fain']),
  w('bain', 'bain', ['b', 'ain'], ['bain'], [], 4, ['pain', 'main', 'sain']),
  w('vent', 'vent', ['v', 'en', 't'], ['vent'], [2], 4, ['dent', 'lent', 'ment']),
  w('banc', 'banc', ['b', 'an', 'c'], ['banc'], [2], 4, ['panc', 'fanc', 'lanc']),
  w('gant', 'gant', ['g', 'an', 't'], ['gant'], [2], 4, ['pant', 'rant', 'lant']),
  w('seau', 'seau', ['s', 'eau'], ['seau'], [], 4, ['beau', 'peau', 'veau']),
  w('peau', 'peau', ['p', 'eau'], ['peau'], [], 4, ['seau', 'beau', 'veau']),
  w('veau', 'veau', ['v', 'eau'], ['veau'], [], 4, ['seau', 'beau', 'peau']),
  w('taupe', 'taupe', ['t', 'au', 'p', 'e'], ['tau', 'pe'], [3], 4, ['taure', 'baupe', 'paupe']),
  w('lutin', 'lutin', ['l', 'u', 't', 'in'], ['lu', 'tin'], [], 4, ['mutin', 'patin', 'latin']),
  w('matin', 'matin', ['m', 'a', 't', 'in'], ['ma', 'tin'], [], 4, ['latin', 'patin', 'sapin']),
  w('manteau', 'manteau', ['m', 'an', 't', 'eau'], ['man', 'teau'], [], 4, ['banteau', 'ranteau', 'mante']),

  // ===== WORLD 5: + ai, ei, eu, è, ê, qu, gu, gn + clusters =====
  w('fleur', 'fleur', ['f', 'l', 'eu', 'r'], ['fleur'], [], 5, ['pleur', 'flear', 'flou']),
  w('train', 'train', ['t', 'r', 'ain'], ['train'], [], 5, ['grain', 'prain', 'trai']),
  w('tigre', 'tigre', ['t', 'i', 'g', 'r', 'e'], ['ti', 'gre'], [4], 5, ['titre', 'digre', 'tigue']),
  w('plume', 'plume', ['p', 'l', 'u', 'm', 'e'], ['plu', 'me'], [4], 5, ['blume', 'plune', 'brume']),
  w('cle', 'clé', ['c', 'l', 'é'], ['clé'], [], 5, ['blé', 'glé', 'clai']),
  w('livre', 'livre', ['l', 'i', 'v', 'r', 'e'], ['li', 'vre'], [4], 5, ['givre', 'litrè', 'livru']),
  w('fraise', 'fraise', ['f', 'r', 'ai', 's', 'e'], ['frai', 'se'], [4], 5, ['braise', 'fraize', 'frose']),
  w('brique', 'brique', ['b', 'r', 'i', 'qu', 'e'], ['bri', 'que'], [4], 5, ['trique', 'briche', 'brigu']),
  w('lait', 'lait', ['l', 'ai', 't'], ['lait'], [2], 5, ['fait', 'pait', 'rait']),
  w('balai', 'balai', ['b', 'a', 'l', 'ai'], ['ba', 'lai'], [], 5, ['palai', 'ralai', 'balou']),
  w('neige', 'neige', ['n', 'ei', 'g', 'e'], ['nei', 'ge'], [3], 5, ['peige', 'beine', 'meige']),
  w('reine', 'reine', ['r', 'ei', 'n', 'e'], ['rei', 'ne'], [3], 5, ['peine', 'veine', 'maine']),
  w('feu', 'feu', ['f', 'eu'], ['feu'], [], 5, ['peu', 'jeu', 'veu']),
  w('jeu', 'jeu', ['j', 'eu'], ['jeu'], [], 5, ['feu', 'peu', 'leu']),
  w('pere', 'père', ['p', 'è', 'r', 'e'], ['pè', 're'], [3], 5, ['mère', 'fère', 'rère']),
  w('mere', 'mère', ['m', 'è', 'r', 'e'], ['mè', 're'], [3], 5, ['père', 'fère', 'bère']),
  w('tete', 'tête', ['t', 'ê', 't', 'e'], ['tê', 'te'], [3], 5, ['bête', 'fête', 'rête']),
  w('fete', 'fête', ['f', 'ê', 't', 'e'], ['fê', 'te'], [3], 5, ['tête', 'bête', 'lête']),
  w('peigne', 'peigne', ['p', 'ei', 'gn', 'e'], ['pei', 'gne'], [3], 5, ['reigne', 'beige', 'peine']),
  w('bague', 'bague', ['b', 'a', 'gu', 'e'], ['ba', 'gue'], [3], 5, ['vague', 'dague', 'bage']),

  // ===== WORLD 6: + ç, c/g doux, er, ez =====
  w('garcon', 'garçon', ['g', 'a', 'r', 'ç', 'on'], ['gar', 'çon'], [], 6, ['marçon', 'garçoi', 'barçon']),
  w('girafe', 'girafe', ['g', 'i', 'r', 'a', 'f', 'e'], ['gi', 'ra', 'fe'], [5], 6, ['mirafe', 'girate', 'girale']),
  w('citron', 'citron', ['c', 'i', 't', 'r', 'on'], ['ci', 'tron'], [], 6, ['bitron', 'citran', 'citroi']),
  w('chateau', 'château', ['ch', 'â', 't', 'eau'], ['châ', 'teau'], [], 6, ['gâteau', 'châtau', 'châton']),
  w('fusee', 'fusée', ['f', 'u', 's', 'é', 'e'], ['fu', 'sée'], [4], 6, ['musée', 'rusée', 'fusé']),
  w('nez', 'nez', ['n', 'ez'], ['nez'], [], 6, ['lez', 'ner', 'mez']),
  w('rocher', 'rocher', ['r', 'o', 'ch', 'er'], ['ro', 'cher'], [], 6, ['cocher', 'rochez', 'rochar']),
  w('glace', 'glace', ['g', 'l', 'a', 'c', 'e'], ['gla', 'ce'], [4], 6, ['place', 'trace', 'glage']),
  w('glacon', 'glaçon', ['g', 'l', 'a', 'ç', 'on'], ['gla', 'çon'], [], 6, ['plaçon', 'glaçoi', 'traçon']),
  w('lecon', 'leçon', ['l', 'e', 'ç', 'on'], ['le', 'çon'], [], 6, ['peçon', 'reçon', 'meçon']),
  w('cerise', 'cerise', ['c', 'e', 'r', 'i', 's', 'e'], ['ce', 'ri', 'se'], [5], 6, ['perise', 'merise', 'cerine']),
  w('cible', 'cible', ['c', 'i', 'b', 'l', 'e'], ['ci', 'ble'], [4], 6, ['bible', 'cibre', 'pible']),
  w('nuage', 'nuage', ['n', 'u', 'a', 'g', 'e'], ['nu', 'a', 'ge'], [4], 6, ['muage', 'ruage', 'nuane']),
  w('cage', 'cage', ['c', 'a', 'g', 'e'], ['ca', 'ge'], [3], 6, ['page', 'rage', 'sage']),
  w('page', 'page', ['p', 'a', 'g', 'e'], ['pa', 'ge'], [3], 6, ['cage', 'rage', 'sage']),
  w('plage', 'plage', ['p', 'l', 'a', 'g', 'e'], ['pla', 'ge'], [4], 6, ['blage', 'prage', 'place']),
  w('panier', 'panier', ['p', 'a', 'n', 'i', 'er'], ['pa', 'nier'], [], 6, ['banier', 'lanier', 'paniez']),
  w('clocher', 'clocher', ['c', 'l', 'o', 'ch', 'er'], ['clo', 'cher'], [], 6, ['rocher', 'blocher', 'clochez']),
  w('poirier', 'poirier', ['p', 'oi', 'r', 'i', 'er'], ['poi', 'rier'], [], 6, ['foirier', 'boirier', 'poiriez']),
  w('manger', 'manger', ['m', 'an', 'g', 'er'], ['man', 'ger'], [], 6, ['ranger', 'danger', 'mangez']),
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
