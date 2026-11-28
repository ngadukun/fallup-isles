/* Fallup Isles: voxel world generation (two mirrored islands), meshing and ray picking. */
(function () {
  'use strict';
  var FI = window.FI;
  var C = FI.CONFIG;
  var BLOCK = C.BLOCK;

  var OFFSET = 256;

  function key(x, y, z) {
    return ((x + OFFSET) << 20) | ((y + OFFSET) << 10) | (z + OFFSET);
  }

  function World(seed) {
    this.seed = seed >>> 0;
    this.blocks = new Map();
    this.generate();
  }

  World.prototype.get = function (x, y, z) {
    return this.blocks.get(key(x, y, z)) || 0;
  };

  World.prototype.set = function (x, y, z, id) {
    if (id === 0) this.blocks.delete(key(x, y, z));
    else this.blocks.set(key(x, y, z), id);
  };

  World.prototype.isSolid = function (x, y, z) {
    return this.blocks.has(key(x, y, z));
  };

  World.prototype.surfaceHeight = function (x, z) {
    var angle = Math.atan2(z, x);
    var s = this.seed;
    var edge = C.ISLAND_RADIUS * (0.84 + 0.09 * Math.sin(angle * 3 + s * 0.11) + 0.05 * Math.sin(angle * 5 - s * 0.23) + 0.03 * Math.cos(angle * 7 + s * 0.37));
    var d = Math.sqrt(x * x + z * z);
    if (d > edge) return null;
    var t = 1 - d / edge;
    var top = C.ISLAND_TOP + Math.round(6 * t + 2.2 * Math.sin(x * 0.21 + s * 0.13) * Math.cos(z * 0.19 - s * 0.17) + 1.1 * Math.sin((x + z) * 0.13 + s));
    if (d < 10) top += Math.round(2.4 * (1 - d / 10));
    return { top: top, edge: edge, t: t, d: d };
  };

  World.prototype.generate = function () {
    var s = this.seed;
    var rand = FI.rng(s * 7 + 11);
    var radius = C.ISLAND_RADIUS;

    for (var x = -radius - 2; x <= radius + 2; x++) {
      for (var z = -radius - 2; z <= radius + 2; z++) {
        var col = this.surfaceHeight(x, z);
        if (!col) continue;
        var thickness = Math.max(4, Math.round(4 + 18 * Math.pow(col.t, 1.25)));
        for (var k = 0; k < thickness; k++) {
          var y = col.top - k;
          var id = BLOCK.SLATE;
          if (k === 0) {
            id = col.t < 0.14 && rand() < 0.55 ? BLOCK.DUNE : BLOCK.TURF;
          } else if (k <= 3) {
            id = BLOCK.SOIL;
          } else if (k === thickness - 1 && rand() < 0.2) {
            id = BLOCK.PRISM;
          } else if (k > thickness - 4 && rand() < 0.16) {
            id = BLOCK.PRISM;
          }
          this.set(x, y, z, id);
        }
      }
    }

    var treeSpots = [[11, 6], [-13, 5], [4, -13], [-6, -7], [17, -3]];
    for (var i = 0; i < treeSpots.length; i++) {
      this.plantTree(treeSpots[i][0], treeSpots[i][1], rand);
    }

    var snapshot = [];
    this.blocks.forEach(function (id, k) {
      var bx = ((k >>> 20) & 1023) - OFFSET;
      var by = ((k >>> 10) & 1023) - OFFSET;
      var bz = (k & 1023) - OFFSET;
      if (by > 0) snapshot.push([bx, by, bz, id]);
    });
    /* The twin isle is the same land mirrored across a sky plane and hanging upside-down. */
    var mirror = 2 * C.MIRROR_Y;
    for (var n = 0; n < snapshot.length; n++) {
      this.set(snapshot[n][0], mirror - snapshot[n][1], snapshot[n][2], snapshot[n][3]);
    }
  };

  World.prototype.plantTree = function (x, z, rand) {
    var col = this.surfaceHeight(x, z);
    if (!col) return;
    var base = col.top + 1;
    var height = 4 + Math.floor(rand() * 3);
    for (var i = 0; i < height; i++) {
      this.set(x, base + i, z, BLOCK.TIMBER);
    }
    var crownY = base + height;
    for (var dy = -2; dy <= 2; dy++) {
      for (var dx = -2; dx <= 2; dx++) {
        for (var dz = -2; dz <= 2; dz++) {
          var dist = Math.sqrt(dx * dx + dy * dy * 1.4 + dz * dz);
          if (dist > 2.65) continue;
          if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
          var px = x + dx;
          var py = crownY + dy;
          var pz = z + dz;
          if (!this.isSolid(px, py, pz)) this.set(px, py, pz, BLOCK.FRONDS);
        }
      }
    }
  };

  /* Highest solid block in a column of the starting island (scanning down from the sky). */
  World.prototype.topOf = function (x, z) {
    for (var y = C.MIRROR_Y - 1; y > 0; y--) {
      if (this.isSolid(x, y, z) && !this.isSolid(x, y + 1, z)) return y;
    }
    return C.ISLAND_TOP;
  };

  /* Lowest solid block in a column of the upside-down twin (its grass faces down). */
  World.prototype.bottomOf = function (x, z) {
    for (var y = C.MIRROR_Y + 1; y < C.WORLD_EDGE; y++) {
      if (this.isSolid(x, y, z) && !this.isSolid(x, y - 1, z)) return y;
    }
    return 2 * C.ISLAND_TOP;
  };

  /* ---- meshing ---- */

  var FACES = [
    { n: [1, 0, 0], base: [1, 0, 0], a: [0, 1, 0], b: [0, 0, 1], corners: [[0, 0], [0, 1], [1, 1], [1, 0]], shade: 0.8 },
    { n: [-1, 0, 0], base: [0, 0, 1], a: [0, 1, 0], b: [0, 0, -1], corners: [[0, 0], [0, 1], [1, 1], [1, 0]], shade: 0.8 },
    { n: [0, 1, 0], base: [0, 1, 0], a: [0, 0, 1], b: [1, 0, 0], corners: [[0, 0], [0, 1], [1, 1], [1, 0]], shade: 1.0 },
    { n: [0, -1, 0], base: [0, 0, 0], a: [1, 0, 0], b: [0, 0, 1], corners: [[0, 0], [1, 0], [1, 1], [0, 1]], shade: 0.55 },
    { n: [0, 0, 1], base: [1, 0, 1], a: [0, 1, 0], b: [-1, 0, 0], corners: [[0, 0], [0, 1], [1, 1], [1, 0]], shade: 0.68 },
    { n: [0, 0, -1], base: [0, 0, 0], a: [0, 1, 0], b: [1, 0, 0], corners: [[0, 0], [0, 1], [1, 1], [1, 0]], shade: 0.68 }
  ];

  var AO_LEVEL = [1.0, 0.82, 0.68, 0.56];
  var UVS = [[0, 1], [0, 0], [1, 0], [1, 1]];

  function tileFor(def, ny, upDir) {
    if (def.all !== undefined) return def.all;
    if (ny === upDir) return def.top;
    if (ny === -upDir) return def.bottom;
    return def.side;
  }

  FI.buildWorldMesh = function (world) {
    var positions = [];
    var uvs = [];
    var shades = [];
    var glows = [];
    var indices = [];
    var cols = C.ATLAS_COLS;
    var eps = 0.015;
    var defs = C.BLOCKS;

    world.blocks.forEach(function (id, k) {
      var bx = ((k >>> 20) & 1023) - OFFSET;
      var by = ((k >>> 10) & 1023) - OFFSET;
      var bz = (k & 1023) - OFFSET;
      var def = defs[id];
      /* Blocks above the mirror plane belong to the inverted twin, so their "grass" faces down. */
      var upDir = by > C.MIRROR_Y ? -1 : 1;
      var glow = def.glow ? 1 : 0;

      for (var f = 0; f < FACES.length; f++) {
        var face = FACES[f];
        var n = face.n;
        if (world.isSolid(bx + n[0], by + n[1], bz + n[2])) continue;

        var tile = tileFor(def, n[1], upDir);
        var tx = tile % cols;
        var ty = Math.floor(tile / cols);
        var u0 = (tx + eps) / cols;
        var v0 = (ty + eps) / cols;
        var u1 = (tx + 1 - eps) / cols;
        var v1 = (ty + 1 - eps) / cols;
        /* Side faces have height on their first axis, so their grass fringe must follow it. */
        var tileUV = n[1] === 0
          ? [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]
          : [[u0, v1], [u0, v0], [u1, v0], [u1, v1]];
        var first = positions.length / 3;

        for (var c = 0; c < 4; c++) {
          var ca = face.corners[c][0];
          var cb = face.corners[c][1];
          var px = bx + face.base[0] + face.a[0] * ca + face.b[0] * cb;
          var py = by + face.base[1] + face.a[1] * ca + face.b[1] * cb;
          var pz = bz + face.base[2] + face.a[2] * ca + face.b[2] * cb;
          positions.push(px, py, pz);
          uvs.push(tileUV[c][0], tileUV[c][1]);

          var sa = ca === 0 ? -1 : 1;
          var sb = cb === 0 ? -1 : 1;
          /* Cheap ambient occlusion: darken a corner hemmed in by neighbouring blocks. */
          var nX = bx + n[0];
          var nY = by + n[1];
          var nZ = bz + n[2];
          var s1 = world.isSolid(nX + face.a[0] * sa, nY + face.a[1] * sa, nZ + face.a[2] * sa) ? 1 : 0;
          var s2 = world.isSolid(nX + face.b[0] * sb, nY + face.b[1] * sb, nZ + face.b[2] * sb) ? 1 : 0;
          var sc = world.isSolid(nX + face.a[0] * sa + face.b[0] * sb, nY + face.a[1] * sa + face.b[1] * sb, nZ + face.a[2] * sa + face.b[2] * sb) ? 1 : 0;
          var ao = s1 + s2 + sc > 2 ? 3 : s1 + s2 + sc;
          shades.push(face.shade * AO_LEVEL[ao]);
          glows.push(glow);
        }

        indices.push(first, first + 2, first + 1, first, first + 3, first + 2);
      }
    });

    return {
      positions: new Float32Array(positions),
      uvs: new Float32Array(uvs),
      shades: new Float32Array(shades),
      glows: new Float32Array(glows),
      indices: new Uint32Array(indices),
      vertexCount: positions.length / 3,
      faceCount: indices.length / 6
    };
  };

  /* A small blocky cloud, drawn once per cloud with a drifting offset. */
  FI.buildCloudMesh = function (seed) {
    var rand = FI.rng(seed);
    var boxes = [];
    for (var i = 0; i < 8; i++) {
      boxes.push({
        x: (rand() * 2 - 1) * 11,
        y: (rand() * 2 - 1) * 1.4,
        z: (rand() * 2 - 1) * 6,
        sx: 5 + rand() * 9,
        sy: 1.2 + rand() * 1.8,
        sz: 3 + rand() * 5
      });
    }
    var positions = [];
    var uvs = [];
    var shades = [];
    var glows = [];
    var indices = [];
    var cols = C.ATLAS_COLS;
    var tile = C.TILE.cloud;
    var tx = tile % cols;
    var ty = Math.floor(tile / cols);
    var u0 = (tx + 0.015) / cols;
    var v0 = (ty + 0.015) / cols;
    var u1 = (tx + 0.985) / cols;
    var v1 = (ty + 0.985) / cols;
    var tileUV = [[u0, v1], [u0, v0], [u1, v0], [u1, v1]];

    for (var b = 0; b < boxes.length; b++) {
      var box = boxes[b];
      var hx = box.sx / 2;
      var hy = box.sy / 2;
      var hz = box.sz / 2;
      for (var f = 0; f < FACES.length; f++) {
        var face = FACES[f];
        var first = positions.length / 3;
        for (var c = 0; c < 4; c++) {
          var ca = face.corners[c][0];
          var cb = face.corners[c][1];
          positions.push(
            box.x + -hx + face.base[0] * box.sx + face.a[0] * ca * box.sx + face.b[0] * cb * box.sx,
            box.y + -hy + face.base[1] * box.sy + face.a[1] * ca * box.sy + face.b[1] * cb * box.sy,
            box.z + -hz + face.base[2] * box.sz + face.a[2] * ca * box.sz + face.b[2] * cb * box.sz
          );
          uvs.push(tileUV[c][0], tileUV[c][1]);
          shades.push(face.n[1] < 0 ? 0.82 : face.n[1] > 0 ? 1.08 : 0.94);
          glows.push(0);
        }
        indices.push(first, first + 2, first + 1, first, first + 3, first + 2);
      }
    }
    return {
      positions: new Float32Array(positions),
      uvs: new Float32Array(uvs),
      shades: new Float32Array(shades),
      glows: new Float32Array(glows),
      indices: new Uint32Array(indices)
    };
  };

  /* ---- ray picking ---- */

  FI.raycast = function (world, origin, dir, maxDist) {
    var x = Math.floor(origin.x);
    var y = Math.floor(origin.y);
    var z = Math.floor(origin.z);
    var stepX = dir.x > 0 ? 1 : dir.x < 0 ? -1 : 0;
    var stepY = dir.y > 0 ? 1 : dir.y < 0 ? -1 : 0;
    var stepZ = dir.z > 0 ? 1 : dir.z < 0 ? -1 : 0;
    var tDeltaX = stepX !== 0 ? Math.abs(1 / dir.x) : Infinity;
    var tDeltaY = stepY !== 0 ? Math.abs(1 / dir.y) : Infinity;
    var tDeltaZ = stepZ !== 0 ? Math.abs(1 / dir.z) : Infinity;
    var tMaxX = stepX > 0 ? (x + 1 - origin.x) / dir.x : stepX < 0 ? (origin.x - x) / -dir.x : Infinity;
    var tMaxY = stepY > 0 ? (y + 1 - origin.y) / dir.y : stepY < 0 ? (origin.y - y) / -dir.y : Infinity;
    var tMaxZ = stepZ > 0 ? (z + 1 - origin.z) / dir.z : stepZ < 0 ? (origin.z - z) / -dir.z : Infinity;
    var nx = 0;
    var ny = 0;
    var nz = 0;
    var t = 0;

    for (var i = 0; i < 96; i++) {
      if (world.isSolid(x, y, z)) return { x: x, y: y, z: z, nx: nx, ny: ny, nz: nz, id: world.get(x, y, z) };
      if (t > maxDist) break;
      if (tMaxX <= tMaxY && tMaxX <= tMaxZ) {
        x += stepX;
        t = tMaxX;
        tMaxX += tDeltaX;
        nx = -stepX;
        ny = 0;
        nz = 0;
      } else if (tMaxY <= tMaxZ) {
        y += stepY;
        t = tMaxY;
        tMaxY += tDeltaY;
        nx = 0;
        ny = -stepY;
        nz = 0;
      } else {
        z += stepZ;
        t = tMaxZ;
        tMaxZ += tDeltaZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
    }
    return null;
  };

  FI.World = World;
})();
