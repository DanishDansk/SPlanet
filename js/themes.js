// Everything about how a theme looks. `skies` has one entry per zone in rules.js.
//   mat:   gloss | std | toon | paper      light: studio | space | flat | real | sea | warm
//   sky:   discs | space | dots | milky | hills | water | gingham | batik
const BASE = { trunk: '#8a4b2f', gem: ['#7de3ff', '#ff8ad1', '#ffffff'], gold: '#ffc21a', dark: 0, bright: '#ffe27a', shy: ['#ffb9d2', '#ffe1ec'], trail: [[14, '#ffffff']], wave: ['triangle', 'sine'], kinds: {} };
const theme = o => ({ ...BASE, ...o });
export const THEMES = {
  'toy-box': theme({
    name: 'Toy box', about: 'Shiny plastic and clay', cost: 0, mat: 'gloss', light: 'studio', sky: 'discs', shadow: true, faces: true,
    skies: ['#ffd04f', '#ff9270', '#2fbfb0', '#4a3aa0', '#ff9cc4'],
    sea: '#2f9cf4', sand: '#ffe39a', grass: '#4fc765', rock: '#a97bd6', snow: '#ffffff', ice: '#c9b6ff', leaf: '#23a05a', wall: '#fff4e0', roof: '#ff5d5d', cloud: '#ffffff',
    ring: '#ff5fa2', sun: '#ff4b2e', spike: '#ff7a2e', gas: ['#ff9d6e', '#ffd9a8', '#c77be8', '#ff6f91'], candy: ['#ff5f9e', '#fff6fb'], moon: ['#a7a3c9', '#cfccea', '#ece9ff'],
  }),
  'real-planets': theme({
    name: 'Real planets', about: 'Like the ones in our own sky', cost: 0, mat: 'std', light: 'real', sky: 'milky', baked: true, disc: true, lit: true, grain: 'rock', plain: true,
    skies: ['#0a1020', '#170f16', '#08181c', '#0b0b1f', '#190d1c'],
    sea: '#1d4f8f', sand: '#cbb58a', grass: '#4d7a45', rock: '#8b7a66', snow: '#f4f6fa', ice: '#cfdfe8', leaf: '#4d7a45', wall: '#c9b796', roof: '#8a7a66', cloud: '#ffffff', shy: ['#e3c489', '#f3e2b8'],
    ring: '#ddcdab', gold: '#ffc84a', sun: '#ffb040', spike: '#ff7a1a', gas: ['#c99a6b', '#efe0c4', '#a8683f', '#d9b48a'], candy: ['#b5532c', '#d98a5a'], moon: ['#6d6b69', '#9a9793', '#c9c6c0'], gem: ['#d8c9a8', '#8f8171', '#f1ebdd'],
    rims: { ocean: '#cfeaf5', diamond: '#4b566b', rogue: '#2c2233', meadow: '#2f6fae', isles: '#3f7fe0', frost: '#d9dfe3', gas: '#d9b48a', candy: '#b5532c', shy: '#e6cb92', moon: '#a5a29d' },
    names: { meadow: 'Earth-like planets', isles: 'blue giants', frost: 'icy moons', gas: 'banded giants', candy: 'red planets', shy: 'cloudy planets', moon: 'grey moons' },
    trail: [[18, 'rgba(255,214,150,.22)'], [5, '#fff6e2']], wave: ['sine', 'sine'],
  }),
  'deep-space': theme({
    name: 'Deep space', about: 'Glowing cores and city lights', cost: 0, mat: 'std', light: 'space', sky: 'space', disc: true, lit: true, air: true, lamps: true, faces: true,
    skies: ['#1b1058', '#4a1240', '#083f56', '#12122e', '#4b1f6a'],
    sea: '#2168cc', sand: '#d8b877', grass: '#38a57a', rock: '#7d6aa6', snow: '#e8efff', ice: '#9dbcff', trunk: '#5a4350', leaf: '#279070', wall: '#ffd27a', roof: '#5b4d92', cloud: '#dfe6ff', shy: ['#e58fc0', '#ffd0e6'],
    ring: '#c7a8ff', gold: '#ffd23a', sun: '#fff0b0', spike: '#ff8a2a', gem: ['#66f0ff', '#ff6ad5', '#ffffff'], gas: ['#d06a4a', '#f0c18a', '#8a55c9', '#c04a78'], candy: ['#e0488c', '#ffe3f1'], moon: ['#6e6c95', '#9a98c2', '#c9c8ec'],
    trail: [[22, 'rgba(110,190,255,.28)'], [6, '#eaf7ff']], dark: .3, wave: ['sine', 'sine'],
  }),
  'comic-ink': theme({
    name: 'Comic ink', about: 'Thick outlines and printed dots', cost: 0, mat: 'toon', light: 'flat', sky: 'dots', ink: true, lit: true, faces: true,
    skies: ['#ff4668', '#ff8a1f', '#12b5a6', '#6a3cf0', '#ffc91f'],
    sea: '#19b5f1', sand: '#ffe45c', grass: '#6fdc3c', rock: '#8b5cf6', snow: '#ffffff', ice: '#b9f3ff', trunk: '#7a3b1e', leaf: '#14a34a', wall: '#ffffff', roof: '#ff9f1c', cloud: '#ffffff',
    ring: '#fff06a', gold: '#ffb300', sun: '#ff2e2e', spike: '#ff2e2e', gem: ['#19e3f1', '#ff4fd0', '#ffffff'], gas: ['#ff9f1c', '#ffe9a8', '#b45cff', '#ff5a8a'], candy: ['#ff3d8b', '#ffffff'], moon: ['#9a96c8', '#d5d2f5', '#ffffff'],
    trail: [[18, '#15102e'], [9, '#ffffff']], wave: ['square', 'triangle'],
  }),
  'paper-craft': theme({
    name: 'Paper craft', about: 'Folded paper with cardboard inside', cost: 250, mat: 'paper', light: 'studio', sky: 'hills', shadow: true, faces: true, folded: true, grain: 'card',
    skies: ['#f2a98f', '#86c3bd', '#efcb6c', '#46557f', '#cf97c0'],
    sea: '#3f8fbd', sand: '#f6e4bd', grass: '#7fb65c', rock: '#b48d6c', snow: '#fffaf0', ice: '#d3e3f5', trunk: '#9a6a45', leaf: '#4a8f5c', wall: '#fff4e0', roof: '#d9583f', cloud: '#ffffff', shy: ['#f0a9b8', '#fbd9df'],
    ring: '#d9412c', gold: '#f2b01e', sun: '#c8281f', spike: '#e8502e', gem: ['#fff4e0', '#f2b632', '#d9644a'], gas: ['#e59a5c', '#f7dfb4', '#9d7fc0', '#d9644a'], candy: ['#d94f7a', '#fff4ea'], moon: ['#a5a0a8', '#c9c4cc', '#ebe6ea'],
    insides: { '*': ['#b98a5a', '#dcb588', '#b98a5a', '#f8dc8c'] }, trail: [[15, '#fffaf0'], [2, '#d9644a']],
  }),
  'deep-sea': theme({
    name: 'Deep sea', about: 'Coral worlds and drifting bubbles', cost: 400, mat: 'gloss', light: 'sea', sky: 'water', rim: '#6fe8ff', bubbles: true, faces: true,
    skies: ['#12a0b0', '#0d79a8', '#0a6480', '#0b2f6e', '#5f46a8'],
    sea: '#1668b8', sand: '#ffe3b4', grass: '#2fd0a4', rock: '#ff7fa8', snow: '#fff0f6', ice: '#9ff0ff', trunk: '#ff6f7d', leaf: '#ff6f7d', wall: '#ffe9d2', roof: '#ff9f5a', cloud: '#d9faff', shy: ['#c9a0ff', '#efe0ff'],
    ring: '#d6fff4', gold: '#ffd23a', sun: '#6a1458', spike: '#ff2f86', gem: ['#fff', '#ffd6ec', '#bff6ff'], gas: ['#3f6fe0', '#8fd8ff', '#7a4fd0', '#ff9fc4'], candy: ['#ff7a4a', '#fff2e2'], moon: ['#7fb0b8', '#b5dce0', '#eafcff'],
    insides: { '*': ['#ffd9a8', '#ff9f8a', '#e0608a', '#fff6d0'], frost: ['#a8e8ff', '#5fb8f0', '#3f7fe0', '#eafcff'] },
    names: { meadow: 'reef worlds', isles: 'lagoon worlds', frost: 'cold-current worlds', candy: 'clownfish worlds' }, trail: [[18, 'rgba(180,250,255,.35)'], [6, '#ffffff']], wave: ['sine', 'sine'],
  }),
  'sweet-shop': theme({
    name: 'Sweet shop', about: 'Cake planets with jam and cream', cost: 600, mat: 'gloss', light: 'studio', sky: 'gingham', shadow: true, faces: true, sweets: true, grain: 'sponge',
    skies: ['#ffc4d8', '#ffdf9e', '#aee6d0', '#7c56a8', '#ffb596'],
    sea: '#74412c', sand: '#fff1d6', grass: '#ff8fbc', rock: '#8fe0c0', snow: '#ffffff', ice: '#b6f0da', trunk: '#fffaf0', leaf: '#ff4f6f', wall: '#eab57c', roof: '#ff5f95', cloud: '#fffaf2', shy: ['#ffd2a8', '#fff0de'],
    ring: '#c81e4a', gold: '#ffb81a', sun: '#e8220f', spike: '#ffb21f', gem: ['#ffd23a', '#7de3ff', '#ffffff'], gas: ['#ff9fc4', '#fff1e0', '#b98cf0', '#8fe0c0'], candy: ['#e0284f', '#ffffff'], moon: ['#c98f5a', '#e8b985', '#fff0da'],
    kinds: { isles: ['#5f62d8', '#fff1d6', '#ffe06a', '#ff9fc4', '#ffffff'], frost: ['#fffaf2', '#ffffff', '#a8ecd2', '#74412c', '#ff4f6f'] },
    insides: { meadow: ['#f0c48a', '#fff6ea', '#d8264f', '#ffd9e6'], isles: ['#f6dc9a', '#fff6ea', '#6f62d8', '#fff3b0'], frost: ['#6b3b28', '#c9f5e4', '#6b3b28', '#ffffff'], gas: ['#f7b8d2', '#fff6ea', '#b98cf0', '#fff3b0'], shy: ['#e8a86a', '#fff6ea', '#c96a3a', '#ffe6b8'], candy: ['#fff1e0', '#ff86b4', '#6b3b28', '#ff3f6f'], moon: ['#d99a5a', '#f6dcb4', '#d99a5a', '#7a4630'] },
    names: { meadow: 'strawberry cakes', isles: 'lemon cakes', frost: 'mint cakes', gas: 'swirl cakes', candy: 'striped candies', shy: 'shy buns', moon: 'little biscuits' }, trail: [[15, '#fffaf2'], [5, '#ff5f95']],
  }),
  'batik-night': theme({
    name: 'Batik night', about: 'Indigo, brown and gold patterns', cost: 800, mat: 'std', light: 'warm', sky: 'batik', faces: true, motifs: true, grain: 'wax',
    skies: ['#1d2a5c', '#43281a', '#123c44', '#16112f', '#561f36'],
    sea: '#22346f', sand: '#f1dfb8', grass: '#8a5228', rock: '#c98a3f', snow: '#fff3d6', ice: '#dbe3ee', trunk: '#8a5228', leaf: '#c98a3f', wall: '#f1dfb8', roof: '#8a3b22', cloud: '#f7e8c6', shy: ['#e0a35a', '#f7e0b4'],
    ring: '#f7e8c6', gold: '#ffbe1a', sun: '#a8180e', spike: '#ff8a1f', gem: ['#ffcf5a', '#f1dfb8', '#d8643a'], gas: ['#8a5228', '#f1dfb8', '#d99a3f', '#4a2614'], candy: ['#3a1d10', '#f1dfb8'], moon: ['#6f6a7f', '#a9a4b5', '#e6e0ea'],
    kinds: { meadow: ['#2b46a0', '#4a72cc', '#8fb2ea', '#dbe8f8', '#fff3d6'], isles: ['#7a4420', '#f1dfb8', '#c98a3f', '#3a1d10', '#fff3d6'], frost: ['#2f4596', '#f1dfb8', '#ffcf5a', '#7f9ce0', '#fff3d6'], gas: ['#6e1f2a', '#b5402f', '#e88a4a', '#f7cf8a', '#fff3d6'], candy: ['#6a3a1e', '#f1dfb8', '#c98a3f', '#7a4420', '#fff3d6'], moon: ['#1f5a58', '#e6dcc0', '#ffcf5a', '#8ac0b0', '#fff3d6'] },
    insides: { '*': ['#5a3016', '#b5702f', '#f1dfb8', '#ffcf5a'], meadow: ['#3a5bb0', '#cfe0f5', '#c98a3f', '#ffcf5a'], frost: ['#5a78c0', '#f1dfb8', '#8a5228', '#ffe08a'] },
    names: { meadow: 'cloud-pattern worlds', isles: 'wave-pattern worlds', frost: 'star-pattern worlds', gas: 'red-cloud worlds', candy: 'petal-pattern worlds' }, trail: [[14, '#ffcf5a'], [5, '#fff3d6']], wave: ['sine', 'triangle'], scale: 'pelog',
  }),
};
// What each world looks like inside, from under the crust to the core.
export const INSIDES = {
  meadow: ['#8d4a34', '#e8553c', '#ff9a3c', '#ffe27a'],
  isles:  ['#d19a5b', '#e0643c', '#ffb03a', '#fff0a0'],
  frost:  ['#5b6fe0', '#7a55e0', '#b48cff', '#d9fbff'],
  gas:    ['#ffb27a', '#e86fa6', '#9a5fe0', '#fff2a8'],
  candy:  ['#fff1e0', '#ff86b4', '#8a4b3a', '#ff4f7f'],
  shy:    ['#ff9fbf', '#ffc9a0', '#ff7f9f', '#fff3c0'],
  moon:   ['#8a86b0', '#b7b3da', '#8a86b0', '#fff7c8'],
};
// Worlds that look much the same in every theme, because the science is the point.
export const SPECIAL = {
  ocean:   { colors: ['#e4f6ff', '#ffffff', '#58b4ea'], inside: ['#2f8fe8', '#1b55b8', '#8a6a58', '#ffb36b'] },
  diamond: { colors: ['#39465e', '#5f7698', '#bff4ff'], inside: ['#2c3448', '#6f86a8', '#c8f6ff', '#ffffff'] },
  rogue:   { colors: ['#31264d', '#51407a', '#1d1633'], inside: ['#3f3260', '#7a4a9c', '#ff7ac0', '#ffd9f2'] },
  // Hydrogen, helium, carbon, neon, oxygen and silicon around an iron core: how a giant star looks just before the end.
  giant:   { colors: ['#ff4a1f', '#ffae3f', '#b81f0a'], inside: ['#ffc04a', '#ffe88a', '#a8ecb8', '#6fc4ff', '#8f86ff', '#7a7488'], steps: [1, .85, .7, .56, .43, .31, .21] },
};
THEMES['real-planets'].insides = {
  meadow: ['#6b4a35', '#a8431f', '#e8741f', '#ffe08a'], isles: ['#2f5fb8', '#4a86c8', '#7d8a96', '#e8e0d0'], frost: ['#a9c4d6', '#5f86a8', '#6e655d', '#c9a887'],
  gas: ['#d9b48a', '#a8764a', '#7a6a72', '#f0d8b0'], candy: ['#8f4426', '#a85a34', '#7d4a38', '#e09a5a'], shy: ['#8a6a48', '#b8602c', '#e08a34', '#ffdf96'], moon: ['#85827e', '#6d6a67', '#7a6a5e', '#c9835a'],
};
export const NAMES = { meadow: 'meadow worlds', isles: 'island worlds', frost: 'frost worlds', gas: 'gas giants', candy: 'candy worlds', shy: 'shy planets', moon: 'little moons', ocean: 'ocean moons', diamond: 'diamond planets', rogue: 'rogue planets', giant: 'dying stars', gold: 'golden rings', boss: 'boss planets', any: 'any planet' };
export const nameOf = (kind, id) => THEMES[id].names?.[kind] || NAMES[kind];
// The album. `from` is where it hides. `perfect` finds need a perfect cut, `theme` finds need that theme.
export const FINDS = [
  { id: 'dragon',    name: 'Sleepy dragon',      from: 'meadow', note: 'Snores warm air.' },
  { id: 'mushroom',  name: 'Mushroom house',     from: 'meadow', note: 'Someone left a light on.' },
  { id: 'gnome',     name: 'Garden gnome',       from: 'meadow', note: 'Waters the forests.' },
  { id: 'snail',     name: 'Hurried snail',      from: 'meadow', note: 'Late since Tuesday.' },
  { id: 'chest',     name: 'Treasure chest',     from: 'isles',  note: 'Mostly shiny buttons.' },
  { id: 'submarine', name: 'Little submarine',   from: 'isles',  note: 'Took a wrong turn.' },
  { id: 'bottle',    name: 'Message in a bottle', from: 'isles', note: 'It says hello.' },
  { id: 'crab',      name: 'Waving crab',        from: 'isles',  note: 'Very pleased to meet you.' },
  { id: 'bones',     name: 'Dinosaur bones',     from: 'frost',  note: 'Every piece is here.' },
  { id: 'owl',       name: 'Snow owl',           from: 'frost',  note: 'Does not blink.' },
  { id: 'igloo',     name: 'Tiny igloo',         from: 'frost',  note: 'Bigger on the inside.' },
  { id: 'mammoth',   name: 'Baby mammoth',       from: 'frost',  note: 'Needs a haircut.' },
  { id: 'balloon',   name: 'Hot-air balloon',    from: 'gas',    note: 'Plenty of air in there.' },
  { id: 'whale',     name: 'Cloud whale',        from: 'gas',    note: 'Hums when it rains.' },
  { id: 'umbrella',  name: 'Lost umbrella',      from: 'gas',    note: 'Blew in from somewhere.' },
  { id: 'cupcake',   name: 'Giant cupcake',      from: 'candy',  note: 'Still warm.' },
  { id: 'robot',     name: 'Wind-up robot',      from: 'candy',  note: 'Made the frosting.' },
  { id: 'icecream',  name: 'Triple ice cream',   from: 'candy',  note: 'Never melts.' },
  { id: 'letter',    name: 'Love letter',        from: 'shy',    note: 'Never had the nerve to send it.' },
  { id: 'teddy',     name: 'Old teddy',          from: 'shy',    note: 'Missing one button.' },
  { id: 'rabbit',    name: 'Moon rabbit',        from: 'moon',   note: 'Was napping.' },
  { id: 'telescope', name: 'Brass telescope',    from: 'moon',   note: 'It was looking at you.' },
  { id: 'crown',     name: 'Golden crown',       from: 'gold',   note: 'Fits a very small king.' },
  { id: 'clock',     name: 'Ancient clock',      from: 'boss',   note: 'Right twice a day.' },
  { id: 'star',      name: 'Fallen star',        from: 'any', perfect: true, note: 'Make a wish.' },
  { id: 'probe',     name: 'Space probe',        from: 'any', theme: 'real-planets', note: 'Still sending postcards.' },
  { id: 'crane',     name: 'Paper crane',        from: 'any', theme: 'paper-craft', note: 'Number one thousand.' },
  { id: 'shell',     name: 'Pearl shell',        from: 'any', theme: 'deep-sea', note: 'Listen closely.' },
  { id: 'ginger',    name: 'Gingerbread friend', from: 'any', theme: 'sweet-shop', note: 'Please do not nibble.' },
  { id: 'angklung',  name: 'Bamboo angklung',    from: 'any', theme: 'batik-night', note: 'Shake gently.' },
];
export const whereIs = (f, id) => (f.theme ? `Play the ${THEMES[f.theme].name} theme` : f.perfect ? 'Only on perfect splits' : `Look in ${nameOf(f.from, id)}`);

// Things to buy with stardust. `draw` names are handled in stage.js, ring shapes in worlds.js.
export const TRAILS = [
  { id: 'classic', name: 'Classic', cost: 0 }, { id: 'rainbow', name: 'Rainbow', cost: 80 }, { id: 'bubbles', name: 'Bubbles', cost: 120 }, { id: 'petals', name: 'Petals', cost: 160 },
  { id: 'fire', name: 'Fire', cost: 200 }, { id: 'stars', name: 'Starlight', cost: 260 },
];
export const RINGS = [
  { id: 'classic', name: 'Classic', cost: 0 }, { id: 'double', name: 'Double', cost: 80 }, { id: 'dashes', name: 'Dashes', cost: 120 }, { id: 'beads', name: 'Beads', cost: 180 },
  { id: 'rope', name: 'Rope', cost: 240 }, { id: 'crystals', name: 'Crystals', cost: 320 },
];
