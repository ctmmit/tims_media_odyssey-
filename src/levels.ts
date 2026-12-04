import { EntDef, Level, T, TILE } from './sim';

// Levels are authored as chunks of ASCII, bottom-aligned and joined left to right.
//  # solid   = one-way ledge   ^ v spikes   A B channel blocks   c crumbling tile
//  G key gate (extends to the ceiling; the Nth gate needs N keys)
//  P spawn   C checkpoint   o spark   K key artifact   E exit
//  S spring  R dash refill  D d drones (horizontal / vertical)  X seeker  N core node
//  H h V u moving platforms (h/u run opposite phase)   ! ; laser emitters (two phases)
//  1-9 MUSE message triggers   W w start / end of the Merge chase

type Chunk = string[];

function build(id: number, height: number, chunks: Chunk[]): Level {
  const cols: string[][] = [];
  chunks.forEach((ch, ci) => {
    const w = Math.max(...ch.map(r => r.length));
    if (ch.length > height) throw new Error(`zone ${id} chunk ${ci} taller than level`);
    for (let x = 0; x < w; x++) {
      const col: string[] = [];
      for (let y = 0; y < height; y++) {
        const r = y - (height - ch.length);
        col.push(r < 0 ? ' ' : (ch[r][x] ?? ' '));
      }
      cols.push(col);
    }
  });
  const w = cols.length, h = height;
  const tiles = new Uint8Array(w * h), gateReq = new Uint8Array(w * h);
  const ents: EntDef[] = [];
  let spawn = { x: 40, y: 40 };
  let chaseStart = -1, chaseEnd = -1;
  const gateCols: number[] = [];
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    const c = cols[x][y], i = y * w + x;
    const cx = x * TILE + 8, cy = y * TILE + 8, by = y * TILE + TILE;
    switch (c) {
      case ' ': break;
      case '#': tiles[i] = T.Solid; break;
      case '=': tiles[i] = T.OneWay; break;
      case '^': tiles[i] = T.SpikeU; break;
      case 'v': tiles[i] = T.SpikeD; break;
      case 'A': tiles[i] = T.ChanA; break;
      case 'B': tiles[i] = T.ChanB; break;
      case 'c': tiles[i] = T.Crumble; break;
      case 'G': if (!gateCols.includes(x)) gateCols.push(x); tiles[i] = T.Gate; break;
      case 'P': spawn = { x: x * TILE + 3, y: by - 14 }; break;
      case 'C': ents.push({ kind: 'check', x: cx, y: by }); break;
      case 'o': ents.push({ kind: 'spark', x: cx, y: cy }); break;
      case 'K': ents.push({ kind: 'key', x: cx, y: cy }); break;
      case 'E': ents.push({ kind: 'exit', x: cx, y: by }); break;
      case 'S': ents.push({ kind: 'spring', x: cx, y: by }); break;
      case 'R': ents.push({ kind: 'refill', x: cx, y: cy }); break;
      case 'D': ents.push({ kind: 'droneH', x: cx, y: cy, a: (x % 4) / 2 }); break;
      case 'd': ents.push({ kind: 'droneV', x: cx, y: cy, a: (x % 4) / 2 }); break;
      case 'X': ents.push({ kind: 'seeker', x: cx, y: cy }); break;
      case 'N': ents.push({ kind: 'node', x: cx, y: cy }); break;
      case 'H': ents.push({ kind: 'moverH', x: x * TILE, y: y * TILE, a: 0 }); break;
      case 'h': ents.push({ kind: 'moverH', x: x * TILE, y: y * TILE, a: 1 }); break;
      case 'V': ents.push({ kind: 'moverV', x: x * TILE, y: y * TILE, a: 0 }); break;
      case 'u': ents.push({ kind: 'moverV', x: x * TILE, y: y * TILE, a: 1 }); break;
      case '!': case ';': {
        let len = 10, yy = y + 1;
        while (yy < h && cols[x][yy] !== '#') { len += TILE; yy++; }
        ents.push({ kind: 'laser', x: cx, y: y * TILE + 6, a: c === '!' ? 0 : 60, b: len });
        break;
      }
      case 'W': chaseStart = cx; break;
      case 'w': chaseEnd = cx; break;
      default:
        if (c >= '1' && c <= '9') ents.push({ kind: 'trigger', x: cx, y: cy, a: +c });
        else throw new Error(`zone ${id}: unknown tile '${c}' at ${x},${y}`);
    }
  }
  // gates: extend to the ceiling and number them left to right
  gateCols.sort((a, b) => a - b);
  gateCols.forEach((x, n) => {
    let top = 0;
    for (let y = 0; y < h; y++) if (tiles[y * w + x] === T.Gate) { top = y; break; }
    for (let y = 0; y <= top; y++) if (tiles[y * w + x] === T.Empty) tiles[y * w + x] = T.Gate;
    for (let y = 0; y < h; y++) if (tiles[y * w + x] === T.Gate) gateReq[y * w + x] = n + 1;
  });
  ents.sort((a, b) => a.x - b.x);
  return {
    id, w, h, tiles, gateReq, spawn, ents,
    keyCount: ents.filter(e => e.kind === 'key').length,
    chaseStart, chaseEnd,
  };
}

