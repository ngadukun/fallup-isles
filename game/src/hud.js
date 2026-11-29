/* Fallup Isles: HUD chrome, shard compass, hotbar and the three end panels. */
(function () {
  'use strict';
  var FI = window.FI;
  var C = FI.CONFIG;

  var PANELS = ['title', 'win', 'lose'];

  function byId(id) {
    return document.getElementById(id);
  }

  function clockText(seconds) {
    var whole = Math.max(0, Math.ceil(seconds));
    var minutes = Math.floor(whole / 60);
    var rest = whole - minutes * 60;
    return minutes + ':' + (rest < 10 ? '0' : '') + rest;
  }

  function flipText(count) {
    return count === 1 ? '1 gravity flip' : count + ' gravity flips';
  }

  FI.createHud = function (handlers) {
    var panels = {};
    for (var p = 0; p < PANELS.length; p++) panels[PANELS[p]] = byId(PANELS[p]);

    var hud = byId('hud');
    var shardText = byId('shard-count');
    var timerText = byId('timer');
    var gravityText = byId('gravity');
    var hotbar = byId('hotbar');
    var hint = byId('hint');
    var compass = byId('compass');
    var needle = byId('compass-needle');
    var compassDist = byId('compass-dist');
    var winStats = byId('win-stats');
    var loseStats = byId('lose-stats');
    var loseReason = byId('lose-reason');

    var slotNodes = [];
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
      slotNodes.push(slot);
    }

    var lastShards = 0;

    /* Exactly one screen at a time: a title card, a round in progress, or an ending. */
    function show(screen) {
      for (var n = 0; n < PANELS.length; n++) {
        panels[PANELS[n]].classList.toggle('visible', PANELS[n] === screen);
      }
      var playing = screen === 'playing';
      hud.classList.toggle('visible', playing);
      compass.classList.toggle('visible', playing);
      hint.classList.remove('visible');
    }

    function onButton(id, action) {
      var button = byId(id);
      if (button) button.addEventListener('click', action);
    }

    onButton('play-btn', function () {
      handlers.onPlay();
    });
    onButton('win-again', function () {
      handlers.onPlay();
    });
    onButton('lose-restart', function () {
      handlers.onPlay();
    });

    return {
      show: show,

      setResume: function (waiting) {
        hint.classList.toggle('visible', waiting);
      },

      setShards: function (count) {
        shardText.textContent = count + '/' + C.SHARD_TOTAL;
        shardText.classList.toggle('full', count >= C.SHARD_TOTAL);
        if (count > lastShards) {
          /* Retrigger the keyframe by taking the class away for one layout pass. */
          shardText.classList.remove('pulse');
          void shardText.offsetWidth;
          shardText.classList.add('pulse');
        }
        lastShards = count;
      },

      setTimer: function (seconds) {
        timerText.textContent = clockText(seconds);
        timerText.classList.toggle('urgent', seconds <= 60);
      },

      setGravity: function (direction) {
        gravityText.textContent = direction > 0 ? 'Gravity: down' : 'Gravity: up';
        gravityText.classList.toggle('flipped', direction < 0);
      },

      setSlot: function (index) {
        for (var s = 0; s < slotNodes.length; s++) {
          slotNodes[s].classList.toggle('active', s === index);
        }
      },

      /* angle: radians away from straight ahead, positive to the right. */
      setCompass: function (angle, distance) {
        needle.style.transform = 'rotate(' + angle + 'rad)';
        compassDist.textContent = Math.round(distance) + ' m';
      },

      hideCompass: function () {
        compass.classList.remove('visible');
      },

      setWinStats: function (secondsLeft, flips) {
        winStats.textContent = clockText(secondsLeft) + ' left on the clock  \u00b7  ' + flipText(flips);
      },

      setLoseStats: function (collected, flips) {
        loseStats.textContent = collected + '/' + C.SHARD_TOTAL + ' Sun Shards gathered  \u00b7  ' + flipText(flips);
      },

      setLost: function (reason) {
        loseReason.textContent = reason;
      }
    };
  };
})();
