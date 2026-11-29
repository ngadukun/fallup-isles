/* Fallup Isles: title / playing / won / lost state machine and frame loop. */
(function () {
  'use strict';
  var FI = window.FI;
  var C = FI.CONFIG;
  var M = FI.math;

  var SUN = (function () {
    var x = 0.36;
    var y = 0.58;
    var z = 0.73;
    var l = Math.sqrt(x * x + y * y + z * z);
    return [x / l, y / l, z / l];
  })();

  function blockHitsPlayer(player, bx, by, bz) {
    var half = C.PLAYER_HALF;
    var hh = C.PLAYER_HEIGHT / 2;
    var p = player.pos;
    if (bx + 1 <= p.x - half || bx >= p.x + half) return false;
    if (bz + 1 <= p.z - half || bz >= p.z + half) return false;
    if (by + 1 <= p.y - hh || by >= p.y + hh) return false;
    return true;
  }

  FI.createGame = function (canvas, renderer, hud) {
    var state = 'title';
    var world = null;
    var player = null;
    var shards = [];
    var clouds = [];
    var selected = 0;
    var shardCount = 0;
    var timeLeft = C.ROUND_SECONDS;
    var clock = 0;
    var lastFrame = 0;

    function newWorld(seed) {
      world = new FI.World(seed);
      renderer.setWorldMesh(FI.buildWorldMesh(world));
      shards = FI.createShards(world);
      player = new FI.Player(world);
      shardCount = 0;
      timeLeft = C.ROUND_SECONDS;
      selected = 0;
      renderer.clearParticles();
      renderer.setDaylight(1);
      hud.setShards(0);
      hud.setTimer(timeLeft);
      hud.setSlot(0);
      hud.setGravity(1);
    }

    function buildClouds() {
      var rand = FI.rng(90210);
      clouds = [];
      for (var i = 0; i < 16; i++) {
        clouds.push({
          x: rand() * 320 - 160,
          y: 118 + rand() * 46,
          z: rand() * 320 - 160,
          scale: 0.8 + rand() * 1.5,
          speed: 0.9 + rand() * 1.6
        });
      }
    }

    function targetBlock() {
      var eye = player.eye();
      var f = player.forward();
      return FI.raycast(world, eye, f, C.REACH);
    }

    function rebuild() {
      renderer.setWorldMesh(FI.buildWorldMesh(world));
    }

    function doBreak() {
      if (state !== 'playing') return;
      var hit = targetBlock();
      if (!hit) return;
      world.set(hit.x, hit.y, hit.z, 0);
      rebuild();
    }

    function doPlace() {
      if (state !== 'playing') return;
      var hit = targetBlock();
      if (!hit) return;
      var bx = hit.x + hit.nx;
      var by = hit.y + hit.ny;
      var bz = hit.z + hit.nz;
      if (world.isSolid(bx, by, bz)) return;
      if (blockHitsPlayer(player, bx, by, bz)) return;
      world.set(bx, by, bz, C.HOTBAR[selected]);
      rebuild();
    }

    function selectSlot(index) {
      if (state !== 'playing') return;
      selected = ((index % C.HOTBAR.length) + C.HOTBAR.length) % C.HOTBAR.length;
      hud.setSlot(selected);
    }

    function scrollSlot(delta) {
      selectSlot(selected + delta);
    }

    function updateCompass() {
      var target = FI.nearestShard(shards, player.pos);
      if (!target) {
        hud.hideCompass();
        return;
      }
      var bearing = FI.shardBearing(player, target.shard);
      hud.setCompass(bearing.angle, bearing.distance);
    }

    function win() {
      state = 'won';
      hud.setWinStats(timeLeft, player.flips);
      hud.show('win');
      hud.setResume(false);
      input.exitLock();
    }

    function lose(reason) {
      state = 'lost';
      hud.setLost(reason);
      hud.setLoseStats(shardCount, player.flips);
      hud.show('lose');
      hud.setResume(false);
      input.exitLock();
    }

    function play() {
      var seed = (Math.random() * 0xffffffff) >>> 0;
      newWorld(seed);
      state = 'playing';
      hud.show('playing');
      hud.setResume(false);
      input.requestLock();
    }

    var input = FI.createInput(canvas, {
      onFlip: function () {
        if (state !== 'playing') return;
        player.flip();
        hud.setGravity(player.gDir);
      },
      onSlot: selectSlot,
      onScrollWheel: scrollSlot,
      onBreak: doBreak,
      onPlace: doPlace,
      onLockChange: function (locked) {
        if (state === 'playing') hud.setResume(!locked);
        else hud.setResume(false);
      }
    });

    function cameraFor(dt) {
      if (state === 'playing' || state === 'won' || state === 'lost') {
        return {
          eye: player.eye(),
          forward: player.forward(),
          up: player.upVector()
        };
      }
      /* Title shot: orbit the mirror plane from far enough back to frame both isles. */
      var t = clock;
      var ex = Math.cos(t * 0.16) * 96;
      var ey = 66 + 12 * Math.sin(t * 0.11);
      var ez = Math.sin(t * 0.16) * 96;
      var dx = -ex;
      var dy = 66 - ey;
      var dz = -ez;
      var dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      return {
        eye: { x: ex, y: ey, z: ez },
        forward: { x: dx / dl, y: dy / dl, z: dz / dl },
        up: { x: 0, y: 1, z: 0 }
      };
    }

    function update(dt) {
      clock += dt;
      var cam = cameraFor(dt);
      renderer.setCamera(cam.eye, cam.forward, cam.up);

      if (state === 'playing') {
        var look = input.takeLook();
        player.look(look.dx, look.dy, input.sensitivity);
        if (input.isLocked()) {
          var move = input.move();
          player.update(dt, move, move.jump);
          timeLeft -= dt;
          if (timeLeft <= 0) {
            timeLeft = 0;
            hud.setTimer(0);
            lose('The day ran out before the shards were found.');
          } else {
            hud.setTimer(timeLeft);
          }
          var feet = player.feetY();
          if (state === 'playing' && (feet > C.WORLD_EDGE || feet < -C.WORLD_EDGE)) {
            lose('You fell off the isles into the endless sky.');
          }
          for (var i = 0; i < shards.length; i++) {
            if (!shards[i].collected && FI.shardTouched(player, shards[i])) {
              shards[i].collected = true;
              FI.shardBurst(renderer, shards[i]);
              shardCount++;
              hud.setShards(shardCount);
              if (shardCount >= C.SHARD_TOTAL) win();
            }
          }
        }
        if (state === 'playing') updateCompass();
      } else {
        input.takeLook();
      }

      /* The daylight fraction drives the sky from warm noon toward a soft dusk. */
      renderer.setDaylight(timeLeft / C.ROUND_SECONDS);

      renderer.beginFrame();
      renderer.drawSky(SUN, clock);
      renderer.drawWorld();
      renderer.drawClouds(clouds, clock);
      renderer.drawShards(shards, clock);
      renderer.drawParticles(dt);
      if (state === 'playing' && input.isLocked()) {
        renderer.drawHighlight(targetBlock());
      }
    }

    function frame(now) {
      var dt = lastFrame ? (now - lastFrame) / 1000 : 0.016;
      lastFrame = now;
      if (dt > 0.05) dt = 0.05;
      update(dt);
      requestAnimationFrame(frame);
    }

    newWorld(1234567);
    buildClouds();
    renderer.setCloudMesh(FI.buildCloudMesh(4242));
    hud.show('title');
    hud.setSlot(0);
    requestAnimationFrame(frame);

    return {
      play: play,
      isPlaying: function () {
        return state === 'playing';
      }
    };
  };
})();