const F = (s: string, n: number): string[] => Array(n).fill(s);

// ============================ ZONE 1: THE THEATRICAL ERA ====================
const Z1: Chunk[] = [
  [ // opening walk
    '                         o    ',
    '                    o         ',
    '                              ',
    '         1     o        ######',
    '   P       o       ###########',
    ...F('##############################', 3),
  ],
  [ // first gaps
    '      o       o       o       ',
    '                              ',
    ...F('#####   #####   #####   ######', 5),
  ],
  [ // film-strip shelves over the first spikes
    '                   o          ',
    '                  ====        ',
    '                              ',
    '                         #####',
    '            o        === #####',
    '          ====           #####',
    '      o          ===     #####',
    '    ====    2            #####',
    '                         #####',
    '#######^^^^^^^^^^^^^^^^^^#####',
    ...F('##############################', 4),
  ],
  [ // the chimney: wall jumps up to the first reel
    '          ##            ',
    '          ##    K       ',
    '          ##            ',
    '          ##  ##########',
    '          ##  ##########',
    '          ##  ##########',
    '          ##  ##########',
    '         3    ##########',
    '     o        ##########',
    ...F('########################', 11),
  ],
  [ // gate, checkpoint, and the first dash
    '          o o               ',
    '  G  C     4                ',
    ...F('########      ##############', 4),
    '########^^^^^^##############',
    ...F('############################', 12),
  ],
  [ // burning nitrate: crumbling platforms and a drone
    '        o      o       o        ',
    '                                ',
    '              D                 ',
    '####  ccc  ccc  ccc  ccc  cc####',
    '####                        ####',
    '####                        ####',
    '####^^^^^^^^^^^^^^^^^^^^^^^^####',
    ...F('################################', 13),
  ],
  [ // the fly loft: ride the counterweight up to the second reel
    '                 K            ',
    '                              ',
    '              ########        ',
    '                    ##        ',
    '                    ##        ',
    '                    ##        ',
    '         V     o    ##        ',
    '                    ##   G  C ',
    '#####               ##########',
    '#####               ##########',
    '#####               ##########',
    '#####^^^^^^^^^^^^^^^##########',
    ...F('##############################', 13),
  ],
  [ // trampoline, a patrolling drone and a projector beam
    '        o                         ',
    '                    #####!####    ',
    '            ####                  ',
    '            ####                  ',
    '            ####                  ',
    '            ####         5        ',
    '       S    ####    d             ',
    '##########  ##################  ##',
    '##########  ##################  ##',
    '##########  ##################  ##',
    '##########^^##################^^##',
    ...F('##################################', 13),
  ],
  [ // the long dark: chain dashes to the last reel
    '         o   o                    ',
    '                                  ',
    '          R      K                ',
    '                                  ',
    '  C                         G  E  ',
    ...F('######         ###################', 3),
    '######^^^^^^^^^###################',
    ...F('##################################', 13),
  ],
];


