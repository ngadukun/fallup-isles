/* Fallup Isles: the eight Sun Shards, four on each isle. */
(function () {
  'use strict';
  var FI = window.FI;
  var C = FI.CONFIG;

  var UPPER_SPOTS = [
    [8, 14],
    [-14, -12],
    [19, 8],
    [-7, 17]
  ];

  var LOWER_SPOTS = [
    [-9, 4],
    [12, -16],
    [-18, -6],
    [6, 18]
  ];

  FI.createShards = function (world) {
    var shards = [];
    var i;
    for (i = 0; i < UPPER_SPOTS.length; i++) {
      var ax = UPPER_SPOTS[i][0];
      var az = UPPER_SPOTS[i][1];
      shards.push({
        x: ax + 0.5,
        y: world.topOf(ax, az) + 1.9,
        z: az + 0.5,
        phase: i * 1.7,
        spin: 0.9 + i * 0.16,
        collected: false
      });
    }
    for (i = 0; i < LOWER_SPOTS.length; i++) {
      var bx = LOWER_SPOTS[i][0];
      var bz = LOWER_SPOTS[i][1];
      shards.push({
        x: bx + 0.5,
        y: world.bottomOf(bx, bz) - 1.0,
        z: bz + 0.5,
        phase: (i + 4) * 1.7,
        spin: 0.9 + (i + 4) * 0.16,
        collected: false
      });
    }
    return shards;
  };

  FI.shardTouched = function (player, shard) {
    var p = player.pos;
    var dx = p.x - shard.x;
    var dy = p.y - shard.y;
    var dz = p.z - shard.z;
    return dx * dx + dy * dy + dz * dz < C.PLAYER_HEIGHT * C.PLAYER_HEIGHT * 1.15;
  };
})();
