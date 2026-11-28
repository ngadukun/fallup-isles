/* Fallup Isles: every texture is painted here on a canvas, no image files. */
(function () {
  'use strict';
  var FI = window.FI;
  var C = FI.CONFIG;
  var T = C.TILE;

  function clamp255(v) {
    return v < 0 ? 0 : v > 255 ? 255 : v | 0;
  }

  function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  function hash(x, y, seed) {
    var n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
    return n - Math.floor(n);
  }

  function grain(base, x, y, seed, amount) {
    var n = hash(x, y, seed) - 0.5;
    return [base[0] + n * amount, base[1] + n * amount, base[2] + n * amount];
  }

  /* Paint one 16x16 tile with a painter that returns an [r,g,b] colour per pixel. */
  function paintTile(ctx, index, painter) {
    var size = C.TILE_PX;
    var tx = (index % C.ATLAS_COLS) * size;
    var ty = Math.floor(index / C.ATLAS_COLS) * size;
    var img = ctx.createImageData(size, size);
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        var col = painter(x, y);
        var o = (y * size + x) * 4;
        img.data[o] = clamp255(col[0]);
        img.data[o + 1] = clamp255(col[1]);
        img.data[o + 2] = clamp255(col[2]);
        img.data[o + 3] = col.length > 3 ? clamp255(col[3]) : 255;
      }
    }
    ctx.putImageData(img, tx, ty);
  }

  FI.buildAtlas = function () {
    var size = C.ATLAS_COLS * C.TILE_PX;
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    var grass = [98, 172, 76];
    var grassLight = [138, 205, 105];
    var grassDark = [72, 138, 58];
    var dirt = [134, 91, 54];
    var dirtDark = [104, 68, 38];
    var stone = [124, 128, 139];
    var stoneDark = [88, 93, 104];
    var wood = [126, 90, 51];
    var woodDark = [86, 60, 34];
    var leaf = [55, 116, 50];
    var leafDark = [38, 88, 40];
    var sand = [226, 207, 146];
    var sandDark = [196, 174, 116];

    paintTile(ctx, T.grassTop, function (x, y) {
      var n = hash(x, y, 3);
      var base = mix(grass, grassLight, n * 0.55);
      if (n > 0.93) base = mix(base, [178, 226, 128], 0.6);
      if (hash(x, y, 37) > 0.9) base = mix(base, grassDark, 0.35);
      return grain(base, x, y, 11, 26);
    });

    paintTile(ctx, T.grassSide, function (x, y) {
      var fringe = 3 + Math.floor(hash(x, 0, 21) * 3);
      if (y < fringe) {
        var g = mix(grass, grassDark, hash(x, y, 5) * 0.8);
        return grain(g, x, y, 13, 20);
      }
      if (y < fringe + 2) return mix(dirt, grassDark, 0.35);
      var base = mix(dirt, dirtDark, hash(x, y, 8) > 0.82 ? 0.7 : 0.12);
      return grain(base, x, y, 17, 24);
    });

    paintTile(ctx, T.dirt, function (x, y) {
      var base = mix(dirt, dirtDark, hash(x, y, 9) > 0.8 ? 0.65 : 0.1);
      if (hash(x, y, 31) > 0.95) base = mix(base, [160, 118, 72], 0.5);
      if (hash(x, y, 53) > 0.94) base = mix(base, [178, 170, 156], 0.45);
      return grain(base, x, y, 23, 26);
    });

    paintTile(ctx, T.stone, function (x, y) {
      var base = mix(stone, stoneDark, hash(x, y, 41) * 0.4);
      var crack = Math.abs(Math.sin(x * 0.9 + Math.sin(y * 0.6) * 2.2)) < 0.09 && hash(x, y, 2) > 0.45;
      if (crack) base = mix(base, stoneDark, 0.85);
      if (hash(x, y, 43) > 0.94) base = mix(base, [168, 172, 182], 0.5);
      return grain(base, x, y, 47, 22);
    });

    paintTile(ctx, T.logSide, function (x, y) {
      var stripe = hash(x, 5, 61);
      var base = mix(wood, woodDark, stripe > 0.7 ? 0.55 : stripe * 0.3);
      if (x % 5 === 0) base = mix(base, woodDark, 0.4);
      return grain(base, x, y, 67, 18);
    });

    paintTile(ctx, T.logTop, function (x, y) {
      var dx = x - 7.5;
      var dy = y - 7.5;
      var d = Math.sqrt(dx * dx + dy * dy);
      var ring = Math.sin(d * 1.85) * 0.5 + 0.5;
      var base = mix(wood, woodDark, ring * 0.55);
      if (d < 2.2) base = mix(base, woodDark, 0.5);
      return grain(base, x, y, 71, 14);
    });

    paintTile(ctx, T.leaves, function (x, y) {
      var n = hash(x, y, 79);
      var base = mix(leaf, leafDark, n * 0.7);
      if (n > 0.9) base = mix(base, [124, 178, 82], 0.55);
      if (hash(x, y, 83) > 0.93) base = mix(base, [22, 58, 28], 0.8);
      return grain(base, x, y, 87, 30);
    });

    paintTile(ctx, T.sand, function (x, y) {
      var base = mix(sand, sandDark, hash(x, y, 89) > 0.85 ? 0.55 : 0.08);
      if (hash(x, y, 97) > 0.9) base = mix(base, [246, 238, 196], 0.5);
      return grain(base, x, y, 101, 18);
    });

    paintTile(ctx, T.crystal, function (x, y) {
      var facet = (x * 2 + y * 3) % 17;
      var base = mix([92, 208, 232], [148, 120, 236], facet / 17);
      if (facet < 3) base = mix(base, [222, 250, 255], 0.75);
      if (Math.abs((x + y * 2) - 12) < 1.2) base = mix(base, [240, 254, 255], 0.7);
      if (hash(x, y, 113) > 0.96) base = mix(base, [255, 255, 255], 0.85);
      return grain(base, x, y, 103, 16);
    });

    paintTile(ctx, T.cloud, function (x, y) {
      var n = hash(x, y, 107);
      return grain(mix([246, 250, 255], [226, 236, 250], n * 0.4), x, y, 109, 8);
    });

    return canvas;
  };
})();
