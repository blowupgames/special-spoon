'use strict';
// Special Spoon - boot: load assets, then run a fixed-timestep loop.
(async function boot() {
  const canvas = document.getElementById('game');
  Input.setupTouch(document.body);
  await Assets.load([
    ['hero', 'assets/hero.png'],
    ['block', 'assets/block.png'],
    ['sky', 'assets/sky.jpg'],
    ['mountains', 'assets/mountains.png'],
    ['slime_green', 'assets/slime_green.png'],
    ['slime_blue', 'assets/slime_blue.png'],
    ['slime_red', 'assets/slime_red.png'],
    ['slime_purple', 'assets/slime_purple.png'],
    ['slime_gold', 'assets/slime_gold.png'],
    ['slime_grey', 'assets/slime_grey.png'],
  ]);
  document.getElementById('loading').remove();
  const game = new Game(canvas);
  window.game = game; // handy for debugging from the console

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    acc += Math.min(0.25, (now - last) / 1000);
    last = now;
    let steps = 0;
    if (window.__freeze) acc = 0; // lets automated tests step the game by hand
    while (acc >= STEP && steps < 5) { game.update(); acc -= STEP; steps++; }
    if (steps === 5) acc = 0;
    game.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
