function wrap(bg: string, body: string): string {
  return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true"><rect width="120" height="120" rx="18" fill="${bg}"/>${body}</svg>`;
}

const ICONS: Record<string, string> = {
  // ===== WORLD 1 =====
  lune: wrap(
    '#1e293b',
    `<circle cx="62" cy="58" r="34" fill="#fde047" stroke="#ca8a04" stroke-width="4"/>
     <circle cx="76" cy="50" r="28" fill="#1e293b"/>
     <circle cx="30" cy="30" r="4" fill="#fef08a"/>
     <circle cx="94" cy="28" r="3" fill="#fef08a"/>
     <circle cx="88" cy="88" r="4" fill="#fef08a"/>
     <circle cx="24" cy="84" r="3" fill="#fef08a"/>`,
  ),
  velo: wrap(
    '#e0f2fe',
    `<circle cx="32" cy="76" r="20" fill="none" stroke="#1e293b" stroke-width="6"/>
     <circle cx="88" cy="76" r="20" fill="none" stroke="#1e293b" stroke-width="6"/>
     <path d="M32 76 L54 48 L88 76 L52 76 Z" fill="none" stroke="#e11d48" stroke-width="6" stroke-linejoin="round"/>
     <path d="M52 48 L44 40 L36 40" fill="none" stroke="#1e293b" stroke-width="5" stroke-linecap="round"/>
     <path d="M78 46 L88 76" stroke="#e11d48" stroke-width="6" stroke-linecap="round"/>
     <path d="M70 40 L84 40" stroke="#1e293b" stroke-width="6" stroke-linecap="round"/>`,
  ),
  sofa: wrap(
    '#fef3c7',
    `<rect x="18" y="42" width="84" height="32" rx="10" fill="#2563eb" stroke="#1e3a8a" stroke-width="4"/>
     <rect x="12" y="56" width="18" height="30" rx="7" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="4"/>
     <rect x="90" y="56" width="18" height="30" rx="7" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="4"/>
     <rect x="26" y="64" width="68" height="22" rx="6" fill="#3b82f6" stroke="#1e3a8a" stroke-width="4"/>
     <line x1="60" y1="64" x2="60" y2="84" stroke="#1e3a8a" stroke-width="3"/>
     <rect x="24" y="86" width="8" height="10" rx="2" fill="#78350f"/>
     <rect x="88" y="86" width="8" height="10" rx="2" fill="#78350f"/>`,
  ),
  mur: wrap(
    '#fee2e2',
    `<rect x="14" y="24" width="92" height="72" rx="4" fill="#991b1b" stroke="#450a0a" stroke-width="4"/>
     <rect x="18" y="28" width="40" height="18" rx="2" fill="#dc2626"/>
     <rect x="62" y="28" width="40" height="18" rx="2" fill="#ef4444"/>
     <rect x="18" y="51" width="24" height="18" rx="2" fill="#ef4444"/>
     <rect x="46" y="51" width="38" height="18" rx="2" fill="#dc2626"/>
     <rect x="88" y="51" width="14" height="18" rx="2" fill="#ef4444"/>
     <rect x="18" y="74" width="40" height="18" rx="2" fill="#dc2626"/>
     <rect x="62" y="74" width="40" height="18" rx="2" fill="#ef4444"/>`,
  ),
  lama: wrap(
    '#dcfce7',
    `<rect x="34" y="56" width="54" height="28" rx="12" fill="#fef3c7" stroke="#92400e" stroke-width="4"/>
     <rect x="38" y="80" width="9" height="24" rx="4" fill="#fde68a" stroke="#92400e" stroke-width="3"/>
     <rect x="74" y="80" width="9" height="24" rx="4" fill="#fde68a" stroke="#92400e" stroke-width="3"/>
     <rect x="30" y="24" width="18" height="44" rx="8" fill="#fef3c7" stroke="#92400e" stroke-width="4"/>
     <ellipse cx="42" cy="28" rx="14" ry="11" fill="#fef3c7" stroke="#92400e" stroke-width="4"/>
     <polygon points="34,12 40,22 29,22" fill="#fde68a" stroke="#92400e" stroke-width="3"/>
     <polygon points="48,12 53,22 42,22" fill="#fde68a" stroke="#92400e" stroke-width="3"/>
     <circle cx="48" cy="27" r="2.5" fill="#0f172a"/>
     <rect x="52" y="56" width="24" height="18" rx="4" fill="#e11d48"/>`,
  ),
  jus: wrap(
    '#ffedd5',
    `<polygon points="36,36 84,36 76,98 44,98" fill="#f8fafc" stroke="#475569" stroke-width="4" stroke-linejoin="round"/>
     <polygon points="39,48 81,48 74,95 46,95" fill="#f97316"/>
     <circle cx="62" cy="40" r="14" fill="#facc15" stroke="#ca8a04" stroke-width="3"/>
     <circle cx="62" cy="40" r="10" fill="#fb923c"/>
     <path d="M54 48 L72 16 L84 18" fill="none" stroke="#e11d48" stroke-width="5" stroke-linecap="round"/>`,
  ),
  riz: wrap(
    '#dbeafe',
    `<path d="M22 60 Q60 22 98 60 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="4"/>
     <ellipse cx="44" cy="48" rx="4" ry="2.2" fill="#e2e8f0" transform="rotate(-18 44 48)"/>
     <ellipse cx="60" cy="42" rx="4" ry="2.2" fill="#e2e8f0"/>
     <ellipse cx="76" cy="49" rx="4" ry="2.2" fill="#e2e8f0" transform="rotate(20 76 49)"/>
     <path d="M18 58 H102 C98 90 80 100 60 100 C40 100 22 90 18 58 Z" fill="#e11d48" stroke="#881337" stroke-width="4"/>
     <rect x="34" y="96" width="52" height="8" rx="3" fill="#9f1239"/>`,
  ),
  fil: wrap(
    '#f3e8ff',
    `<rect x="36" y="34" width="48" height="52" rx="6" fill="#ec4899" stroke="#831843" stroke-width="4"/>
     <line x1="36" y1="46" x2="84" y2="46" stroke="#fbcfe8" stroke-width="4"/>
     <line x1="36" y1="58" x2="84" y2="58" stroke="#fbcfe8" stroke-width="4"/>
     <line x1="36" y1="70" x2="84" y2="70" stroke="#fbcfe8" stroke-width="4"/>
     <rect x="28" y="24" width="64" height="12" rx="4" fill="#d97706" stroke="#78350f" stroke-width="4"/>
     <rect x="28" y="84" width="64" height="12" rx="4" fill="#d97706" stroke="#78350f" stroke-width="4"/>
     <path d="M84 52 C104 52, 108 88, 92 98 C82 104, 100 110, 110 102" fill="none" stroke="#db2777" stroke-width="4" stroke-linecap="round"/>`,
  ),

  // ===== WORLD 2 =====
  moto: wrap(
    '#e0f2fe',
    `<circle cx="30" cy="78" r="18" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
     <circle cx="30" cy="78" r="8" fill="#94a3b8"/>
     <circle cx="90" cy="78" r="18" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
     <circle cx="90" cy="78" r="8" fill="#94a3b8"/>
     <path d="M26 70 L50 52 L74 52 L90 74" fill="none" stroke="#e11d48" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
     <rect x="44" y="42" width="28" height="12" rx="5" fill="#1e293b"/>
     <path d="M72 52 L68 34 L82 32" fill="none" stroke="#334155" stroke-width="6" stroke-linecap="round"/>
     <circle cx="88" cy="48" r="7" fill="#fef08a" stroke="#ca8a04" stroke-width="3"/>`,
  ),
  tapis: wrap(
    '#fef3c7',
    `<polygon points="28,28 92,28 106,92 14,92" fill="#dc2626" stroke="#7f1d1d" stroke-width="4" stroke-linejoin="round"/>
     <polygon points="36,38 84,38 94,82 26,82" fill="#2563eb" stroke="#facc15" stroke-width="4" stroke-linejoin="round"/>
     <polygon points="60,46 76,60 60,74 44,60" fill="#facc15"/>
     <line x1="20" y1="92" x2="18" y2="104" stroke="#facc15" stroke-width="4"/>
     <line x1="36" y1="92" x2="36" y2="104" stroke="#facc15" stroke-width="4"/>
     <line x1="60" y1="92" x2="60" y2="104" stroke="#facc15" stroke-width="4"/>
     <line x1="84" y1="92" x2="84" y2="104" stroke="#facc15" stroke-width="4"/>
     <line x1="100" y1="92" x2="102" y2="104" stroke="#facc15" stroke-width="4"/>`,
  ),
  tomate: wrap(
    '#fef9c3',
    `<circle cx="60" cy="66" r="34" fill="#ef4444" stroke="#991b1b" stroke-width="4"/>
     <ellipse cx="46" cy="54" rx="8" ry="12" fill="#fca5a5" opacity="0.55" transform="rotate(-22 46 54)"/>
     <polygon points="60,36 52,22 60,28 68,20 66,34 78,28 66,40 44,40 48,30" fill="#16a34a" stroke="#14532d" stroke-width="3"/>
     <rect x="57" y="16" width="6" height="14" rx="2" fill="#15803d"/>`,
  ),
  banane: wrap(
    '#dbeafe',
    `<path d="M26 84 C52 96, 92 78, 92 32 C84 52, 62 72, 30 70 Z" fill="#facc15" stroke="#a16207" stroke-width="4" stroke-linejoin="round"/>
     <rect x="86" y="24" width="10" height="10" rx="2" fill="#78350f" transform="rotate(15 91 29)"/>
     <circle cx="28" cy="76" r="4" fill="#78350f"/>`,
  ),
  robot: wrap(
    '#e0e7ff',
    `<line x1="60" y1="14" x2="60" y2="28" stroke="#475569" stroke-width="5"/>
     <circle cx="60" cy="14" r="6" fill="#ef4444" stroke="#7f1d1d" stroke-width="3"/>
     <rect x="34" y="26" width="52" height="34" rx="8" fill="#64748b" stroke="#1e293b" stroke-width="4"/>
     <circle cx="48" cy="42" r="7" fill="#38bdf8" stroke="#0c4a6e" stroke-width="3"/>
     <circle cx="72" cy="42" r="7" fill="#38bdf8" stroke="#0c4a6e" stroke-width="3"/>
     <rect x="46" y="51" width="28" height="5" rx="2" fill="#facc15"/>
     <rect x="30" y="64" width="60" height="36" rx="8" fill="#94a3b8" stroke="#1e293b" stroke-width="4"/>
     <circle cx="48" cy="80" r="6" fill="#22c55e"/>
     <circle cx="68" cy="80" r="6" fill="#ef4444"/>
     <rect x="14" y="68" width="16" height="22" rx="6" fill="#64748b" stroke="#1e293b" stroke-width="4"/>
     <rect x="90" y="68" width="16" height="22" rx="6" fill="#64748b" stroke="#1e293b" stroke-width="4"/>`,
  ),
  domino: wrap(
    '#dcfce7',
    `<rect x="32" y="14" width="56" height="92" rx="10" fill="#ffffff" stroke="#1e293b" stroke-width="5"/>
     <line x1="36" y1="60" x2="84" y2="60" stroke="#1e293b" stroke-width="5"/>
     <circle cx="48" cy="30" r="6" fill="#0f172a"/>
     <circle cx="72" cy="44" r="6" fill="#0f172a"/>
     <circle cx="48" cy="74" r="6" fill="#e11d48"/>
     <circle cx="60" cy="84" r="6" fill="#e11d48"/>
     <circle cx="72" cy="94" r="6" fill="#e11d48"/>`,
  ),
  cube: wrap(
    '#fef3c7',
    `<polygon points="60,18 98,38 60,58 22,38" fill="#facc15" stroke="#854d0e" stroke-width="4" stroke-linejoin="round"/>
     <polygon points="22,38 60,58 60,102 22,82" fill="#2563eb" stroke="#1e3a8a" stroke-width="4" stroke-linejoin="round"/>
     <polygon points="98,38 60,58 60,102 98,82" fill="#e11d48" stroke="#881337" stroke-width="4" stroke-linejoin="round"/>`,
  ),
  lit: wrap(
    '#ede9fe',
    `<rect x="16" y="34" width="12" height="58" rx="4" fill="#78350f" stroke="#451a03" stroke-width="3"/>
     <rect x="92" y="54" width="12" height="38" rx="4" fill="#78350f" stroke="#451a03" stroke-width="3"/>
     <rect x="26" y="58" width="68" height="24" rx="4" fill="#e2e8f0" stroke="#475569" stroke-width="3"/>
     <rect x="28" y="48" width="24" height="14" rx="6" fill="#ffffff" stroke="#94a3b8" stroke-width="3"/>
     <rect x="46" y="58" width="48" height="24" rx="5" fill="#2563eb" stroke="#1e3a8a" stroke-width="3"/>`,
  ),

  // ===== WORLD 3 =====
  chat: wrap(
    '#ffedd5',
    `<polygon points="28,48 36,18 54,38" fill="#f97316" stroke="#7c2d12" stroke-width="4" stroke-linejoin="round"/>
     <polygon points="92,48 84,18 66,38" fill="#f97316" stroke="#7c2d12" stroke-width="4" stroke-linejoin="round"/>
     <ellipse cx="60" cy="64" rx="36" ry="30" fill="#fb923c" stroke="#7c2d12" stroke-width="4"/>
     <circle cx="46" cy="58" r="5" fill="#0f172a"/>
     <circle cx="74" cy="58" r="5" fill="#0f172a"/>
     <polygon points="54,68 66,68 60,76" fill="#f43f5e"/>
     <line x1="16" y1="68" x2="36" y2="70" stroke="#7c2d12" stroke-width="3"/>
     <line x1="16" y1="78" x2="36" y2="75" stroke="#7c2d12" stroke-width="3"/>
     <line x1="104" y1="68" x2="84" y2="70" stroke="#7c2d12" stroke-width="3"/>
     <line x1="104" y1="78" x2="84" y2="75" stroke="#7c2d12" stroke-width="3"/>`,
  ),
  loup: wrap(
    '#e2e8f0',
    `<polygon points="26,52 30,16 52,38" fill="#64748b" stroke="#1e293b" stroke-width="4" stroke-linejoin="round"/>
     <polygon points="94,52 90,16 68,38" fill="#64748b" stroke="#1e293b" stroke-width="4" stroke-linejoin="round"/>
     <path d="M24 58 Q60 22 96 58 L84 90 L60 100 L36 90 Z" fill="#64748b" stroke="#1e293b" stroke-width="4" stroke-linejoin="round"/>
     <path d="M40 72 Q60 62 80 72 L60 98 Z" fill="#f1f5f9"/>
     <circle cx="46" cy="56" r="5" fill="#facc15" stroke="#0f172a" stroke-width="2"/>
     <circle cx="74" cy="56" r="5" fill="#facc15" stroke="#0f172a" stroke-width="2"/>
     <ellipse cx="60" cy="82" rx="9" ry="6" fill="#0f172a"/>`,
  ),
  chou: wrap(
    '#fef9c3',
    `<circle cx="60" cy="64" r="34" fill="#22c55e" stroke="#14532d" stroke-width="4"/>
     <circle cx="44" cy="60" r="22" fill="#4ade80" stroke="#15803d" stroke-width="3"/>
     <circle cx="76" cy="60" r="22" fill="#4ade80" stroke="#15803d" stroke-width="3"/>
     <circle cx="60" cy="56" r="20" fill="#86efac" stroke="#15803d" stroke-width="3"/>
     <path d="M52 50 Q60 64 68 50" fill="none" stroke="#15803d" stroke-width="3"/>`,
  ),
  mouton: wrap(
    '#dbeafe',
    `<circle cx="40" cy="60" r="18" fill="#ffffff" stroke="#94a3b8" stroke-width="4"/>
     <circle cx="60" cy="48" r="20" fill="#ffffff" stroke="#94a3b8" stroke-width="4"/>
     <circle cx="80" cy="60" r="18" fill="#ffffff" stroke="#94a3b8" stroke-width="4"/>
     <circle cx="60" cy="68" r="22" fill="#ffffff" stroke="#94a3b8" stroke-width="4"/>
     <rect x="44" y="84" width="8" height="20" rx="3" fill="#1e293b"/>
     <rect x="68" y="84" width="8" height="20" rx="3" fill="#1e293b"/>
     <ellipse cx="34" cy="58" rx="14" ry="16" fill="#1e293b"/>
     <circle cx="29" cy="55" r="3" fill="#fff"/>
     <circle cx="38" cy="55" r="3" fill="#fff"/>`,
  ),
  roi: wrap(
    '#fef3c7',
    `<circle cx="60" cy="70" r="24" fill="#fde68a" stroke="#92400e" stroke-width="4"/>
     <circle cx="51" cy="68" r="3.5" fill="#0f172a"/>
     <circle cx="69" cy="68" r="3.5" fill="#0f172a"/>
     <path d="M50 80 Q60 88 70 80" fill="none" stroke="#92400e" stroke-width="3.5" stroke-linecap="round"/>
     <polygon points="32,54 32,22 48,38 60,18 72,38 88,22 88,54" fill="#facc15" stroke="#a16207" stroke-width="4" stroke-linejoin="round"/>
     <circle cx="60" cy="44" r="5" fill="#e11d48"/>
     <circle cx="42" cy="46" r="4" fill="#2563eb"/>
     <circle cx="78" cy="46" r="4" fill="#16a34a"/>`,
  ),
  poire: wrap(
    '#fef9c3',
    `<path d="M60 28 C72 28 74 44 82 58 C92 74 84 98 60 98 C36 98 28 74 38 58 C46 44 48 28 60 28 Z" fill="#84cc16" stroke="#365314" stroke-width="4"/>
     <path d="M60 28 L64 14" stroke="#78350f" stroke-width="5" stroke-linecap="round"/>
     <ellipse cx="74" cy="22" rx="11" ry="6" fill="#22c55e" stroke="#14532d" stroke-width="3" transform="rotate(-20 74 22)"/>`,
  ),
  roue: wrap(
    '#e0f2fe',
    `<circle cx="60" cy="60" r="40" fill="#1e293b" stroke="#0f172a" stroke-width="4"/>
     <circle cx="60" cy="60" r="24" fill="#cbd5e1" stroke="#475569" stroke-width="4"/>
     <line x1="60" y1="36" x2="60" y2="84" stroke="#475569" stroke-width="5"/>
     <line x1="36" y1="60" x2="84" y2="60" stroke="#475569" stroke-width="5"/>
     <circle cx="60" cy="60" r="8" fill="#e11d48" stroke="#7f1d1d" stroke-width="3"/>`,
  ),
  ane: wrap(
    '#dcfce7',
    `<rect x="36" y="12" width="12" height="36" rx="6" fill="#94a3b8" stroke="#334155" stroke-width="4" transform="rotate(-12 42 30)"/>
     <rect x="72" y="12" width="12" height="36" rx="6" fill="#94a3b8" stroke="#334155" stroke-width="4" transform="rotate(12 78 30)"/>
     <ellipse cx="60" cy="68" rx="30" ry="30" fill="#94a3b8" stroke="#334155" stroke-width="4"/>
     <ellipse cx="60" cy="80" rx="20" ry="15" fill="#e2e8f0"/>
     <circle cx="48" cy="60" r="4.5" fill="#0f172a"/>
     <circle cx="72" cy="60" r="4.5" fill="#0f172a"/>
     <circle cx="52" cy="79" r="3" fill="#334155"/>
     <circle cx="68" cy="79" r="3" fill="#334155"/>`,
  ),

  // ===== WORLD 4 =====
  bateau: wrap(
    '#bae6fd',
    `<rect x="56" y="20" width="6" height="54" fill="#78350f"/>
     <polygon points="62,22 98,64 62,64" fill="#ffffff" stroke="#cbd5e1" stroke-width="3" stroke-linejoin="round"/>
     <polygon points="56,30 30,64 56,64" fill="#facc15" stroke="#a16207" stroke-width="3" stroke-linejoin="round"/>
     <polygon points="18,70 102,70 88,92 32,92" fill="#dc2626" stroke="#7f1d1d" stroke-width="4" stroke-linejoin="round"/>
     <path d="M10 96 Q28 88 46 96 T82 96 T114 96" fill="none" stroke="#0284c7" stroke-width="6" stroke-linecap="round"/>`,
  ),
  gateau: wrap(
    '#fce7f3',
    `<rect x="22" y="64" width="76" height="32" rx="8" fill="#f472b6" stroke="#9d174d" stroke-width="4"/>
     <rect x="22" y="54" width="76" height="16" rx="8" fill="#fef3c7" stroke="#9d174d" stroke-width="4"/>
     <rect x="56" y="30" width="8" height="24" rx="2" fill="#38bdf8" stroke="#0369a1" stroke-width="3"/>
     <ellipse cx="60" cy="20" rx="6" ry="10" fill="#facc15" stroke="#ea580c" stroke-width="2.5"/>
     <circle cx="38" cy="80" r="4" fill="#fef08a"/>
     <circle cx="60" cy="80" r="4" fill="#fef08a"/>
     <circle cx="82" cy="80" r="4" fill="#fef08a"/>`,
  ),
  lapin: wrap(
    '#dcfce7',
    `<ellipse cx="44" cy="34" rx="9" ry="26" fill="#f8fafc" stroke="#64748b" stroke-width="4" transform="rotate(-10 44 34)"/>
     <ellipse cx="76" cy="34" rx="9" ry="26" fill="#f8fafc" stroke="#64748b" stroke-width="4" transform="rotate(10 76 34)"/>
     <ellipse cx="44" cy="36" rx="4" ry="16" fill="#fbcfe8" transform="rotate(-10 44 36)"/>
     <ellipse cx="76" cy="36" rx="4" ry="16" fill="#fbcfe8" transform="rotate(10 76 36)"/>
     <circle cx="60" cy="72" r="28" fill="#f8fafc" stroke="#64748b" stroke-width="4"/>
     <circle cx="48" cy="68" r="4.5" fill="#0f172a"/>
     <circle cx="72" cy="68" r="4.5" fill="#0f172a"/>
     <polygon points="54,78 66,78 60,86" fill="#f472b6"/>`,
  ),
  sapin: wrap(
    '#dbeafe',
    `<rect x="52" y="84" width="16" height="22" rx="3" fill="#78350f" stroke="#451a03" stroke-width="3"/>
     <polygon points="60,40 22,88 98,88" fill="#16a34a" stroke="#14532d" stroke-width="4" stroke-linejoin="round"/>
     <polygon points="60,24 30,66 90,66" fill="#22c55e" stroke="#14532d" stroke-width="4" stroke-linejoin="round"/>
     <polygon points="60,10 38,44 82,44" fill="#4ade80" stroke="#14532d" stroke-width="4" stroke-linejoin="round"/>`,
  ),
  panda: wrap(
    '#dcfce7',
    `<circle cx="34" cy="34" r="14" fill="#0f172a"/>
     <circle cx="86" cy="34" r="14" fill="#0f172a"/>
     <ellipse cx="60" cy="66" rx="36" ry="32" fill="#ffffff" stroke="#0f172a" stroke-width="4"/>
     <ellipse cx="44" cy="62" rx="10" ry="12" fill="#0f172a" transform="rotate(-15 44 62)"/>
     <ellipse cx="76" cy="62" rx="10" ry="12" fill="#0f172a" transform="rotate(15 76 62)"/>
     <circle cx="44" cy="61" r="4" fill="#fff"/>
     <circle cx="76" cy="61" r="4" fill="#fff"/>
     <ellipse cx="60" cy="76" rx="7" ry="5" fill="#0f172a"/>`,
  ),
  dent: wrap(
    '#e0f2fe',
    `<path d="M36 28 C22 28 18 46 24 62 L32 96 C34 104 46 102 48 92 L54 74 C56 68 64 68 66 74 L72 92 C74 102 86 104 88 96 L96 62 C102 46 98 28 84 28 C74 28 68 34 60 34 C52 34 46 28 36 28 Z" fill="#ffffff" stroke="#64748b" stroke-width="4" stroke-linejoin="round"/>
     <ellipse cx="40" cy="44" rx="5" ry="9" fill="#e0f2fe" transform="rotate(-18 40 44)"/>`,
  ),
  main: wrap(
    '#fef3c7',
    `<rect x="34" y="48" width="52" height="50" rx="16" fill="#fde047" stroke="#92400e" stroke-width="4"/>
     <rect x="34" y="20" width="12" height="36" rx="6" fill="#fde047" stroke="#92400e" stroke-width="4"/>
     <rect x="48" y="14" width="12" height="40" rx="6" fill="#fde047" stroke="#92400e" stroke-width="4"/>
     <rect x="62" y="18" width="12" height="38" rx="6" fill="#fde047" stroke="#92400e" stroke-width="4"/>
     <rect x="76" y="28" width="11" height="32" rx="5.5" fill="#fde047" stroke="#92400e" stroke-width="4"/>
     <rect x="16" y="54" width="24" height="12" rx="6" fill="#fde047" stroke="#92400e" stroke-width="4" transform="rotate(-35 28 60)"/>`,
  ),
  chapeau: wrap(
    '#e0e7ff',
    `<ellipse cx="60" cy="78" rx="48" ry="14" fill="#1e293b"/>
     <path d="M32 76 L38 34 C40 24 80 24 82 34 L88 76 Z" fill="#334155" stroke="#0f172a" stroke-width="4" stroke-linejoin="round"/>
     <rect x="33" y="60" width="54" height="12" fill="#e11d48"/>`,
  ),

  // ===== WORLD 5 =====
  fleur: wrap(
    '#dcfce7',
    `<line x1="60" y1="62" x2="60" y2="108" stroke="#16a34a" stroke-width="8" stroke-linecap="round"/>
     <ellipse cx="44" cy="92" rx="14" ry="7" fill="#22c55e" stroke="#14532d" stroke-width="3" transform="rotate(-25 44 92)"/>
     <circle cx="60" cy="28" r="15" fill="#f472b6" stroke="#9d174d" stroke-width="3"/>
     <circle cx="38" cy="44" r="15" fill="#f472b6" stroke="#9d174d" stroke-width="3"/>
     <circle cx="82" cy="44" r="15" fill="#f472b6" stroke="#9d174d" stroke-width="3"/>
     <circle cx="46" cy="64" r="15" fill="#f472b6" stroke="#9d174d" stroke-width="3"/>
     <circle cx="74" cy="64" r="15" fill="#f472b6" stroke="#9d174d" stroke-width="3"/>
     <circle cx="60" cy="48" r="14" fill="#facc15" stroke="#a16207" stroke-width="4"/>`,
  ),
  train: wrap(
    '#bae6fd',
    `<rect x="18" y="42" width="76" height="44" rx="8" fill="#2563eb" stroke="#1e3a8a" stroke-width="4"/>
     <rect x="18" y="28" width="32" height="22" rx="4" fill="#e11d48" stroke="#7f1d1d" stroke-width="4"/>
     <rect x="26" y="34" width="16" height="12" rx="2" fill="#bae6fd"/>
     <rect x="70" y="22" width="14" height="22" rx="2" fill="#334155"/>
     <circle cx="82" cy="14" r="6" fill="#fff"/>
     <circle cx="94" cy="10" r="4" fill="#fff"/>
     <circle cx="34" cy="88" r="12" fill="#1e293b" stroke="#facc15" stroke-width="4"/>
     <circle cx="60" cy="88" r="10" fill="#1e293b" stroke="#facc15" stroke-width="3"/>
     <circle cx="84" cy="88" r="10" fill="#1e293b" stroke="#facc15" stroke-width="3"/>`,
  ),
  tigre: wrap(
    '#fef3c7',
    `<circle cx="32" cy="34" r="12" fill="#f97316" stroke="#7c2d12" stroke-width="4"/>
     <circle cx="88" cy="34" r="12" fill="#f97316" stroke="#7c2d12" stroke-width="4"/>
     <ellipse cx="60" cy="64" rx="36" ry="32" fill="#f97316" stroke="#7c2d12" stroke-width="4"/>
     <path d="M52 34 L60 48 L68 34" fill="#0f172a"/>
     <path d="M26 56 L42 60 L28 68" fill="#0f172a"/>
     <path d="M94 56 L78 60 L92 68" fill="#0f172a"/>
     <circle cx="46" cy="60" r="5" fill="#0f172a"/>
     <circle cx="74" cy="60" r="5" fill="#0f172a"/>
     <ellipse cx="60" cy="76" rx="16" ry="12" fill="#fff7ed"/>
     <polygon points="54,72 66,72 60,80" fill="#0f172a"/>`,
  ),
  plume: wrap(
    '#ede9fe',
    `<path d="M92 20 C60 22, 34 46, 32 82 C58 80, 88 54, 92 20 Z" fill="#38bdf8" stroke="#0369a1" stroke-width="4" stroke-linejoin="round"/>
     <line x1="90" y1="22" x2="22" y2="100" stroke="#0c4a6e" stroke-width="5" stroke-linecap="round"/>
     <line x1="60" y1="36" x2="64" y2="52" stroke="#e0f2fe" stroke-width="3"/>
     <line x1="48" y1="48" x2="54" y2="66" stroke="#e0f2fe" stroke-width="3"/>`,
  ),
  cle: wrap(
    '#fef9c3',
    `<circle cx="38" cy="60" r="22" fill="#facc15" stroke="#a16207" stroke-width="5"/>
     <circle cx="38" cy="60" r="9" fill="#fef9c3" stroke="#a16207" stroke-width="4"/>
     <rect x="58" y="54" width="44" height="12" rx="4" fill="#facc15" stroke="#a16207" stroke-width="4"/>
     <rect x="82" y="66" width="8" height="14" rx="2" fill="#facc15" stroke="#a16207" stroke-width="3"/>
     <rect x="94" y="66" width="8" height="10" rx="2" fill="#facc15" stroke="#a16207" stroke-width="3"/>`,
  ),
  livre: wrap(
    '#ffedd5',
    `<rect x="22" y="20" width="76" height="80" rx="6" fill="#2563eb" stroke="#1e3a8a" stroke-width="4"/>
     <rect x="22" y="20" width="16" height="80" rx="4" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="4"/>
     <rect x="46" y="34" width="42" height="14" rx="3" fill="#facc15"/>
     <rect x="46" y="56" width="32" height="8" rx="3" fill="#bfdbfe"/>
     <rect x="46" y="70" width="38" height="8" rx="3" fill="#bfdbfe"/>`,
  ),
  fraise: wrap(
    '#fce7f3',
    `<path d="M60 98 C34 90, 24 62, 32 42 C38 28, 82 28, 88 42 C96 62, 86 90, 60 98 Z" fill="#e11d48" stroke="#881337" stroke-width="4"/>
     <polygon points="60,38 42,24 54,32 60,18 66,32 78,24" fill="#16a34a" stroke="#14532d" stroke-width="3"/>
     <circle cx="46" cy="54" r="3" fill="#fde047"/>
     <circle cx="62" cy="50" r="3" fill="#fde047"/>
     <circle cx="76" cy="58" r="3" fill="#fde047"/>
     <circle cx="52" cy="72" r="3" fill="#fde047"/>
     <circle cx="70" cy="74" r="3" fill="#fde047"/>`,
  ),
  brique: wrap(
    '#fee2e2',
    `<rect x="24" y="36" width="24" height="16" rx="4" fill="#ef4444" stroke="#7f1d1d" stroke-width="3.5"/>
     <rect x="72" y="36" width="24" height="16" rx="4" fill="#ef4444" stroke="#7f1d1d" stroke-width="3.5"/>
     <rect x="14" y="48" width="92" height="44" rx="6" fill="#dc2626" stroke="#7f1d1d" stroke-width="4"/>
     <rect x="22" y="54" width="76" height="8" rx="3" fill="#fca5a5" opacity="0.5"/>`,
  ),

  // ===== WORLD 6 =====
  garcon: wrap(
    '#dbeafe',
    `<circle cx="60" cy="54" r="24" fill="#fde68a" stroke="#92400e" stroke-width="4"/>
     <path d="M36 48 Q42 22 68 24 Q86 26 84 48 Q70 36 52 38 Z" fill="#78350f" stroke="#451a03" stroke-width="3"/>
     <circle cx="51" cy="54" r="3.5" fill="#0f172a"/>
     <circle cx="69" cy="54" r="3.5" fill="#0f172a"/>
     <path d="M50 64 Q60 72 70 64" fill="none" stroke="#92400e" stroke-width="3.5" stroke-linecap="round"/>
     <path d="M34 102 C34 82 86 82 86 102 Z" fill="#2563eb" stroke="#1e3a8a" stroke-width="4"/>`,
  ),
  girafe: wrap(
    '#fef3c7',
    `<rect x="52" y="44" width="18" height="62" rx="6" fill="#facc15" stroke="#a16207" stroke-width="4"/>
     <ellipse cx="64" cy="40" rx="22" ry="15" fill="#facc15" stroke="#a16207" stroke-width="4"/>
     <line x1="50" y1="26" x2="46" y2="14" stroke="#a16207" stroke-width="4"/>
     <circle cx="46" cy="14" r="4.5" fill="#78350f"/>
     <line x1="64" y1="26" x2="66" y2="14" stroke="#a16207" stroke-width="4"/>
     <circle cx="66" cy="14" r="4.5" fill="#78350f"/>
     <circle cx="64" cy="36" r="3.5" fill="#0f172a"/>
     <circle cx="58" cy="64" r="4.5" fill="#b45309"/>
     <circle cx="64" cy="80" r="5" fill="#b45309"/>
     <circle cx="57" cy="94" r="4" fill="#b45309"/>`,
  ),
  citron: wrap(
    '#dcfce7',
    `<ellipse cx="60" cy="62" rx="38" ry="26" fill="#fde047" stroke="#a16207" stroke-width="4" transform="rotate(-18 60 62)"/>
     <circle cx="24" cy="74" r="6" fill="#facc15" stroke="#a16207" stroke-width="3"/>
     <circle cx="96" cy="50" r="6" fill="#facc15" stroke="#a16207" stroke-width="3"/>
     <ellipse cx="48" cy="50" rx="14" ry="5" fill="#fef9c3" opacity="0.7" transform="rotate(-18 48 50)"/>`,
  ),
  chateau: wrap(
    '#ede9fe',
    `<rect x="18" y="42" width="22" height="60" fill="#cbd5e1" stroke="#334155" stroke-width="4"/>
     <rect x="80" y="42" width="22" height="60" fill="#cbd5e1" stroke="#334155" stroke-width="4"/>
     <rect x="38" y="54" width="44" height="48" fill="#e2e8f0" stroke="#334155" stroke-width="4"/>
     <polygon points="14,44 29,18 44,44" fill="#7c3aed" stroke="#4c1d95" stroke-width="4"/>
     <polygon points="76,44 91,18 106,44" fill="#7c3aed" stroke="#4c1d95" stroke-width="4"/>
     <path d="M50 102 V80 A10 10 0 0 1 70 80 V102 Z" fill="#78350f"/>`,
  ),
  fusee: wrap(
    '#0f172a',
    `<polygon points="48,80 60,108 72,80" fill="#f97316"/>
     <polygon points="52,80 60,98 68,80" fill="#facc15"/>
     <polygon points="42,74 26,90 46,88" fill="#e11d48" stroke="#7f1d1d" stroke-width="3"/>
     <polygon points="78,74 94,90 74,88" fill="#e11d48" stroke="#7f1d1d" stroke-width="3"/>
     <path d="M60 14 C80 34 80 76 76 86 L44 86 C40 76 40 34 60 14 Z" fill="#f8fafc" stroke="#475569" stroke-width="4"/>
     <path d="M60 14 C70 24 74 34 75 40 L45 40 C46 34 50 24 60 14 Z" fill="#e11d48"/>
     <circle cx="60" cy="58" r="11" fill="#38bdf8" stroke="#0c4a6e" stroke-width="4"/>`,
  ),
  nez: wrap(
    '#ffedd5',
    `<circle cx="60" cy="60" r="44" fill="#fde68a" stroke="#b45309" stroke-width="4"/>
     <circle cx="42" cy="46" r="5" fill="#0f172a"/>
     <circle cx="78" cy="46" r="5" fill="#0f172a"/>
     <path d="M60 44 L50 72 Q60 80 70 72 Z" fill="#f59e0b" stroke="#92400e" stroke-width="4" stroke-linejoin="round"/>`,
  ),
  rocher: wrap(
    '#e0f2fe',
    `<polygon points="18,92 28,52 58,32 88,46 102,92" fill="#64748b" stroke="#1e293b" stroke-width="4" stroke-linejoin="round"/>
     <polygon points="28,52 58,32 62,62 32,74" fill="#94a3b8"/>
     <polygon points="58,32 88,46 74,72 62,62" fill="#cbd5e1"/>`,
  ),
  glace: wrap(
    '#fce7f3',
    `<polygon points="40,56 80,56 60,104" fill="#d97706" stroke="#78350f" stroke-width="4" stroke-linejoin="round"/>
     <circle cx="48" cy="50" r="16" fill="#38bdf8" stroke="#0369a1" stroke-width="3.5"/>
     <circle cx="72" cy="50" r="16" fill="#f472b6" stroke="#9d174d" stroke-width="3.5"/>
     <circle cx="60" cy="34" r="16" fill="#fef08a" stroke="#a16207" stroke-width="3.5"/>`,
  ),

  // ===== WORLD 1 (new 12) =====
  rue: wrap('#e2e8f0', `<polygon points="46,16 74,16 104,104 16,104" fill="#475569"/><rect x="57" y="24" width="6" height="14" rx="2" fill="#f8fafc"/><rect x="57" y="50" width="6" height="16" rx="2" fill="#f8fafc"/><rect x="56" y="78" width="8" height="20" rx="2" fill="#f8fafc"/>`),
  sol: wrap('#bae6fd', `<rect x="0" y="68" width="120" height="52" fill="#92400e"/><rect x="0" y="58" width="120" height="18" rx="6" fill="#22c55e"/><circle cx="30" cy="86" r="5" fill="#78350f"/><circle cx="78" cy="96" r="6" fill="#78350f"/><circle cx="56" cy="82" r="4" fill="#b45309"/>`),
  vis: wrap('#e0e7ff', `<rect x="34" y="20" width="52" height="16" rx="6" fill="#94a3b8" stroke="#334155" stroke-width="4"/><line x1="60" y1="20" x2="60" y2="36" stroke="#334155" stroke-width="4"/><rect x="50" y="36" width="20" height="60" fill="#cbd5e1" stroke="#334155" stroke-width="4"/><path d="M50 48 L70 54 M50 62 L70 68 M50 76 L70 82" stroke="#475569" stroke-width="4"/><polygon points="50,96 70,96 60,108" fill="#64748b"/>`),
  mer: wrap('#bae6fd', `<rect x="0" y="56" width="120" height="64" fill="#0284c7"/><path d="M0 58 Q18 42 36 58 T72 58 T108 58 T144 58 V74 H0 Z" fill="#38bdf8"/><path d="M8 84 Q28 74 48 84 T88 84 T128 84" fill="none" stroke="#e0f2fe" stroke-width="5" stroke-linecap="round"/><circle cx="92" cy="28" r="14" fill="#fde047"/>`),
  fer: wrap('#fee2e2', `<path d="M26 84 H96 L88 52 H44 Z" fill="#ef4444" stroke="#7f1d1d" stroke-width="4" stroke-linejoin="round"/><path d="M40 52 L48 34 H82 L88 52" fill="none" stroke="#1e293b" stroke-width="7" stroke-linejoin="round"/><rect x="24" y="84" width="74" height="10" rx="4" fill="#94a3b8" stroke="#334155" stroke-width="3"/>`),
  ver: wrap('#dcfce7', `<path d="M20 76 Q38 46 58 76 T98 76" fill="none" stroke="#ec4899" stroke-width="18" stroke-linecap="round"/><circle cx="96" cy="70" r="3.5" fill="#0f172a"/><circle cx="102" cy="76" r="2" fill="#be185d"/>`),
  ami: wrap('#fef3c7', `<circle cx="42" cy="40" r="16" fill="#fdba74" stroke="#9a3412" stroke-width="3.5"/><circle cx="78" cy="40" r="16" fill="#fde68a" stroke="#a16207" stroke-width="3.5"/><rect x="24" y="58" width="36" height="40" rx="14" fill="#3b82f6"/><rect x="60" y="58" width="36" height="40" rx="14" fill="#ec4899"/><circle cx="37" cy="38" r="2.5" fill="#0f172a"/><circle cx="47" cy="38" r="2.5" fill="#0f172a"/><circle cx="73" cy="38" r="2.5" fill="#0f172a"/><circle cx="83" cy="38" r="2.5" fill="#0f172a"/>`),
  os: wrap('#e0f2fe', `<rect x="28" y="50" width="64" height="20" fill="#f8fafc" stroke="#64748b" stroke-width="3.5"/><circle cx="28" cy="48" r="12" fill="#f8fafc" stroke="#64748b" stroke-width="3.5"/><circle cx="28" cy="72" r="12" fill="#f8fafc" stroke="#64748b" stroke-width="3.5"/><circle cx="92" cy="48" r="12" fill="#f8fafc" stroke="#64748b" stroke-width="3.5"/><circle cx="92" cy="72" r="12" fill="#f8fafc" stroke="#64748b" stroke-width="3.5"/><rect x="26" y="52" width="68" height="16" fill="#f8fafc"/>`),
  or: wrap('#fef9c3', `<polygon points="22,86 38,48 82,48 98,86" fill="#facc15" stroke="#a16207" stroke-width="4" stroke-linejoin="round"/><polygon points="38,48 82,48 74,60 46,60" fill="#fef08a"/><polygon points="56,22 60,34 72,38 60,42 56,54 52,42 40,38 52,34" fill="#ffffff"/>`),
  fee: wrap('#f3e8ff', `<ellipse cx="42" cy="56" rx="22" ry="14" fill="#bae6fd" opacity="0.85" transform="rotate(-24 42 56)"/><ellipse cx="78" cy="56" rx="22" ry="14" fill="#bae6fd" opacity="0.85" transform="rotate(24 78 56)"/><polygon points="60,44 38,94 82,94" fill="#ec4899" stroke="#9d174d" stroke-width="3.5"/><circle cx="60" cy="36" r="14" fill="#fde68a" stroke="#9a3412" stroke-width="3"/><polygon points="48,26 60,12 72,26" fill="#facc15"/>`),
  rose: wrap('#dcfce7', `<rect x="57" y="56" width="6" height="48" rx="3" fill="#16a34a"/><ellipse cx="44" cy="76" rx="14" ry="7" fill="#22c55e" transform="rotate(-28 44 76)"/><ellipse cx="76" cy="72" rx="14" ry="7" fill="#22c55e" transform="rotate(26 76 72)"/><circle cx="60" cy="40" r="22" fill="#e11d48" stroke="#9f1239" stroke-width="4"/><circle cx="60" cy="38" r="12" fill="#fb7185"/><circle cx="60" cy="38" r="5" fill="#be123c"/>`),
  vase: wrap('#dbeafe', `<ellipse cx="60" cy="74" rx="26" ry="28" fill="#0ea5e9" stroke="#0369a1" stroke-width="4"/><rect x="46" y="28" width="28" height="26" rx="6" fill="#38bdf8" stroke="#0369a1" stroke-width="4"/><ellipse cx="60" cy="28" rx="18" ry="6" fill="#7dd3fc" stroke="#0369a1" stroke-width="3.5"/><path d="M52 24 L42 12 M68 24 L78 12" stroke="#16a34a" stroke-width="4" stroke-linecap="round"/>`),

  // ===== WORLD 2 (new 12) =====
  bal: wrap('#fae8ff', `<circle cx="30" cy="26" r="10" fill="#ec4899"/><circle cx="60" cy="18" r="10" fill="#facc15"/><circle cx="90" cy="26" r="10" fill="#38bdf8"/><circle cx="60" cy="64" r="26" fill="#a855f7" stroke="#6b21a8" stroke-width="4"/><path d="M36 64 H84 M60 38 V90" stroke="#e9d5ff" stroke-width="3"/>`),
  bus: wrap('#fef9c3', `<rect x="14" y="34" width="92" height="52" rx="10" fill="#facc15" stroke="#a16207" stroke-width="4"/><rect x="22" y="42" width="20" height="20" rx="4" fill="#bae6fd" stroke="#0369a1" stroke-width="3"/><rect x="48" y="42" width="20" height="20" rx="4" fill="#bae6fd" stroke="#0369a1" stroke-width="3"/><rect x="74" y="42" width="24" height="20" rx="4" fill="#bae6fd" stroke="#0369a1" stroke-width="3"/><circle cx="34" cy="86" r="12" fill="#1e293b"/><circle cx="86" cy="86" r="12" fill="#1e293b"/>`),
  pot: wrap('#ffedd5', `<polygon points="30,44 90,44 80,100 40,100" fill="#c2410c" stroke="#7c2d12" stroke-width="4" stroke-linejoin="round"/><rect x="24" y="32" width="72" height="16" rx="5" fill="#ea580c" stroke="#7c2d12" stroke-width="4"/>`),
  rat: wrap('#e2e8f0', `<ellipse cx="62" cy="68" rx="28" ry="18" fill="#64748b" stroke="#334155" stroke-width="4"/><circle cx="82" cy="54" r="10" fill="#94a3b8" stroke="#334155" stroke-width="3.5"/><circle cx="92" cy="68" r="4" fill="#f472b6"/><path d="M34 70 Q12 64 16 42" fill="none" stroke="#f472b6" stroke-width="5" stroke-linecap="round"/><circle cx="84" cy="62" r="2.5" fill="#0f172a"/>`),
  sac: wrap('#fef3c7', `<rect x="26" y="42" width="68" height="58" rx="14" fill="#ef4444" stroke="#991b1b" stroke-width="4"/><path d="M40 42 C40 16, 80 16, 80 42" fill="none" stroke="#991b1b" stroke-width="6"/><rect x="44" y="64" width="32" height="14" rx="5" fill="#facc15"/>`),
  lac: wrap('#dcfce7', `<ellipse cx="60" cy="68" rx="48" ry="26" fill="#0ea5e9" stroke="#0369a1" stroke-width="4"/><ellipse cx="60" cy="66" rx="34" ry="16" fill="#38bdf8"/><path d="M38 66 Q50 58 62 66 T86 66" fill="none" stroke="#e0f2fe" stroke-width="4" stroke-linecap="round"/>`),
  bol: wrap('#e0f2fe', `<path d="M18 52 H102 C100 88 82 98 60 98 C38 98 20 88 18 52 Z" fill="#3b82f6" stroke="#1e3a8a" stroke-width="4"/><ellipse cx="60" cy="52" rx="42" ry="10" fill="#60a5fa" stroke="#1e3a8a" stroke-width="4"/>`),
  dos: wrap('#fee2e2', `<rect x="34" y="44" width="52" height="58" rx="14" fill="#2563eb" stroke="#1e3a8a" stroke-width="4"/><circle cx="60" cy="28" r="14" fill="#fde68a" stroke="#9a3412" stroke-width="3.5"/><line x1="60" y1="50" x2="60" y2="96" stroke="#1e3a8a" stroke-width="4" stroke-dasharray="6 5"/>`),
  bec: wrap('#fef9c3', `<circle cx="42" cy="60" r="26" fill="#f8fafc" stroke="#475569" stroke-width="4"/><circle cx="48" cy="52" r="5" fill="#0f172a"/><polygon points="64,48 106,62 64,74" fill="#f97316" stroke="#9a3412" stroke-width="4" stroke-linejoin="round"/>`),
  kaki: wrap('#dcfce7', `<ellipse cx="60" cy="66" rx="32" ry="26" fill="#f97316" stroke="#9a3412" stroke-width="4"/><path d="M40 42 Q60 28 80 42 Q60 50 40 42 Z" fill="#16a34a" stroke="#14532d" stroke-width="3"/><rect x="57" y="24" width="6" height="14" rx="2" fill="#78350f"/>`),
  pipe: wrap('#fef3c7', `<path d="M22 44 L66 78 Q88 92 98 66 L98 48 H76 L72 64 L32 34 Z" fill="#92400e" stroke="#451a03" stroke-width="4" stroke-linejoin="round"/><circle cx="88" cy="30" r="8" fill="#cbd5e1"/><circle cx="96" cy="18" r="6" fill="#e2e8f0"/>`),
  robe: wrap('#fce7f3', `<polygon points="40,22 80,22 72,50 96,102 24,102 48,50" fill="#ec4899" stroke="#9d174d" stroke-width="4" stroke-linejoin="round"/><rect x="44" y="46" width="32" height="8" rx="3" fill="#fbcfe8"/>`),

  // ===== WORLD 3 (new 12) =====
  lion: wrap('#fef3c7', `<circle cx="60" cy="58" r="36" fill="#d97706" stroke="#78350f" stroke-width="4"/><circle cx="60" cy="60" r="22" fill="#fde68a" stroke="#a16207" stroke-width="3.5"/><circle cx="51" cy="56" r="3.5" fill="#0f172a"/><circle cx="69" cy="56" r="3.5" fill="#0f172a"/><polygon points="56,64 64,64 60,70" fill="#78350f"/>`),
  pois: wrap('#dcfce7', `<path d="M20 76 Q60 20 100 76 Q60 98 20 76 Z" fill="#4ade80" stroke="#15803d" stroke-width="4"/><circle cx="40" cy="66" r="10" fill="#16a34a"/><circle cx="60" cy="62" r="10" fill="#16a34a"/><circle cx="80" cy="66" r="10" fill="#16a34a"/>`),
  bois: wrap('#ffedd5', `<rect x="18" y="42" width="84" height="24" rx="12" fill="#92400e" stroke="#451a03" stroke-width="4"/><ellipse cx="26" cy="54" rx="8" ry="12" fill="#d97706"/><rect x="26" y="68" width="76" height="22" rx="11" fill="#78350f" stroke="#451a03" stroke-width="4"/>`),
  toit: wrap('#e0f2fe', `<rect x="30" y="56" width="60" height="44" fill="#fef3c7" stroke="#92400e" stroke-width="4"/><polygon points="14,62 60,20 106,62" fill="#dc2626" stroke="#7f1d1d" stroke-width="4" stroke-linejoin="round"/>`),
  four: wrap('#fee2e2', `<rect x="22" y="22" width="76" height="78" rx="10" fill="#e2e8f0" stroke="#475569" stroke-width="4"/><rect x="32" y="46" width="56" height="42" rx="6" fill="#0f172a"/><circle cx="40" cy="34" r="5" fill="#ef4444"/><circle cx="60" cy="34" r="5" fill="#ef4444"/><circle cx="80" cy="34" r="5" fill="#ef4444"/>`),
  tour: wrap('#e0e7ff', `<rect x="36" y="34" width="48" height="70" fill="#94a3b8" stroke="#334155" stroke-width="4"/><rect x="30" y="20" width="16" height="18" fill="#64748b" stroke="#334155" stroke-width="3"/><rect x="52" y="20" width="16" height="18" fill="#64748b" stroke="#334155" stroke-width="3"/><rect x="74" y="20" width="16" height="18" fill="#64748b" stroke="#334155" stroke-width="3"/><rect x="52" y="56" width="16" height="22" rx="8" fill="#1e293b"/>`),
  pont: wrap('#bae6fd', `<rect x="10" y="56" width="100" height="14" rx="4" fill="#92400e" stroke="#451a03" stroke-width="3.5"/><path d="M18 96 A42 36 0 0 1 102 96" fill="none" stroke="#b45309" stroke-width="10"/>`),
  rond: wrap('#fae8ff', `<circle cx="60" cy="60" r="38" fill="#3b82f6" stroke="#1e3a8a" stroke-width="6"/><circle cx="60" cy="60" r="20" fill="#93c5fd"/>`),
  niche: wrap('#dcfce7', `<rect x="28" y="50" width="64" height="50" fill="#d97706" stroke="#78350f" stroke-width="4"/><polygon points="18,54 60,18 102,54" fill="#92400e" stroke="#451a03" stroke-width="4" stroke-linejoin="round"/><path d="M46 100 V74 A14 14 0 0 1 74 74 V100 Z" fill="#1e293b"/>`),
  boue: wrap('#fef3c7', `<ellipse cx="60" cy="76" rx="44" ry="22" fill="#78350f" stroke="#451a03" stroke-width="4"/><circle cx="42" cy="58" r="7" fill="#92400e"/><circle cx="76" cy="50" r="6" fill="#78350f"/><circle cx="58" cy="44" r="4" fill="#92400e"/>`),
  mouche: wrap('#e0f2fe', `<ellipse cx="44" cy="48" rx="18" ry="12" fill="#cbd5e1" opacity="0.85" transform="rotate(-25 44 48)"/><ellipse cx="76" cy="48" rx="18" ry="12" fill="#cbd5e1" opacity="0.85" transform="rotate(25 76 48)"/><ellipse cx="60" cy="64" rx="18" ry="22" fill="#1e293b"/><circle cx="52" cy="44" r="6" fill="#ef4444"/><circle cx="68" cy="44" r="6" fill="#ef4444"/>`),
  bouton: wrap('#fce7f3', `<circle cx="60" cy="60" r="38" fill="#ec4899" stroke="#9d174d" stroke-width="5"/><circle cx="60" cy="60" r="28" fill="none" stroke="#fbcfe8" stroke-width="3"/><circle cx="49" cy="49" r="5" fill="#831843"/><circle cx="71" cy="49" r="5" fill="#831843"/><circle cx="49" cy="71" r="5" fill="#831843"/><circle cx="71" cy="71" r="5" fill="#831843"/>`),

  // ===== WORLD 4 (new 12) =====
  pain: wrap('#fef3c7', `<ellipse cx="60" cy="62" rx="44" ry="24" fill="#d97706" stroke="#78350f" stroke-width="4" transform="rotate(-12 60 62)"/><path d="M36 52 L48 64 M56 46 L68 58 M76 42 L86 52" stroke="#fef08a" stroke-width="5" stroke-linecap="round"/>`),
  bain: wrap('#e0f2fe', `<path d="M16 58 H104 V76 C104 92 88 98 60 98 C32 98 16 92 16 76 Z" fill="#f8fafc" stroke="#0369a1" stroke-width="4"/><circle cx="38" cy="46" r="12" fill="#bae6fd"/><circle cx="62" cy="38" r="15" fill="#e0f2fe"/><circle cx="84" cy="48" r="10" fill="#bae6fd"/>`),
  vent: wrap('#e0f2fe', `<path d="M14 44 H76 A12 12 0 1 0 64 32" fill="none" stroke="#0ea5e9" stroke-width="8" stroke-linecap="round"/><path d="M22 64 H92 A10 10 0 1 1 82 74" fill="none" stroke="#38bdf8" stroke-width="8" stroke-linecap="round"/><path d="M14 84 H62" fill="none" stroke="#7dd3fc" stroke-width="8" stroke-linecap="round"/>`),
  banc: wrap('#dcfce7', `<rect x="16" y="42" width="88" height="14" rx="4" fill="#b45309" stroke="#78350f" stroke-width="3.5"/><rect x="16" y="64" width="88" height="12" rx="4" fill="#d97706" stroke="#78350f" stroke-width="3.5"/><rect x="24" y="76" width="10" height="24" fill="#475569"/><rect x="86" y="76" width="10" height="24" fill="#475569"/>`),
  gant: wrap('#fee2e2', `<rect x="34" y="44" width="52" height="48" rx="18" fill="#ef4444" stroke="#991b1b" stroke-width="4"/><rect x="18" y="54" width="24" height="20" rx="10" fill="#ef4444" stroke="#991b1b" stroke-width="4" transform="rotate(-28 30 64)"/><rect x="34" y="84" width="52" height="16" rx="6" fill="#fecaca" stroke="#991b1b" stroke-width="3.5"/>`),
  seau: wrap('#bae6fd', `<polygon points="28,42 92,42 82,100 38,100" fill="#3b82f6" stroke="#1e3a8a" stroke-width="4" stroke-linejoin="round"/><path d="M32 42 A28 24 0 0 1 88 42" fill="none" stroke="#1e293b" stroke-width="5"/><ellipse cx="60" cy="42" rx="32" ry="8" fill="#93c5fd" stroke="#1e3a8a" stroke-width="3.5"/>`),
  peau: wrap('#ffedd5', `<path d="M24 88 C24 38, 60 22, 96 42 C96 82, 68 98, 24 88 Z" fill="#fdba74" stroke="#c2410c" stroke-width="4"/><path d="M40 72 Q60 54 80 62" fill="none" stroke="#fed7aa" stroke-width="5" stroke-linecap="round"/>`),
  veau: wrap('#dcfce7', `<ellipse cx="62" cy="68" rx="30" ry="20" fill="#f8fafc" stroke="#475569" stroke-width="4"/><circle cx="38" cy="50" r="16" fill="#f8fafc" stroke="#475569" stroke-width="4"/><circle cx="64" cy="66" r="8" fill="#1e293b"/><ellipse cx="32" cy="58" rx="9" ry="6" fill="#fbcfe8"/><circle cx="34" cy="46" r="2.5" fill="#0f172a"/><circle cx="42" cy="46" r="2.5" fill="#0f172a"/>`),
  taupe: wrap('#fef3c7', `<path d="M18 96 Q60 52 102 96 Z" fill="#78350f"/><ellipse cx="60" cy="58" rx="22" ry="20" fill="#334155"/><circle cx="60" cy="60" r="6" fill="#f472b6"/><circle cx="50" cy="50" r="2.5" fill="#0f172a"/><circle cx="70" cy="50" r="2.5" fill="#0f172a"/>`),
  lutin: wrap('#dcfce7', `<polygon points="34,48 60,12 86,48" fill="#16a34a" stroke="#14532d" stroke-width="4" stroke-linejoin="round"/><circle cx="60" cy="62" r="20" fill="#fde68a" stroke="#9a3412" stroke-width="3.5"/><rect x="44" y="82" width="32" height="22" rx="8" fill="#15803d"/><circle cx="53" cy="59" r="3" fill="#0f172a"/><circle cx="67" cy="59" r="3" fill="#0f172a"/>`),
  matin: wrap('#ffedd5', `<rect x="0" y="72" width="120" height="48" fill="#16a34a"/><path d="M24 72 A36 36 0 0 1 96 72 Z" fill="#facc15" stroke="#ea580c" stroke-width="4"/><path d="M60 18 V30 M24 38 L34 46 M96 38 L86 46" stroke="#f97316" stroke-width="6" stroke-linecap="round"/>`),
  manteau: wrap('#e0e7ff', `<path d="M36 22 H84 L102 68 L84 74 L78 52 V102 H42 V52 L36 74 L18 68 Z" fill="#2563eb" stroke="#1e3a8a" stroke-width="4" stroke-linejoin="round"/><line x1="60" y1="24" x2="60" y2="100" stroke="#1e3a8a" stroke-width="4"/>`),

  // ===== WORLD 5 (new 12) =====
  lait: wrap('#dbeafe', `<polygon points="36,36 84,36 84,102 36,102" fill="#ffffff" stroke="#0369a1" stroke-width="4" stroke-linejoin="round"/><polygon points="36,36 60,18 84,36" fill="#38bdf8" stroke="#0369a1" stroke-width="4" stroke-linejoin="round"/><rect x="44" y="54" width="32" height="20" rx="4" fill="#bae6fd"/>`),
  balai: wrap('#fef3c7', `<line x1="34" y1="16" x2="72" y2="72" stroke="#92400e" stroke-width="8" stroke-linecap="round"/><polygon points="56,74 88,60 100,100 50,106" fill="#facc15" stroke="#a16207" stroke-width="4" stroke-linejoin="round"/>`),
  neige: wrap('#e0f2fe', `<path d="M60 18 V102 M24 38 L96 82 M96 38 L24 82" stroke="#38bdf8" stroke-width="8" stroke-linecap="round"/><circle cx="60" cy="60" r="10" fill="#ffffff" stroke="#0284c7" stroke-width="4"/>`),
  reine: wrap('#fae8ff', `<polygon points="22,74 30,36 48,54 60,26 72,54 90,36 98,74" fill="#facc15" stroke="#a16207" stroke-width="4" stroke-linejoin="round"/><rect x="22" y="74" width="76" height="16" rx="4" fill="#eab308" stroke="#a16207" stroke-width="4"/><circle cx="60" cy="82" r="5" fill="#ec4899"/>`),
  feu: wrap('#ffedd5', `<path d="M60 16 C86 42, 94 68, 82 90 C70 104, 50 104, 38 90 C26 68, 34 42, 60 16 Z" fill="#f97316" stroke="#c2410c" stroke-width="4"/><path d="M60 44 C74 60, 76 76, 68 88 C62 94, 58 94, 52 88 C44 76, 46 60, 60 44 Z" fill="#fde047"/>`),
  jeu: wrap('#e0e7ff', `<rect x="24" y="24" width="72" height="72" rx="14" fill="#ffffff" stroke="#334155" stroke-width="5"/><circle cx="42" cy="42" r="6" fill="#e11d48"/><circle cx="78" cy="42" r="6" fill="#e11d48"/><circle cx="60" cy="60" r="6" fill="#e11d48"/><circle cx="42" cy="78" r="6" fill="#e11d48"/><circle cx="78" cy="78" r="6" fill="#e11d48"/>`),
  pere: wrap('#dbeafe', `<circle cx="60" cy="42" r="20" fill="#fdba74" stroke="#9a3412" stroke-width="4"/><path d="M40 34 Q60 12 80 34" fill="#475569"/><rect x="34" y="64" width="52" height="40" rx="14" fill="#2563eb"/><circle cx="52" cy="42" r="3" fill="#0f172a"/><circle cx="68" cy="42" r="3" fill="#0f172a"/><path d="M48 52 Q60 58 72 52" fill="none" stroke="#475569" stroke-width="4" stroke-linecap="round"/>`),
  mere: wrap('#fce7f3', `<circle cx="60" cy="42" r="20" fill="#fde68a" stroke="#9a3412" stroke-width="4"/><path d="M36 48 Q38 14 60 14 Q82 14 84 48" fill="#b45309"/><rect x="34" y="64" width="52" height="40" rx="14" fill="#ec4899"/><circle cx="52" cy="42" r="3" fill="#0f172a"/><circle cx="68" cy="42" r="3" fill="#0f172a"/>`),
  tete: wrap('#fef3c7', `<circle cx="60" cy="60" r="36" fill="#fde68a" stroke="#9a3412" stroke-width="4"/><circle cx="47" cy="54" r="5" fill="#0f172a"/><circle cx="73" cy="54" r="5" fill="#0f172a"/><path d="M44 74 Q60 88 76 74" fill="none" stroke="#9a3412" stroke-width="5" stroke-linecap="round"/>`),
  fete: wrap('#fae8ff', `<polygon points="36,92 60,20 84,92" fill="#ec4899" stroke="#9d174d" stroke-width="4" stroke-linejoin="round"/><circle cx="60" cy="18" r="8" fill="#facc15"/><circle cx="24" cy="40" r="6" fill="#38bdf8"/><circle cx="96" cy="48" r="6" fill="#22c55e"/><circle cx="28" cy="76" r="5" fill="#facc15"/>`),
  peigne: wrap('#e0e7ff', `<rect x="18" y="34" width="84" height="20" rx="8" fill="#7c3aed" stroke="#4c1d95" stroke-width="4"/><path d="M26 54 V92 M40 54 V92 M54 54 V92 M68 54 V92 M82 54 V92 M96 54 V92" stroke="#7c3aed" stroke-width="7" stroke-linecap="round"/>`),
  bague: wrap('#fef9c3', `<circle cx="60" cy="70" r="28" fill="none" stroke="#eab308" stroke-width="10"/><polygon points="44,38 60,18 76,38 60,48" fill="#38bdf8" stroke="#0369a1" stroke-width="4" stroke-linejoin="round"/>`),

  // ===== WORLD 6 (new 12) =====
  glacon: wrap('#e0f2fe', `<rect x="28" y="28" width="64" height="64" rx="14" fill="#bae6fd" stroke="#0284c7" stroke-width="4"/><polygon points="36,36 70,36 36,70" fill="#ffffff" opacity="0.65"/>`),
  lecon: wrap('#fef3c7', `<rect x="20" y="24" width="80" height="72" rx="8" fill="#166534" stroke="#78350f" stroke-width="6"/><line x1="34" y1="46" x2="86" y2="46" stroke="#f8fafc" stroke-width="5" stroke-linecap="round"/><line x1="34" y1="64" x2="74" y2="64" stroke="#fde047" stroke-width="5" stroke-linecap="round"/>`),
  cerise: wrap('#dcfce7', `<path d="M40 66 Q50 28 62 20 Q72 28 80 66" fill="none" stroke="#15803d" stroke-width="5" stroke-linecap="round"/><circle cx="38" cy="76" r="18" fill="#e11d48" stroke="#881337" stroke-width="4"/><circle cx="80" cy="78" r="18" fill="#e11d48" stroke="#881337" stroke-width="4"/>`),
  cible: wrap('#fee2e2', `<circle cx="60" cy="60" r="42" fill="#ef4444" stroke="#991b1b" stroke-width="4"/><circle cx="60" cy="60" r="28" fill="#ffffff"/><circle cx="60" cy="60" r="15" fill="#ef4444"/><circle cx="60" cy="60" r="5" fill="#facc15"/>`),
  nuage: wrap('#bae6fd', `<circle cx="40" cy="66" r="20" fill="#ffffff"/><circle cx="62" cy="52" r="24" fill="#ffffff"/><circle cx="84" cy="66" r="18" fill="#ffffff"/><rect x="38" y="64" width="48" height="22" rx="10" fill="#ffffff"/>`),
  cage: wrap('#fef3c7', `<rect x="26" y="28" width="68" height="72" rx="12" fill="none" stroke="#475569" stroke-width="6"/><line x1="44" y1="28" x2="44" y2="100" stroke="#475569" stroke-width="4"/><line x1="60" y1="28" x2="60" y2="100" stroke="#475569" stroke-width="4"/><line x1="76" y1="28" x2="76" y2="100" stroke="#475569" stroke-width="4"/><circle cx="60" cy="68" r="12" fill="#facc15"/>`),
  page: wrap('#dbeafe', `<rect x="26" y="16" width="68" height="88" rx="6" fill="#ffffff" stroke="#475569" stroke-width="4"/><line x1="38" y1="36" x2="82" y2="36" stroke="#94a3b8" stroke-width="4"/><line x1="38" y1="52" x2="82" y2="52" stroke="#94a3b8" stroke-width="4"/><line x1="38" y1="68" x2="70" y2="68" stroke="#94a3b8" stroke-width="4"/>`),
  plage: wrap('#bae6fd', `<rect x="0" y="66" width="120" height="54" fill="#fde047"/><rect x="0" y="54" width="120" height="18" fill="#0ea5e9"/><circle cx="88" cy="28" r="14" fill="#facc15"/><path d="M28 74 L46 36" stroke="#78350f" stroke-width="5"/><polygon points="20,42 52,24 68,52" fill="#f43f5e"/>`),
  panier: wrap('#fef3c7', `<path d="M22 52 H98 L88 96 H32 Z" fill="#d97706" stroke="#78350f" stroke-width="4" stroke-linejoin="round"/><path d="M36 52 A24 26 0 0 1 84 52" fill="none" stroke="#92400e" stroke-width="6"/><line x1="28" y1="68" x2="92" y2="68" stroke="#78350f" stroke-width="3"/><line x1="32" y1="82" x2="88" y2="82" stroke="#78350f" stroke-width="3"/>`),
  clocher: wrap('#e0e7ff', `<polygon points="60,12 36,54 84,54" fill="#7c3aed" stroke="#4c1d95" stroke-width="4"/><rect x="40" y="54" width="40" height="50" fill="#cbd5e1" stroke="#334155" stroke-width="4"/><path d="M52 104 V76 A8 8 0 0 1 68 76 V104 Z" fill="#1e293b"/>`),
  poirier: wrap('#dcfce7', `<rect x="52" y="66" width="16" height="38" fill="#78350f"/><circle cx="60" cy="48" r="30" fill="#16a34a" stroke="#14532d" stroke-width="4"/><circle cx="48" cy="46" r="6" fill="#bef264"/><circle cx="72" cy="54" r="6" fill="#bef264"/><circle cx="60" cy="34" r="6" fill="#bef264"/>`),
  manger: wrap('#ffedd5', `<circle cx="60" cy="60" r="36" fill="#ffffff" stroke="#475569" stroke-width="4"/><circle cx="60" cy="60" r="24" fill="#fde68a"/><rect x="14" y="34" width="7" height="52" rx="3" fill="#94a3b8"/><rect x="99" y="34" width="7" height="52" rx="3" fill="#94a3b8"/>`),
};

export function hasWordIcon(wordId: string): boolean {
  return wordId in ICONS;
}

export function getWordIconSvg(wordId: string): string {
  return ICONS[wordId] ?? wrap('#e2e8f0', '<circle cx="60" cy="60" r="28" fill="#94a3b8"/>');
}
