/* Fallup Isles: player physics, gravity flipping, collision and the camera basis. */
(function () {
  'use strict';
  var FI = window.FI;
  var C = FI.CONFIG;
  var M = FI.math;

  var FLIP_TIME = 0.62;
  var STEP = 0.2;

  function Player(world) {
    this.world = world;
    this.pos = { x: 0, y: 0, z: 0 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = 0.6;
    this.pitch = -0.08;
    this.gDir = 1;
    this.onGround = false;
    this.flipPulse = 0;
    this.flipYaw = 0;
    /* Run stat: how many times this run has turned gravity around. */
    this.flips = 0;
    this.spawn();
  }

  Player.prototype.spawn = function () {
    var top = this.world.topOf(0, 0);
    this.pos.x = 0.5;
    this.pos.z = 0.5;
    this.pos.y = top + 1 + C.PLAYER_HEIGHT / 2;
    this.vel.x = 0;
    this.vel.y = 0;
    this.vel.z = 0;
    this.gDir = 1;
    this.onGround = true;
    this.flipPulse = 0;
    this.flipYaw = 0;
    this.flips = 0;
  };

  Player.prototype.feetY = function () {
    return this.pos.y - this.gDir * (C.PLAYER_HEIGHT / 2);
  };

  Player.prototype.eye = function () {
    return {
      x: this.pos.x,
      y: this.feetY() + this.gDir * C.EYE_HEIGHT,
      z: this.pos.z
    };
  };

  /* Camera up: gravity-up, blended through a smooth roll while a flip settles. */
  Player.prototype.upVector = function () {
    var up = { x: 0, y: this.gDir, z: 0 };
    if (this.flipPulse <= 0) return up;
    var t = 1 - this.flipPulse / FLIP_TIME;
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    t = t * t * (3 - 2 * t);
    var angle = Math.PI * (1 - t);
    var cosA = Math.cos(angle);
    var sinA = Math.sin(angle);
    /* The roll axis is fixed when G is pressed, so looking around mid-flip cannot warp the camera. */
    var kx = Math.sin(this.flipYaw);
    var kz = -Math.cos(this.flipYaw);
    /* rotate `up` about the flat forward axis (k has no y component) */
    var cx = kz * up.y * -1;
    var cz = kx * up.y;
    return {
      x: cx * sinA,
      y: up.y * cosA,
      z: cz * sinA
    };
  };

  Player.prototype.forward = function () {
    var cp = Math.cos(this.pitch);
    var sp = Math.sin(this.pitch);
    return {
      x: Math.sin(this.yaw) * cp,
      y: this.gDir * sp,
      z: -Math.cos(this.yaw) * cp
    };
  };

  Player.prototype.right = function () {
    return { x: Math.cos(this.yaw), y: 0, z: Math.sin(this.yaw) };
  };

  Player.prototype.isSolid = function (x, y, z) {
    return this.world.isSolid(x, y, z);
  };

  Player.prototype.collidesAt = function (x, y, z) {
    var half = C.PLAYER_HALF;
    var hh = C.PLAYER_HEIGHT / 2;
    var e = 1e-4;
    var x0 = Math.floor(x - half + e);
    var x1 = Math.floor(x + half - e);
    var y0 = Math.floor(y - hh + e);
    var y1 = Math.floor(y + hh - e);
    var z0 = Math.floor(z - half + e);
    var z1 = Math.floor(z + half - e);
    for (var bx = x0; bx <= x1; bx++) {
      for (var by = y0; by <= y1; by++) {
        for (var bz = z0; bz <= z1; bz++) {
          if (this.isSolid(bx, by, bz)) return true;
        }
      }
    }
    return false;
  };

  /* Move along a single axis, resolving the first collision with a binary search. */
  Player.prototype.moveAxis = function (axis, amount) {
    if (amount === 0) return;
    var steps = Math.max(1, Math.ceil(Math.abs(amount) / STEP));
    var step = amount / steps;
    for (var i = 0; i < steps; i++) {
      var next = this.pos[axis] + step;
      var test = { x: this.pos.x, y: this.pos.y, z: this.pos.z };
      test[axis] = next;
      if (!this.collidesAt(test.x, test.y, test.z)) {
        this.pos[axis] = next;
        continue;
      }
      var lo = 0;
      var hi = step;
      for (var j = 0; j < 12; j++) {
        var mid = (lo + hi) / 2;
        var probe = { x: this.pos.x, y: this.pos.y, z: this.pos.z };
        probe[axis] = this.pos[axis] + mid;
        if (!this.collidesAt(probe.x, probe.y, probe.z)) lo = mid;
        else hi = mid;
      }
      this.pos[axis] += lo;
      if (axis === 'y') this.vel.y = 0;
      else this.vel[axis] = 0;
      return;
    }
  };

  Player.prototype.flip = function () {
    this.gDir *= -1;
    this.vel.y = 0;
    this.onGround = false;
    this.flipYaw = this.yaw;
    this.flipPulse = FLIP_TIME;
    this.flips++;
  };

  Player.prototype.look = function (dx, dy, sens) {
    this.yaw += dx * sens;
    this.pitch -= dy * sens;
    var limit = Math.PI / 2 - 0.03;
    if (this.pitch > limit) this.pitch = limit;
    if (this.pitch < -limit) this.pitch = -limit;
  };

  Player.prototype.update = function (dt, move, jumpHeld) {
    if (this.flipPulse > 0) {
      this.flipPulse -= dt;
      if (this.flipPulse < 0) this.flipPulse = 0;
    }

    var fwd = { x: Math.sin(this.yaw), z: -Math.cos(this.yaw) };
    var right = { x: Math.cos(this.yaw), z: Math.sin(this.yaw) };
    var wishX = fwd.x * move.forward + right.x * move.strafe;
    var wishZ = fwd.z * move.forward + right.z * move.strafe;
    var wl = Math.sqrt(wishX * wishX + wishZ * wishZ);
    if (wl > 1) {
      wishX /= wl;
      wishZ /= wl;
    }

    var speed = this.onGround ? C.MOVE_SPEED : C.AIR_SPEED;
    var accel = this.onGround ? 16 : 5;
    this.vel.x = M.damp(this.vel.x, wishX * speed, accel, dt);
    this.vel.z = M.damp(this.vel.z, wishZ * speed, accel, dt);

    this.vel.y -= C.GRAVITY * this.gDir * dt;
    if (this.vel.y > C.MAX_FALL) this.vel.y = C.MAX_FALL;
    if (this.vel.y < -C.MAX_FALL) this.vel.y = -C.MAX_FALL;

    if (jumpHeld && this.onGround) {
      this.vel.y = C.JUMP_SPEED * this.gDir;
      this.onGround = false;
    }

    this.moveAxis('x', this.vel.x * dt);
    this.moveAxis('z', this.vel.z * dt);
    this.moveAxis('y', this.vel.y * dt);

    this.onGround = this.collidesAt(this.pos.x, this.pos.y - this.gDir * 0.06, this.pos.z);
  };

  FI.Player = Player;
})();
