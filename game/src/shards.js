/* Fallup Isles: the eight Sun Shards, four on each isle, their compass bearing and pickup burst. */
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

  /* The compass points at whichever uncollected shard is closest in straight-line distance. */
  FI.nearestShard = function (shards, pos) {
    var best = null;
    var bestDist = Infinity;
    for (var i = 0; i < shards.length; i++) {
      var s = shards[i];
      if (s.collected) continue;
      var dx = s.x - pos.x;
      var dy = s.y - pos.y;
      var dz = s.z - pos.z;
      var d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestDist) {
        bestDist = d2;
        best = s;
      }
    }
    if (!best) return null;
    return { shard: best, distance: Math.sqrt(bestDist) };
  };

  /* Bearing of a shard relative to where the player faces: 0 = straight ahead, +turns right. */
  FI.shardBearing = function (player, shard) {
    var p = player.pos;
    var dx = shard.x - p.x;
    var dy = shard.y - p.y;
    var dz = shard.z - p.z;
    var fx = Math.sin(player.yaw);
    var fz = -Math.cos(player.yaw);
    var rx = Math.cos(player.yaw);
    var rz = Math.sin(player.yaw);
    var ahead = dx * fx + dz * fz;
    var side = dx * rx + dz * rz;
    return {
      angle: Math.atan2(side, ahead),
      distance: Math.sqrt(dx * dx + dy * dy + dz * dz),
      vertical: dy
    };
  };

  /* A short, purely procedural burst of glowing motes where a shard was picked up. */
  FI.shardBurst = function (renderer, shard) {
    if (!renderer || !renderer.spawnParticle) return;
    var rand = FI.rng(((Math.floor(shard.x * 7919) + Math.floor(shard.z * 104729) + Math.floor(shard.phase * 1000)) >>> 0));
    var count = 18;
    for (var i = 0; i < count; i++) {
      var theta = rand() * Math.PI * 2;
      var horiz = 1.2 + rand() * 2.6;
      var lift = -1.4 + rand() * 4.4;
      var warm = rand();
      var color = warm > 0.66 ? [1.0, 0.93, 0.66] : warm > 0.33 ? [1.0, 0.78, 0.28] : [1.0, 0.62, 0.2];
      renderer.spawnParticle(
        shard.x + Math.cos(theta) * 0.22,
        shard.y + (rand() - 0.5) * 0.45,
        shard.z + Math.sin(theta) * 0.22,
        Math.cos(theta) * horiz,
        lift,
        Math.sin(theta) * horiz,
        0.1 + rand() * 0.14,
        color,
        0.55 + rand() * 0.5
      );
    }
  };
})();
