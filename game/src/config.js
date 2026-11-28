/* Fallup Isles: shared constants, block definitions and small math helpers. */
(function () {
  'use strict';
  var FI = (window.FI = window.FI || {});

  var TILE = {
    grassTop: 0,
    grassSide: 1,
    dirt: 2,
    stone: 3,
    logSide: 4,
    logTop: 5,
    leaves: 6,
    sand: 7,
    crystal: 8,
    cloud: 9
  };

  var BLOCK = { AIR: 0, TURF: 1, SOIL: 2, SLATE: 3, TIMBER: 4, FRONDS: 5, DUNE: 6, PRISM: 7 };

  var BLOCKS = [
    { id: 0, name: 'Air', hidden: true },
    { id: 1, name: 'Turf', swatch: '#6cb84a', top: TILE.grassTop, side: TILE.grassSide, bottom: TILE.dirt },
    { id: 2, name: 'Soil', swatch: '#8a5a33', all: TILE.dirt },
    { id: 3, name: 'Slate', swatch: '#8a8f99', all: TILE.stone },
    { id: 4, name: 'Timber', swatch: '#8f6539', top: TILE.logTop, side: TILE.logSide, bottom: TILE.logTop },
    { id: 5, name: 'Fronds', swatch: '#3f7d3a', all: TILE.leaves },
    { id: 6, name: 'Dune', swatch: '#e2ce96', all: TILE.sand },
    { id: 7, name: 'Prism', swatch: '#5fd8ee', all: TILE.crystal, glow: true }
  ];

  var HOTBAR = [BLOCK.TURF, BLOCK.SOIL, BLOCK.SLATE, BLOCK.TIMBER, BLOCK.FRONDS, BLOCK.DUNE, BLOCK.PRISM];

  FI.CONFIG = {
    TILE: TILE,
    BLOCK: BLOCK,
    BLOCKS: BLOCKS,
    HOTBAR: HOTBAR,
    ATLAS_COLS: 8,
    TILE_PX: 16,

    ISLAND_RADIUS: 26,
    ISLAND_TOP: 44,
    MIRROR_Y: 68,
    WORLD_EDGE: 190,

    GRAVITY: 27,
    MOVE_SPEED: 6.4,
    AIR_SPEED: 7.4,
    JUMP_SPEED: 9.2,
    MAX_FALL: 46,

    PLAYER_HALF: 0.34,
    PLAYER_HEIGHT: 1.8,
    EYE_HEIGHT: 1.62,

    ROUND_SECONDS: 300,
    SHARD_TOTAL: 8,
    REACH: 6
  };

  /* The tables above are read by every module; freeze them so a stray write can never reshape the world. */
  for (var d = 0; d < BLOCKS.length; d++) Object.freeze(BLOCKS[d]);
  Object.freeze(TILE);
  Object.freeze(BLOCK);
  Object.freeze(BLOCKS);
  Object.freeze(HOTBAR);
  Object.freeze(FI.CONFIG);

  FI.math = {
    clamp: function (v, lo, hi) {
      return v < lo ? lo : v > hi ? hi : v;
    },
    lerp: function (a, b, t) {
      return a + (b - a) * t;
    },
    damp: function (a, b, rate, dt) {
      return a + (b - a) * (1 - Math.exp(-rate * dt));
    }
  };

  Object.freeze(FI.math);

  FI.rng = function (seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };
})();
