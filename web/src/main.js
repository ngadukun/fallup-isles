/* Fallup Isles: boot the renderer, HUD and game loop. */
(function () {
  'use strict';
  var FI = window.FI;
  var canvas = document.getElementById('game');

  function fatal(message) {
    var panel = document.createElement('div');
    panel.className = 'fatal';
    panel.textContent = message;
    document.body.appendChild(panel);
  }

  var renderer;
  try {
    renderer = FI.createRenderer(canvas);
  } catch (e) {
    fatal('Fallup Isles needs WebGL2. Open this page in a desktop Chrome window with hardware acceleration on. (' + e.message + ')');
    return;
  }

  var game = null;
  var hud = FI.createHud({
    onPlay: function () {
      if (game) game.play();
    }
  });
  game = FI.createGame(canvas, renderer, hud);

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.resize(window.innerWidth, window.innerHeight, dpr);
  }

  window.addEventListener('resize', resize, false);
  resize();
})();
