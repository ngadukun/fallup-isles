/* Fallup Isles: the first-person body — movement, voxel collision and gravity flipping. */
(function () {
  'use strict';
  var FI = window.FI;
  var C = FI.CONFIG;
  var math = FI.math;

  /* The position is the centre of the 0.34 x 1.8 x 0.34 body box, so the feet and eye
     swap ends whenever gravity turns over. */
  var HALF_WIDTH = C.PLAYER_HALF;
  var HALF_HEIGHT = C.PLAYER_HEIGHT / 2;
  var EYE_OFFSET = C.EYE_HEIGHT - HALF_HEIGHT;
  var SKIN = 0.0001;
  var MAX_STEP = 0.24;

  function Player(world, spawn) {
    this.world = world;
    this.pos = { x: 0, y: 0, z: 0 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = 0;
    this.pitch = 0;
    /* +1 means gravity pulls towards -Y (the usual way up), -1 means it pulls towards +Y. */
    this.gravity = 1;
    this.grounded = false;
    this.reset(spawn);
  }

  Player.prototype.reset = function (spawn) {
    var point = spawn || { x: 0.5, z: 0.5 };
    var top = this.world.topOf(Math.floor(point.x), Math.floor(point.z));
    this.pos.x = point.x;
    this.pos.z = point.z;
    this.pos.y = top + 1 + HALF_HEIGHT;
    this.vel.x = 0;
    this.vel.y = 0;
    this.vel.z = 0;
    this.yaw = typeof point.yaw === 'number' ? point.yaw : 0;
    this.pitch = 0;
    this.gravity = 1;
    this.grounded = true;
  };

  /* All six faces of the body box, derived fresh from the position. */
  Player.prototype.bounds = function () {
    var p = this.pos;
    return {
      minX: p.x - HALF_WIDTH,
      maxX: p.x + HALF_WIDTH,
      minY: p.y - HALF_HEIGHT,
      maxY: p.y + HALF_HEIGHT,
      minZ: p.z - HALF_WIDTH,
      maxZ: p.z + HALF_WIDTH
    };
  };

  /* Any solid voxel the given box overlaps. Blocks merely touched are not overlaps. */
  Player.prototype.solidsIn = function (box) {
    var found = [];
    var x0 = Math.floor(box.minX + SKIN);
    var x1 = Math.floor(box.maxX - SKIN);
    var y0 = Math.floor(box.minY + SKIN);
    var y1 = Math.floor(box.maxY - SKIN);
    var z0 = Math.floor(box.minZ + SKIN);
    var z1 = Math.floor(box.maxZ - SKIN);
    for (var x = x0; x <= x1; x++) {
      for (var y = y0; y <= y1; y++) {
        for (var z = z0; z <= z1; z++) {
          if (this.world.isSolid(x, y, z)) found.push({ x: x, y: y, z: z });
        }
      }
    }
    return found;
  };

  Player.prototype.overlaps = function (box) {
    var x0 = Math.floor(box.minX + SKIN);
    var x1 = Math.floor(box.maxX - SKIN);
    var y0 = Math.floor(box.minY + SKIN);
    var y1 = Math.floor(box.maxY - SKIN);
    var z0 = Math.floor(box.minZ + SKIN);
    var z1 = Math.floor(box.maxZ - SKIN);
    for (var x = x0; x <= x1; x++) {
      for (var y = y0; y <= y1; y++) {
        for (var z = z0; z <= z1; z++) {
          if (this.world.isSolid(x, y, z)) return true;
        }
      }
    }
    return false;
  };

  /* Slide along one axis and stop against whatever it runs into. Returns false when blocked. */
  Player.prototype.stepAxis = function (axis, amount) {
    if (amount === 0) return true;
    var pos = this.pos;
    pos[axis] += amount;

    var hits = this.solidsIn(this.bounds());
    if (hits.length === 0) return true;

    var half = axis === 'y' ? HALF_HEIGHT : HALF_WIDTH;
    var edge;
    var i;
    if (amount > 0) {
      edge = Infinity;
      for (i = 0; i < hits.length; i++) {
        if (hits[i][axis] < edge) edge = hits[i][axis];
      }
      pos[axis] = edge - half - SKIN;
    } else {
      edge = -Infinity;
      for (i = 0; i < hits.length; i++) {
        if (hits[i][axis] + 1 > edge) edge = hits[i][axis] + 1;
      }
      pos[axis] = edge + half + SKIN;
    }
    return false;
  };

  /* Standing on something means a box nudged against gravity already touches a block. */
  Player.prototype.probeGround = function () {
    var box = this.bounds();
    var drop = 0.06 * -this.gravity;
    box.minY += drop;
    box.maxY += drop;
    return this.overlaps(box);
  };

  /* Raise slightly and retry a blocked horizontal step, so a one-block lip can be walked up. */
  Player.prototype.tryClimb = function (axis, amount) {
    var p = this.pos;
    var savedY = p.y;
    var rise = 1.02;
    p.y -= this.gravity * rise;
    if (this.overlaps(this.bounds())) {
      p.y = savedY;
      return false;
    }
    var moved = this.stepAxis(axis, amount);
    if (!moved) {
      p.y = savedY;
      return false;
    }
    /* Settle back down onto whatever the raise cleared. */
    var fallen = 0;
    while (fallen < rise && !this.probeGround()) {
      p.y += this.gravity * 0.04;
      fallen += 0.04;
    }
    return true;
  };

  Player.prototype.look = function (dx, dy, sensitivity) {
    this.yaw += dx * sensitivity;
    this.pitch -= dy * sensitivity;
    var limit = Math.PI / 2 - 0.04;
    this.pitch = math.clamp(this.pitch, -limit, limit);
    /* Keep the yaw bounded so long sessions cannot drift into precision trouble. */
    if (this.yaw > Math.PI * 2) this.yaw -= Math.PI * 2;
    if (this.yaw < -Math.PI * 2) this.yaw += Math.PI * 2;
  };

  Player.prototype.flip = function () {
    this.gravity = -this.gravity;
    this.grounded = false;
  };

  Player.prototype.update = function (dt, move) {
    if (dt <= 0) return;
    var input = move || { forward: 0, strafe: 0, jump: false };
    var forward = input.forward || 0;
    var strafe = input.strafe || 0;

    /* Horizontal basis from the yaw, with the strafe side following the current up direction. */
    var sinYaw = Math.sin(this.yaw);
    var cosYaw = Math.cos(this.yaw);
    var wishX = sinYaw * forward + cosYaw * strafe * this.gravity;
    var wishZ = -cosYaw * forward + sinYaw * strafe * this.gravity;
    var wishLen = Math.sqrt(wishX * wishX + wishZ * wishZ);
    if (wishLen > 1) {
      wishX /= wishLen;
      wishZ /= wishLen;
    }

    var speed = this.grounded ? C.MOVE_SPEED : C.AIR_SPEED;
    var grip = this.grounded ? 18 : 5.5;
    this.vel.x = math.damp(this.vel.x, wishX * speed, grip, dt);
    this.vel.z = math.damp(this.vel.z, wishZ * speed, grip, dt);

    this.grounded = this.probeGround();
    if (input.jump && this.grounded) {
      /* Up is the opposite of the pull, and gravity === +1 means up is +Y. */
      this.vel.y = this.gravity * C.JUMP_SPEED;
      this.grounded = false;
    }

    this.vel.y -= this.gravity * C.GRAVITY * dt;
    if (this.vel.y > C.MAX_FALL) this.vel.y = C.MAX_FALL;
    if (this.vel.y < -C.MAX_FALL) this.vel.y = -C.MAX_FALL;

    /* Break the frame's travel into short hops so no block can be skipped over. */
    var travel = Math.max(Math.abs(this.vel.x), Math.abs(this.vel.y), Math.abs(this.vel.z)) * dt;
    var steps = Math.max(1, Math.ceil(travel / MAX_STEP));
    var slice = dt / steps;
    var wasGrounded = this.grounded;

    for (var i = 0; i < steps; i++) {
      var movedX = this.stepAxis('x', this.vel.x * slice);
      if (!movedX) {
        if (wasGrounded && this.tryClimb('x', this.vel.x * slice)) movedX = true;
        else this.vel.x = 0;
      }

      var movedZ = this.stepAxis('z', this.vel.z * slice);
      if (!movedZ) {
        if (wasGrounded && this.tryClimb('z', this.vel.z * slice)) movedZ = true;
        else this.vel.z = 0;
      }

      if (!this.stepAxis('y', this.vel.y * slice)) {
        /* Stopped moving the way gravity pulls: we are resting on a surface. */
        if (this.vel.y * this.gravity > 0) this.grounded = true;
        this.vel.y = 0;
      }
    }

    if (this.probeGround()) this.grounded = true;
  };

  Player.prototype.eye = function () {
    return {
      x: this.pos.x,
      y: this.pos.y + EYE_OFFSET * this.gravity,
      z: this.pos.z
    };
  };

  Player.prototype.up = function () {
    return { x: 0, y: this.gravity, z: 0 };
  };

  /* Pitch is measured against the current up, so mouse-up always looks up on screen. */
  Player.prototype.forward = function () {
    var cp = Math.cos(this.pitch);
    return {
      x: Math.sin(this.yaw) * cp,
      y: this.gravity * Math.sin(this.pitch),
      z: -Math.cos(this.yaw) * cp
    };
  };

  Player.prototype.isLostToTheSky = function () {
    return this.pos.y < -24 || this.pos.y > C.WORLD_EDGE + 70;
  };

  FI.Player = Player;
  FI.createPlayer = function (world, spawn) {
    return new Player(world, spawn);
  };
})();
