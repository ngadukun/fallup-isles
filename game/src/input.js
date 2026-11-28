/* Fallup Isles: keyboard, mouse look and pointer lock. */
(function () {
  'use strict';
  var FI = window.FI;
  var C = FI.CONFIG;
  var SENS = 0.0022;

  FI.createInput = function (canvas, handlers) {
    var keys = {};
    var dx = 0;
    var dy = 0;
    var locked = false;

    function requestLock() {
      if (canvas.requestPointerLock) {
        try {
          var result = canvas.requestPointerLock();
          if (result && result.catch) result.catch(function () {});
        } catch (e) {
          /* browsers may refuse outside a gesture; the next click retries */
        }
      }
    }

    function onKeyDown(e) {
      var tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return;
      var code = e.code;
      if (code === 'Space' || code === 'Tab') e.preventDefault();
      if (code.indexOf('Arrow') === 0) e.preventDefault();
      keys[code] = true;

      if (code === 'KeyG' && !e.repeat) handlers.onFlip();
      if (code.indexOf('Digit') === 0) {
        var n = parseInt(code.slice(5), 10);
        if (n >= 1 && n <= C.HOTBAR.length) handlers.onSlot(n - 1);
      }
    }

    function onKeyUp(e) {
      keys[e.code] = false;
    }

    function onMouseMove(e) {
      if (!locked) return;
      dx += e.movementX || 0;
      dy += e.movementY || 0;
    }

    function onMouseDown(e) {
      if (!locked) {
        requestLock();
        return;
      }
      if (e.button === 0) handlers.onBreak();
      else if (e.button === 2) handlers.onPlace();
    }

    function onWheel(e) {
      if (!locked) return;
      e.preventDefault();
      handlers.onScrollWheel(e.deltaY > 0 ? 1 : -1);
    }

    function onLockChange() {
      locked = document.pointerLockElement === canvas;
      dx = 0;
      dy = 0;
      handlers.onLockChange(locked);
    }

    function onBlur() {
      keys = {};
      dx = 0;
      dy = 0;
    }

    function onVisibility() {
      if (document.hidden) onBlur();
    }

    document.addEventListener('keydown', onKeyDown, false);
    document.addEventListener('keyup', onKeyUp, false);
    document.addEventListener('mousemove', onMouseMove, false);
    canvas.addEventListener('mousedown', onMouseDown, false);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', function (e) {
      e.preventDefault();
    });
    document.addEventListener('pointerlockchange', onLockChange, false);
    window.addEventListener('blur', onBlur, false);
    document.addEventListener('visibilitychange', onVisibility, false);

    return {
      requestLock: requestLock,
      isLocked: function () {
        return locked;
      },
      exitLock: function () {
        if (document.pointerLockElement === canvas && document.exitPointerLock) {
          document.exitPointerLock();
        }
      },
      takeLook: function () {
        var out = { dx: dx, dy: dy };
        dx = 0;
        dy = 0;
        return out;
      },
      sensitivity: SENS,
      move: function () {
        var forward = 0;
        var strafe = 0;
        if (keys.KeyW || keys.ArrowUp) forward += 1;
        if (keys.KeyS || keys.ArrowDown) forward -= 1;
        if (keys.KeyD || keys.ArrowRight) strafe += 1;
        if (keys.KeyA || keys.ArrowLeft) strafe -= 1;
        return { forward: forward, strafe: strafe, jump: !!keys.Space };
      }
    };
  };
})();