// ============================ ZONE 2: THE TELEVISION ERA ====================
const Z2: Chunk[] = [
  [ // the living room: a couch with good springs
    '             o                ',
    '                              ',
    '            ===               ',
    '                              ',
    '                              ',
    '   P     1  S        o  o     ',
    ...F('##############################', 11),
  ],
  [ // first channel blocks
    '        o        o        o         ',
    '                                    ',
    '      2                             ',
    '#####  AAA  ##  BBB  ##  AABB  #####',
    ...F('#####                          #####', 3),
    '#####^^^^^^^^^^^^^^^^^^^^^^^^^^#####',
    ...F('####################################', 7),
  ],
  [ // the antenna tower: alternate channels up to the first photo
    '                    K           ',
    '                                ',
    '        o       ################',
    '       BBB  o   ################',
    '                ################',
    '   AAA          ################',
    '                ################',
    '       BBB      ################',
    '                ################',
    '   3            ################',
    ...F('################################', 11),
  ],
  [ // TV trays gliding over the pit
    '              o        o        ',
    '                                ',
    '  G  C   4                      ',
    '########   H     ##   h     ####',
    ...F('########         ##         ####', 3),
    '########^^^^^^^^^##^^^^^^^^^####',
    ...F('################################', 14),
  ],
  [ // laugh-track corridor: spring up to the second photo
    '            K                     ',
    '                                  ',
    '          BBBBB     ####;####     ',
    '                                  ',
    '                 o                ',
    '      S      D            5       ',
    ...F('##################################', 19),
  ],
  [ // falling through the schedule
    '  G  C                        ',
    '#########                     ',
    '#########     o               ',
    '#########   =====             ',
    '#########                     ',
    '#########            o        ',
    '#########          =====      ',
    '#########                     ',
    '#########      o              ',
    '#########    =====     6      ',
    '#########                     ',
    '#########           ##########',
    '#########^^^^^^^^^^^##########',
    ...F('##############################', 7),
  ],
  [ // channel surfing
    '          o        o        o       ',
    '                                    ',
    '                                    ',
    '   C                                ',
    '######AAAA##BBBB##AAAA  cc  AABB####',
    '######    ##    ##              ####',
    '######    ##    ##              ####',
    '######^^^^##^^^^##^^^^^^^^^^^^^^####',
    ...F('####################################', 5),
  ],
  [ // sign-off: the last photo
    '                    K             ',
    '                                  ',
    '                  #####           ',
    '             o                    ',
    '           AAA         BBB        ',
    '                                  ',
    '     o                            ',
    '                 D                ',
    '      S                   G   E   ',
    ...F('##################################', 9),
  ],
];

// ============================ ZONE 3: THE STREAMING ERA =====================
const Z3: Chunk[] = [
  [ // cold open: dash-refill hops
    '           o  o               ',
    '                              ',
    '            R                 ',
    '                              ',
    '   P    1                 C   ',
    '########         #############',
    '########         #############',
    '########^^^^^^^^^#############',
    '##############################',
  ],
  [ // the infinite scroll: wall-jump shaft to the first icon
    '              K             ',
    '                            ',
    ...F('        ####    ############', 3),
    '        ####  o ############',
    ...F('        ####    ############', 3),
    '        ####  o ############',
    ...F('        ####    ############', 3),
    '        ####  o ############',
    ...F('                ############', 3),
    '   2            ############',
    ...F('############################', 4),
  ],
  [ // buffering bridges
    '            o         o       ',
    '                              ',
    '                  X           ',
    '  G  C    3                   ',
    '######  cc   cc   cc   #######',
    '######                 #######',
    '######                 #######',
    '######^^^^^^^^^^^^^^^^^#######',
    ...F('##############################', 16),
  ],
  [ // content filters, then up to the second icon
    '                    K         ',
    '                              ',
    '                  =====       ',
    '                              ',
    '                              ',
    '  ####!####;####              ',
    '                              ',
    '                4     S       ',
    ...F('##############################', 20),
  ],
  [ // the Merge wakes up
    '  G  C      W   5   ',
    ...F('####################', 20),
  ],
  [ // run
    '               o          o     ',
    '                                ',
    '          ###        R          ',
    '     o    ###                   ',
    '#######   ####   ##     ########',
    '#######   ####   ##     ########',
    '#######^^^####^^^##^^^^^########',
    ...F('################################', 17),
  ],
  [ // run faster
    '                             K    ',
    '                                  ',
    '          o                       ',
    '                   ====           ',
    '        ccc               ###     ',
    '   S                   ######     ',
    '####        ####    #########    #',
    '####        ####    #########    #',
    '####^^^^^^^^####^^^^#########^^^^#',
    ...F('##################################', 17),
  ],
  [ // the vault door holds the Merge back
    '    w   G   C     6     ',
    ...F('########################', 20),
  ],
  [ // MUSE core
    '             N                          ',
    '                                        ',
    '          =======         N             ',
    '                                        ',
    '     N              R                   ',
    '                  =====      ####;####  ',
    '       7      S                      E  ',
    ...F('########################################', 20),
  ],
];

export const ZONES: Level[] = [
  build(0, 28, Z1),
  build(1, 30, Z2),
  build(2, 32, Z3),
];
