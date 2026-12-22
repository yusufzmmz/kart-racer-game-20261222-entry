// HEDGEHOG TILTWAY — content tables: racers, tracks, items, modes, trials.
// One mechanic rules everything: drifting TILTS the whole circuit. Bank the
// road into a corner for grip and speed, over-tilt and you slide, and a hard
// bank opens the Tilt Gates — shortcut ramps only a tilted kart can take.

export const RACERS = [
  { name: 'Pippa Hedgehog', animal: 'hedgehog', color: '#e2543e', trim: '#ffd166', top: 1.00, grip: 1.05, accel: 1.00, trait: 'Balanced bank' },
  { name: 'Moss Badger',    animal: 'badger',   color: '#3e7cb1', trim: '#f4f1de', top: 0.97, grip: 1.18, accel: 0.95, trait: 'Grip master' },
  { name: 'Juno Ferret',    animal: 'ferret',   color: '#9b5de5', trim: '#00f5d4', top: 1.06, grip: 0.92, accel: 1.05, trait: 'Straight-line dart' },
  { name: 'Bram Otter',     animal: 'otter',    color: '#00a896', trim: '#f0f3bd', top: 1.01, grip: 1.00, accel: 1.10, trait: 'Launch sprinter' },
  { name: 'Sorrel Fox',     animal: 'fox',      color: '#f4842c', trim: '#fff3e2', top: 1.04, grip: 0.96, accel: 1.02, trait: 'Drift charger' },
  { name: 'Wren Mole',      animal: 'mole',     color: '#6d597a', trim: '#ffb4a2', top: 0.95, grip: 1.12, accel: 1.08, trait: 'Corner burrower' },
  { name: 'Tansy Hare',     animal: 'hare',     color: '#ef476f', trim: '#ffd166', top: 1.08, grip: 0.88, accel: 0.98, trait: 'Wild top speed' },
  { name: 'Old Cobble Toad',animal: 'toad',     color: '#588157', trim: '#dad7cd', top: 0.94, grip: 1.22, accel: 0.92, trait: 'Unshakeable bank' },
];

// sections: [segments, curve, hill] — curve sign bends the road, hill lifts it.
export const TRACKS = [
  { name: 'Bramble Bank', place: 'Hedgerow Hills', scenery: 'pine',
    sky: ['#7ec8e3', '#dff6ff'], far: '#5b8e7d', ground: ['#69a85f', '#5d9a54'], road: ['#6b6f76', '#64686f'], rumble: ['#e2543e', '#f4f1de'],
    sections: [[25,0,0],[30,2,4],[25,-3,8],[30,0,-6],[35,4,10],[25,-2,-4],[30,0,0],[40,-5,12],[30,3,-10],[25,0,2],[35,5,6],[30,-4,-8],[25,0,0]] },
  { name: 'Lantern Fen', place: 'Glowwater Marsh', scenery: 'lantern',
    sky: ['#2b2d5c', '#7b6d9e'], far: '#3d405b', ground: ['#386641', '#2f5738'], road: ['#565b66', '#4f545e'], rumble: ['#ffd166', '#3d405b'],
    sections: [[25,0,0],[35,-4,2],[25,3,-2],[40,0,6],[30,5,-4],[25,-5,0],[35,2,8],[30,-2,-8],[25,0,0],[40,4,4],[30,-3,-2],[25,0,0]] },
  { name: 'Cider Orchard', place: 'Applefall Vale', scenery: 'orchard',
    sky: ['#ffb26b', '#ffe8c9'], far: '#bc6c25', ground: ['#90a955', '#7f984a'], road: ['#7a6a5f', '#716155'], rumble: ['#bc4749', '#f2e8cf'],
    sections: [[25,0,0],[30,3,10],[25,-2,-6],[35,5,4],[25,0,-10],[40,-4,8],[30,2,0],[25,-5,-4],[35,0,12],[30,4,-8],[25,-3,2],[25,0,0]] },
  { name: 'Frost Quarry', place: 'Slatepeak Cut', scenery: 'rock',
    sky: ['#a8dadc', '#f1faee'], far: '#7d8597', ground: ['#dfe7ea', '#cfdadd'], road: ['#5c6770', '#545e66'], rumble: ['#457b9d', '#f1faee'],
    sections: [[25,0,0],[40,5,14],[25,-3,-10],[30,0,4],[35,-6,10],[25,4,-12],[40,0,0],[30,6,8],[25,-4,-6],[35,2,2],[25,0,0]] },
  { name: 'Ember Dunes', place: 'Cinder Coast', scenery: 'dune',
    sky: ['#ff9e6d', '#ffe5d4'], far: '#c1666b', ground: ['#e9c46a', '#ddb45c'], road: ['#8a7967', '#7f6f5e'], rumble: ['#9d0208', '#faa307'],
    sections: [[25,0,0],[35,-3,6],[30,4,-4],[25,0,10],[40,6,-8],[25,-5,4],[35,2,-2],[30,-2,12],[25,0,-6],[40,5,0],[30,-4,2],[25,0,0]] },
  { name: 'Moonmoth Hollow', place: 'Nightcap Forest', scenery: 'mushroom',
    sky: ['#1d3557', '#457b9d'], far: '#2a4a6b', ground: ['#2d6a4f', '#255c43'], road: ['#4a4e69', '#434761'], rumble: ['#f2cc8f', '#22223b'],
    sections: [[25,0,0],[30,4,-2],[35,-5,6],[25,2,10],[40,0,-8],[30,-4,2],[25,6,-4],[35,-2,8],[30,0,0],[40,3,-10],[25,-3,4],[25,0,0]] },
  { name: 'Pebble Shore', place: 'Tidepool Coast', scenery: 'dune',
    sky: ['#48cae4', '#caf0f8'], far: '#0077b6', ground: ['#f4e1c1', '#ecd3ac'], road: ['#6c757d', '#626a72'], rumble: ['#e63946', '#f1faee'],
    sections: [[25,0,0],[30,-4,4],[35,3,-2],[25,0,8],[40,5,-6],[30,-2,0],[25,4,6],[35,-5,-4],[30,0,2],[25,3,-8],[30,0,0]] },
  { name: 'Bramblewick', place: 'Thornwick Downs', scenery: 'orchard',
    sky: ['#90e0a8', '#eaffea'], far: '#40916c', ground: ['#74c69d', '#63b389'], road: ['#5a5a66', '#52525e'], rumble: ['#ffd166', '#1b4332'],
    sections: [[25,0,0],[35,5,-4],[25,-3,8],[40,0,-6],[30,-5,4],[25,2,10],[35,4,-8],[30,-2,0],[25,0,6],[40,-4,-2],[25,0,0]] },
];

