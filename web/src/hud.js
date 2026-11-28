/* Fallup Isles: HUD, hotbar and screen overlays. */
(function () {
  'use strict';
  var FI = window.FI;
  var C = FI.CONFIG;

  function el(id) {
    return document.getElementById(id);
  }

  function formatTime(seconds) {
    var s = Math.max(0, Math.ceil(seconds));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  FI.createHud = function (handlers) {
    var hud = el('hud');
    var shardText = el('shard-count');
    var timerText = el('timer');
    var gravityText = el('gravity');
    var hotbar = el('hotbar');
    var hint = el('hint');
    var title = el('title');
    var win = el('win');
    var lose = el('lose');
    var loseReason = el('lose-reason');
    var slots = [];

    for (var i = 0; i < C.HOTBAR.length; i++) {
      var def = C.BLOCKS[C.HOTBAR[i]];
      var slot = document.createElement('div');
      slot.className = 'slot';
      var swatch = document.createElement('span');
      swatch.className = 'swatch';
      swatch.style.background = def.swatch;
      var key = document.createElement('span');
      key.className = 'slot-key';
      key.textContent = String(i + 1);
      var name = document.createElement('span');
      name.className = 'slot-name';
      name.textContent = def.name;
      slot.appendChild(swatch);
      slot.appendChild(key);
      slot.appendChild(name);
      hotbar.appendChild(slot);
      slots.push(slot);
    }

    function show(which) {
      title.classList.toggle('visible', which === 'title');
      win.classList.toggle('visible', which === 'win');
      lose.classList.toggle('visible', which === 'lose');
      hud.classList.toggle('visible', which === 'playing');
      hint.classList.remove('visible');
    }

    el('play-btn').addEventListener('click', function () {
      handlers.onPlay();
    });
    el('win-again').addEventListener('click', function () {
      handlers.onPlay();
    });
    el('lose-restart').addEventListener('click', function () {
      handlers.onPlay();
    });

    return {
      show: show,
      setResume: function (on) {
        hint.classList.toggle('visible', on);
      },
      setShards: function (n) {
        shardText.textContent = n + '/' + C.SHARD_TOTAL;
        shardText.classList.toggle('full', n >= C.SHARD_TOTAL);
      },
      setTimer: function (seconds) {
        timerText.textContent = formatTime(seconds);
        timerText.classList.toggle('urgent', seconds <= 60);
      },
      setGravity: function (gDir) {
        gravityText.textContent = gDir > 0 ? 'Gravity: down' : 'Gravity: up';
        gravityText.classList.toggle('flipped', gDir < 0);
      },
      setSlot: function (index) {
        for (var i = 0; i < slots.length; i++) {
          slots[i].classList.toggle('active', i === index);
        }
      },
      setLost: function (reason) {
        loseReason.textContent = reason;
      }
    };
  };
})();
