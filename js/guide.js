// The How to play screen. `pic` names are drawn live by portrait() in stage.js, in the player's own theme.
// `do` is the label: slash, fast (slash quickly), no (never slash) or watch.
export const LABELS = { slash: 'Slash', fast: 'Slash fast', no: 'Don’t slash', watch: 'Watch out' };
export const GUIDE = {
  basics: [
    { pic: 'along',  name: 'Follow the ring',     text: 'Swipe right along a planet’s ring. A close match is a perfect split, worth triple points.' },
    { pic: 'across', name: 'Not across it',       text: 'Cutting across the ring still splits the planet, but it scores least and ends your streak.' },
    { pic: 'light',  name: 'Keep your light on',  text: 'Your light is always running down. Clean splits refill it. Missed planets drain it. At zero, the run ends.' },
    { pic: 'streak', name: 'Build a streak',      text: 'Every 4 clean splits in a row raise your multiplier, up to ×5. A rough split or a miss sets it back to ×1.' },
  ],
  slash: [
    { pic: 'planet',  do: 'slash', name: 'Planets',        text: 'Your main target. Swipe along the ring before they fall.' },
    { pic: 'gold',    do: 'slash', name: 'Golden rings',   text: 'Any cut gives you a big refill of light. Never let one drop.' },
    { pic: 'twins',   do: 'slash', name: 'Twins',          text: 'Swipe along the bridge to split both at once for a bonus.' },
    { pic: 'frost',   do: 'slash', name: 'Frost worlds',   text: 'They throw out two little moons. Slash those too. Missing a moon costs nothing.' },
    { pic: 'shy',     do: 'slash', name: 'Shy planets',    text: 'The ring only shows near the top of the flight. Wait for it, then cut.' },
    { pic: 'rogue',   do: 'slash', name: 'Rogue planets',  text: 'Just a faint outline at first. They appear near the top of the flight.' },
    { pic: 'diamond', do: 'slash', name: 'Diamond planets', text: 'Rare, and worth the most points of any planet you meet in flight.' },
    { pic: 'probe',   do: 'slash', name: 'Planet with a probe', text: 'A clean split slings the little probe onward for extra points.' },
    { pic: 'giant',   do: 'fast',  name: 'Dying star',     text: 'You have about 6 seconds. Split it for extra light. Too slow and it explodes, costs you light and throws every planet around.' },
    { pic: 'miner',   do: 'fast',  name: 'Mining ship',    text: 'It grabs a planet and carries it away. Slash the ship to stop it.' },
    { pic: 'boss',    do: 'slash', name: 'Boss planet',    text: 'Cut only the glowing ring, three times in all. The wrong ring costs you light.' },
    { pic: 'comet',   do: 'slash', name: 'Slow time bubble', text: 'Pop it from any side. Time slows down for 5 seconds.' },
    { pic: 'magnet',  do: 'slash', name: 'Magnet bubble',  text: 'Every ring turns level for 6 seconds, so one sideways swipe can split many.' },
    { pic: 'shield',  do: 'slash', name: 'Shield bubble',  text: 'Protects you from the next sun you hit.' },
  ],
  avoid: [
    { pic: 'sun',     do: 'no', name: 'Suns',         text: 'Hitting one burns away about a quarter of your light and ends your streak. Let it fall. In Lightspeed, suns slow you down.' },
    { pic: 'binary',  do: 'no', name: 'Twin stars',   text: 'Two suns circling each other. They turn up late in a run and cover more space.' },
    { pic: 'rescue',  do: 'no', name: 'Rescue ship',  text: 'Let it cross. Slash the planets in its way instead. If nothing hits it, it leaves you a power-up.' },
    { pic: 'pulsar',  do: 'no', name: 'Pulsar beams', text: 'Swiping through a beam costs light and ends your streak. The beams turn, so cut in the gaps between them.' },
  ],
  events: [
    { pic: 'hole',     do: 'watch', name: 'Black hole', text: 'You can’t cut it. It bends every path, stretches planets and slows them down. You can still split the planets near it.' },
    { pic: 'wormhole', do: 'watch', name: 'Wormhole',   text: 'You can’t cut it. A planet that goes in one side comes out of the other, so watch both.' },
    { pic: 'eclipse',  do: 'watch', name: 'Eclipse',    text: 'Everything goes dark for a few seconds. Follow the rings, which stay bright.' },
    { pic: 'boom',     do: 'watch', name: 'Supernova',  text: 'This is what happens if you miss a dying star. Planets fly outward, so be ready to chase them.' },
  ],
};
export const MODES = [
  ['Play', 'Last as long as you can. A boss waits at the end of each zone.'],
  ['Lightspeed', 'Sixty seconds. Slash everything except suns, from any side. More speed means more points.'],
  ['Daily run', 'Like Play, but everyone gets the same planets that day.'],
  ['Daydream', 'No suns and no losing. Finish whenever you like.'],
];