export const ITEMS = [
  { id: 'berry',   name: 'Berry Boost',    icon: '●', color: '#ef476f', blurb: 'Instant surge of speed' },
  { id: 'acorn',   name: 'Acorn Shield',   icon: '⬟', color: '#bc6c25', blurb: 'Blocks one hit, keeps your bank' },
  { id: 'pine',    name: 'Pinecone Mine',  icon: '▲', color: '#588157', blurb: 'Drop it: spins the next kart once' },
  { id: 'honey',   name: 'Honey Slick',    icon: '◆', color: '#faa307', blurb: 'Sticky patch: rivals crawl through it' },
  { id: 'kite',    name: 'Kite Sail',      icon: '✦', color: '#4cc9f0', blurb: 'Glide: no slowdown off-road, 4s' },
  { id: 'bell',    name: 'Bell Chime',     icon: '♪', color: '#ffd166', blurb: 'Rings the kart ahead into one spin' },
  { id: 'leaf',    name: 'Leaf Umbrella',  icon: '☂', color: '#80b918', blurb: 'Clears your tilt slide, +grip 5s' },
  { id: 'star',    name: 'Starfruit Surge',icon: '★', color: '#ffea00', blurb: 'Big boost + steering stays true' },
  { id: 'pebble',  name: 'Pebble Slingshot',icon: '◎', color: '#adb5bd', blurb: 'Fling a pebble: spins a kart ahead' },
  { id: 'clover',  name: 'Clover Charm',   icon: '♣', color: '#2ee66b', blurb: 'Luck: draw a strong item at once' },
];

export const MODES = [
  { id: 'gp',     name: 'Grand Prix',   laps: 3, items: true,  rivals: 7, blurb: '8 karts, 3 laps, items on' },
  { id: 'trial',  name: 'Time Trial',   laps: 2, items: false, rivals: 0, blurb: 'You, the clock, the bank' },
  { id: 'mayhem', name: 'Item Mayhem',  laps: 2, items: true,  rivals: 7, blurb: 'Double item rows, 2 laps' },
  { id: 'tilt',   name: 'Tilt Trials',  laps: 2, items: true,  rivals: 7, blurb: 'Race + one named goal below' },
  { id: 'reverse',name: 'Reverse Rally',laps: 3, items: true,  rivals: 7, blurb: 'Every track run backwards' },
];

export const TRIALS = [
  { id: 'bank30',   name: 'Bank the World',   goal: 'Hold a 30° bank for 2 seconds' },
  { id: 'gate2',    name: 'Gate Crasher',     goal: 'Take 2 Tilt Gate shortcuts' },
  { id: 'drift5',   name: 'Drift Smith',      goal: 'Release 5 charged drift boosts' },
  { id: 'item4',    name: 'Picnic Raider',    goal: 'Pick up 4 items' },
  { id: 'spin2',    name: 'Bell Ringer',      goal: 'Spin 2 rival karts' },
  { id: 'clean',    name: 'Clean Paws',       goal: 'Finish a lap with no spin' },
  { id: 'podium',   name: 'Podium Paws',      goal: 'Finish in the top 3' },
  { id: 'comeback', name: 'Last to First',    goal: 'Gain 4 places in one lap' },
  { id: 'speed',    name: 'Full Tilt',        goal: 'Reach 190 km/h banked' },
  { id: 'shield',   name: 'Acorn Armour',     goal: 'Block a hit with a shield' },
  { id: 'slick',    name: 'Honey Trap',       goal: 'Slow a rival with honey' },
  { id: 'winner',   name: 'Tiltway Champion', goal: 'Win the race outright' },
];

export const SCALE_LINE = '8 racers · 8 tracks · 10 items · 5 modes · 12 trials · 960 race setups';
