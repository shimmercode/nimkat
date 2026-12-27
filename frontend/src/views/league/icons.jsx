/* Nimkat Game League — bespoke SVG icon set (NGL-03/04).
   Every game has its own glyph; league chrome has its own. Stroke-based, currentColor. */
const S = (p) => ({
  xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24', fill: 'none',
  stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
  'aria-hidden': true, ...p,
});

/* ---------- league chrome ---------- */
export const IconTrophy = (p) => (<svg {...S(p)}><path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" /><path d="M8 6H5.5A1.5 1.5 0 0 0 4 7.5v.5a3 3 0 0 0 3 3h1M16 6h2.5A1.5 1.5 0 0 1 20 7.5v.5a3 3 0 0 1-3 3h-1" /><path d="M12 13v4M9 21h6M10 17h4l1 4H9l1-4Z" /></svg>);
export const IconTarget = (p) => (<svg {...S(p)}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.6" /><circle cx="12" cy="12" r="1.1" fill="currentColor" /></svg>);
export const IconMedal = (p) => (<svg {...S(p)}><circle cx="12" cy="14.5" r="5.5" /><path d="m8.4 10.2-2.6-6h4l2.2 4.6M15.6 10.2l2.6-6h-4l-2.2 4.6" /><path d="m12 12.4.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.42-.3-1.8L12 12.4Z" fill="currentColor" stroke="none" /></svg>);
export const IconFlag = (p) => (<svg {...S(p)}><path d="M6 21V4" /><path d="M6 5c3-1.6 6 1.6 9 0v8c-3 1.6-6-1.6-9 0" /></svg>);
export const IconClock = (p) => (<svg {...S(p)}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>);
export const IconSpark = (p) => (<svg {...S(p)}><path d="M12 3.5c.7 4.4 4.1 7.8 8.5 8.5-4.4.7-7.8 4.1-8.5 8.5-.7-4.4-4.1-7.8-8.5-8.5 4.4-.7 7.8-4.1 8.5-8.5Z" /></svg>);
export const IconBolt = (p) => (<svg {...S(p)}><path d="M13.2 3 5.8 13.4h5L10.8 21l7.4-10.4h-5L13.2 3Z" /></svg>);
export const IconGamepad = (p) => (<svg {...S(p)}><path d="M7 8h10a4.5 4.5 0 0 1 4.4 5.4l-.7 3.4A2.8 2.8 0 0 1 16.2 17l-1.4-1.6H9.2L7.8 17a2.8 2.8 0 0 1-4.5-.2l-.7-3.4A4.5 4.5 0 0 1 7 8Z" /><path d="M8 11v3M6.5 12.5h3M15.5 11.8h.01M17.5 13.4h.01" /></svg>);
export const IconHomeLobby = (p) => (<svg {...S(p)}><path d="m4 11 8-6.5 8 6.5" /><path d="M6.5 9.6V19h11V9.6" /><path d="M10 19v-4.5h4V19" /></svg>);
export const IconUserLg = (p) => (<svg {...S(p)}><circle cx="12" cy="8.2" r="3.7" /><path d="M5.5 20a6.5 6.5 0 0 1 13 0" /></svg>);
export const IconGiftLg = (p) => (<svg {...S(p)}><rect x="4" y="9.5" width="16" height="11" rx="2" /><path d="M3 9.5h18M12 9.5V20M12 9.5c-3.2 0-5-1.3-5-3.2S9 3.5 12 9.5Zm0 0c3.2 0 5-1.3 5-3.2S15 3.5 12 9.5Z" /></svg>);
export const IconWalletLg = (p) => (<svg {...S(p)}><rect x="3.5" y="6" width="17" height="13.5" rx="2.5" /><path d="M3.5 10h17M16.5 14.8h1.5" /></svg>);
export const IconArrowBack = (p) => (<svg {...S(p)}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);

/* ---------- the ten games (each visually distinct) ---------- */
export const IconMemory = (p) => (<svg {...S(p)}><rect x="3.5" y="5" width="7.4" height="10" rx="1.6" /><rect x="13.1" y="9" width="7.4" height="10" rx="1.6" /><path d="M7.2 12.2v-2.4M6 11h2.4" /><circle cx="16.8" cy="14" r="1.4" /></svg>);
export const IconReaction = (p) => (<svg {...S(p)}><path d="M13.2 3 5.8 13.4h5L10.8 21l7.4-10.4h-5L13.2 3Z" /></svg>);
export const IconPuzzle = (p) => (<svg {...S(p)}><path d="M10 4.5a2 2 0 1 1 4 0H17a1.5 1.5 0 0 1 1.5 1.5v3a2 2 0 1 1 0 4v3A1.5 1.5 0 0 1 17 17.5h-3a2 2 0 1 1-4 0H7A1.5 1.5 0 0 1 5.5 16V13a2 2 0 1 0 0-4V6A1.5 1.5 0 0 1 7 4.5h3Z" /></svg>);
export const IconWord = (p) => (<svg {...S(p)}><path d="M4.5 18.5 9 5.5l4.5 13M6.2 14.2h5.6" /><path d="M15.5 18.5v-6.2a2.8 2.8 0 0 1 5.6 0v6.2M15.5 14.6h5.6" /></svg>);
export const IconLogic = (p) => (<svg {...S(p)}><path d="M9.5 4.8A3.3 3.3 0 0 0 6.8 8c-1.7.5-2.8 2-2.8 3.8 0 1.5.8 2.9 2 3.6v1.3c0 .9.7 1.6 1.6 1.6h.9V20" /><path d="M14.5 4.8A3.3 3.3 0 0 1 17.2 8c1.7.5 2.8 2 2.8 3.8 0 1.5-.8 2.9-2 3.6v1.3c0 .9-.7 1.6-1.6 1.6h-.9V20" /><path d="M9.5 20h5M9.8 10.5c.8.9 1.6 1.3 2.2 1.3s1.4-.4 2.2-1.3" /></svg>);
export const IconMath = (p) => (<svg {...S(p)}><rect x="4" y="3.5" width="16" height="17" rx="2.5" /><path d="M7.5 8h9M8 12.4h2.4M13.6 12.4H16M8 16.2h2.4M13.6 16.2H16" /></svg>);
export const IconMaze = (p) => (<svg {...S(p)}><rect x="4" y="4" width="16" height="16" rx="2.5" /><path d="M4 10h5.5V4M9.5 10v5H15M15 15v5M15 10H20" /><circle cx="6.6" cy="17.4" r="1.2" fill="currentColor" stroke="none" /></svg>);
export const IconPattern = (p) => (<svg {...S(p)}><circle cx="7" cy="7" r="2.6" /><rect x="13.6" y="4.4" width="5.2" height="5.2" rx="1.2" /><path d="M4.4 13.6h5.2v5.2H4.4z" /><path d="M16.2 13.6 19 19h-5.6l2.8-5.4Z" /></svg>);
export const IconSwords = (p) => (<svg {...S(p)}><path d="m5 4 6.2 6.2M19 4l-6.2 6.2" /><path d="M4 4h3.2L14 10.8V14l-3 3-3-3v-3.2L4 5.2V4ZM20 4h-3.2L10 10.8V14l3 3 3-3v-3.2L20 5.2V4Z" /><path d="m9.5 17.5-2 3M14.5 17.5l2 3" /></svg>);
export const IconAdventure = (p) => (<svg {...S(p)}><path d="M12 21s-6.5-5-8.4-9.2C2.2 8.7 4 5 7.4 5c2 0 3.5 1.2 4.6 2.7C13.1 6.2 14.6 5 16.6 5 20 5 21.8 8.7 20.4 11.8 18.5 16 12 21 12 21Z" /><path d="M12 8.2v4l2.4 1.6" /></svg>);

export const IconCheck = (p) => (<svg {...S(p)}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>);
export const IconCoin = (p) => (<svg {...S(p)}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5v9M9.5 9.7c.6-1 1.5-1.4 2.5-1.4 1.4 0 2.5.8 2.5 2s-1.1 2-2.5 2-2.5.9-2.5 2 1.1 2 2.5 2c1 0 1.9-.4 2.5-1.4" /></svg>);

export const GAME_ICONS = {
  memory: IconMemory, reaction: IconReaction, puzzle: IconPuzzle, word: IconWord,
  logic: IconLogic, math: IconMath, maze: IconMaze, pattern: IconPattern,
  duel: IconSwords, adventure: IconAdventure,
};

/* Per-game gradient pairs (unique identity per title). */
export const GAME_GRADIENTS = {
  memory: ['#7c5cff', '#22d3ee'],
  reaction: ['#fb923c', '#f472b6'],
  puzzle: ['#22d3ee', '#a3e635'],
  word: ['#f472b6', '#fb923c'],
  logic: ['#a78bfa', '#22d3ee'],
  math: ['#a3e635', '#22d3ee'],
  maze: ['#34d399', '#7c5cff'],
  pattern: ['#fbbf24', '#f472b6'],
  duel: ['#fb7185', '#7c5cff'],
  adventure: ['#fb923c', '#a3e635'],
};

export const GAME_LABELS = {
  memory: 'حافظه', reaction: 'واکنش', puzzle: 'پازل', word: 'کلمات',
  logic: 'منطق', math: 'ریاضی', maze: 'مسیریاب', pattern: 'الگو',
  duel: 'دوئل', adventure: 'ماجراجویی',
};
