/* Fallup Isles: the round — world, player, shard hunt, compass, clock and the frame loop. */
(function () {
  'use strict';
  var FI = window.FI;
  var C = FI.CONFIG;

  /* A fixed seed keeps the islands and the clouds identical on every load and every screenshot. */
  var SEED = 0x5eed15;
  var SPAWN = { x: 0.5, z: 0.5, yaw: Math.PI * 0.18 };

  function unit(x, y, z) {
    var len = Math.sqrt(x * x + y * y + z * z) || 1;
    return { x: x / len, y: y / len, z: z / len };
  }

  FI.createGame = function (canvas, renderer, hud) {
    var world = null;
    var player = null;
    var shards = [];
    var clouds = [];
    var input = null;

    var mode = 'title';            /* title | playing | won | lost */
    var activeSlot = 0;
    var secondsLeft = C.ROUND_SECONDS;
    var gathered = 0;
    var flips = 0;
    var meshStale = false;
    var hit = null;
    var animTime = 0;
    var lastStamp = 0;

    function makeClouds() {
      var rand = FI.rng(SEED ^ 0x2f6b11);
      var list = [];
      for (var i = 0; i < 13; i++) {
        list.push({
          x: (rand() * 2 - 1) * 150,
          y: 54 + rand() * 11,
          z: (rand() * 2 - 1) * 150,
          scale: 0.75 + rand() * 0.8,
          speed: 0.5 + rand() * 0.9
        });
      }
      return list;
    }

    function loadWorld() {
      world = new FI.World(SEED);
      shards = FI.createShards(world);
      renderer.setWorldMesh(FI.buildWorldMesh(world));
      hit = null;
    }

    function startRound() {
      loadWorld();
      if (!player) player = FI.createPlayer(world, SPAWN);
      else {
        player.world = world;
        player.reset(SPAWN);
      }
      renderer.clearParticles();
      renderer.setDaylight(1);

      secondsLeft = C.ROUND_SECONDS;
      gathered = 0;
      flips = 0;
      meshStale = false;
      hit = null;
      mode = 'playing';

      hud.show('playing');
      hud.setShards(0);
      hud.setTimer(secondsLeft);
      hud.setGravity(player.gravity);
      hud.setSlot(activeSlot);
      hud.setResume(false);
      input.requestLock();
    }

    function endRound(won, reason) {
      mode = won ? 'won' : 'lost';
      hud.hideCompass();
      hud.setResume(false);
      if (won) {
        hud.setWinStats(secondsLeft, flips);
        hud.show('win');
      } else {
        hud.setLost(reason);
        hud.setLoseStats(gathered, flips);
        hud.show('lose');
      }
      input.exitLock();
    }

    function breakBlock() {
      if (mode !== 'playing' || !hit) return;
      if (world.get(hit.x, hit.y, hit.z) === C.BLOCK.AIR) return;
      world.set(hit.x, hit.y, hit.z, C.BLOCK.AIR);
      meshStale = true;
    }

    function placeBlock() {
      if (mode !== 'playing' || !hit) return;
      var x = hit.x + hit.nx;
      var y = hit.y + hit.ny;
      var z = hit.z + hit.nz;
      if (world.isSolid(x, y, z)) return;

      /* Never seal the player inside a freshly placed block. */
      var body = player.bounds();
      if (x + 1 > body.minX && x < body.maxX &&
          y + 1 > body.minY && y < body.maxY &&
          z + 1 > body.minZ && z < body.maxZ) {
        return;
      }

      world.set(x, y, z, C.HOTBAR[activeSlot]);
      meshStale = true;
    }

    function chooseSlot(index) {
      activeSlot = index;
      hud.setSlot(activeSlot);
    }

    function scrollSlot(direction) {
      var count = C.HOTBAR.length;
      chooseSlot(((activeSlot + direction) % count + count) % count);
    }

    function collectShards() {
      for (var i = 0; i < shards.length; i++) {
        var shard = shards[i];
        if (shard.collected) continue;
        if (!FI.shardTouched(player, shard)) continue;
        shard.collected = true;
        gathered += 1;
        FI.shardBurst(renderer, shard);
        hud.setShards(gathered);
      }
    }

    function updateCompass() {
      var near = FI.nearestShard(shards, player.pos);
      if (!near) {
        hud.hideCompass();
        return;
      }
      var bearing = FI.shardBearing(player, near.shard);
      hud.setCompass(bearing.angle, bearing.distance);
    }

    function update(dt) {
      var look = input.takeLook();
      if (look.dx !== 0 || look.dy !== 0) player.look(look.dx, look.dy, input.sensitivity);

      var move = input.isLocked() ? input.move() : { forward: 0, strafe: 0, jump: false };
      player.update(dt, move);

      if (meshStale) {
        meshStale = false;
        renderer.setWorldMesh(FI.buildWorldMesh(world));
      }

      collectShards();
      updateCompass();
      hit = FI.raycast(world, player.eye(), player.forward(), C.REACH);

      if (gathered >= C.SHARD_TOTAL) {
        endRound(true);
        return;
      }

      if (input.isLocked()) {
        secondsLeft -= dt;
        if (secondsLeft <= 0) {
          secondsLeft = 0;
          hud.setTimer(0);
          endRound(false, 'The five-minute day ran out with shards still waiting.');
          return;
        }
      }
      hud.setTimer(secondsLeft);
      renderer.setDaylight(secondsLeft / C.ROUND_SECONDS);

      if (player.isLostToTheSky()) {
        endRound(false, 'You fell away from the isles and into the open sky.');
      }
    }

    function frameCamera() {
      if (mode === 'title') {
        /* A slow drift around the upper isle while the title card is up. */
        var angle = animTime * 0.055;
        var eye = {
          x: Math.sin(angle) * 46,
          y: C.ISLAND_TOP + 11,
          z: Math.cos(angle) * 46
        };
        return {
          eye: eye,
          forward: unit(-eye.x, C.ISLAND_TOP - 4 - eye.y, -eye.z),
          up: { x: 0, y: 1, z: 0 }
        };
      }
      return { eye: player.eye(), forward: player.forward(), up: player.up() };
    }

    function draw(dt) {
      var camera = frameCamera();
      renderer.setCamera(camera.eye, camera.forward, camera.up);
      renderer.beginFrame();

      var daylight = mode === 'playing' ? secondsLeft / C.ROUND_SECONDS : 1;
      var sun = unit(0.42, 0.5 + 0.35 * daylight, 0.55);
      renderer.drawSky(sun, animTime);
      renderer.drawWorld();
      renderer.drawClouds(clouds, animTime);
      renderer.drawShards(shards, animTime);
      renderer.drawParticles(dt);
      if (mode === 'playing') renderer.drawHighlight(hit);
    }

    function frame(stamp) {
      var dt = lastStamp ? Math.min((stamp - lastStamp) / 1000, 0.05) : 0;
      lastStamp = stamp;
      animTime += dt;

      if (mode === 'playing') update(dt);
      draw(dt);

      window.requestAnimationFrame(frame);
    }

    input = FI.createInput(canvas, {
      onFlip: function () {
        if (mode !== 'playing') return;
        player.flip();
        flips += 1;
        hud.setGravity(player.gravity);
      },
      onSlot: function (index) {
        if (mode !== 'playing') return;
        chooseSlot(index);
      },
      onScrollWheel: function (direction) {
        if (mode !== 'playing') return;
        scrollSlot(direction);
      },
      onBreak: breakBlock,
      onPlace: placeBlock,
      onLockChange: function (locked) {
        if (mode !== 'playing') return;
        hud.setResume(!locked);
      }
    });

    clouds = makeClouds();
    renderer.setCloudMesh(FI.buildCloudMesh(SEED ^ 0x7a31c9));
    loadWorld();
    player = FI.createPlayer(world, SPAWN);
    hud.show('title');
    hud.setSlot(activeSlot);
    renderer.setDaylight(1);
    window.requestAnimationFrame(frame);

    return {
      play: startRound
    };
  };
})();
