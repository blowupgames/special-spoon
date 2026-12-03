'use strict';
// ---------------------------------------------------------------------------
// Special Spoon - level data.
//
// Levels are built with a tiny builder so they're easy to tweak. Grid legend:
//   #  ground            =  one-way platform     x  crumbling block
//   ^  spikes            ~  deadly goo           T  spring
//   S  start             C  checkpoint           E  exit (soup pot)
//   o  spoon             G  golden spoon (3/lvl) h  heart
//   i  sign (text in signs[])
//   g  green slime       b  blue hopper          r  red slime (2 hits)
//   k  spiky slime       f  flying slime         B  Slime King
//   M  platform moving sideways (3 wide, 3 tiles of travel)
//   V  platform moving up (3 wide, 5 tiles of travel)
//
// Jump reach for reference: ~3.5 tiles up, ~4 tile gaps at full speed.
// ---------------------------------------------------------------------------

function makeBuilder(w, h) {
  const rows = Array.from({ length: h }, () => Array(w).fill(' '));
  const signs = [];
  const set = (x, y, c) => { if (x >= 0 && x < w && y >= 0 && y < h) rows[y][x] = c; };
  return {
    w, h, rows, signs,
    // ground: columns x0..x1 filled from row `top` to the bottom
    g(x0, x1, top, c = '#') { for (let x = x0; x <= x1; x++) for (let y = top; y < h; y++) set(x, y, c); },
    // solid box between rows y0..y1
    box(x0, x1, y0, y1, c = '#') { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) set(x, y, c); },
    goo(x0, x1, top) { for (let x = x0; x <= x1; x++) for (let y = top; y < h; y++) if (rows[y][x] === ' ') set(x, y, '~'); },
    s(x, y, str) { for (let i = 0; i < str.length; i++) if (str[i] !== ' ') set(x + i, y, str[i]); },
    p(x, y, n) { for (let i = 0; i < n; i++) set(x + i, y, '='); },
    sign(x, y, text, touch) { set(x, y, 'i'); signs.push({ x, y, text, touch }); },
    done() { return { w, h, grid: rows.map((r) => r.join('')), signs }; },
  };
}

const WORLDS = [
  { name: 'Spoonmeadow', music: 'w1', theme: 'day' },
  { name: 'Sunset Cliffs', music: 'w2', theme: 'sunset' },
  { name: 'Night of Slime', music: 'w3', theme: 'night' },
];

const LEVELS = [
  // ------------------------------------------------------------------ 1-1
  {
    id: '1-1', world: 0, name: 'First Steps',
    build() {
      const L = makeBuilder(160, 17);
      L.g(0, 24, 14); L.s(2, 13, 'S');
      L.sign(5, 13, 'Run with ARROWS or A/D. Jump with SPACE, Z or W. Hold jump to go higher!', 'Run with the arrow buttons. Tap JUMP to jump, hold it to go higher!');
      L.s(8, 12, 'o o o');
      L.g(25, 34, 13);
      L.sign(23, 13, 'Jump on slimes to squish them!');
      L.s(30, 12, 'g'); L.s(27, 10, 'o o o');
      // gap 35-37
      L.g(38, 52, 14);
      L.sign(39, 13, 'Press X, J or SHIFT to throw a spoon. Golden spoons are hidden in every level - find all three!', 'Tap THROW to throw a spoon. Golden spoons are hidden in every level - find all three!');
      L.p(41, 11, 5); L.s(41, 10, 'ooooo'); L.s(43, 7, 'G');
      L.s(53, 11, 'o  o'); L.s(54, 10, 'oo');
      L.g(57, 80, 14); L.s(58, 13, 'C');
      L.g(63, 64, 12); L.g(65, 66, 11); L.s(65, 10, 'oo');
      L.s(71, 13, 'g'); L.s(77, 13, 'g');
      L.g(81, 95, 14); L.sign(82, 13, 'Watch out for spikes!');
      L.s(85, 13, '^^^'); L.p(84, 11, 5); L.s(84, 10, 'o o o');
      L.g(96, 99, 12); L.g(100, 110, 10);
      L.s(105, 9, 'g'); L.s(106, 6, 'G'); L.s(101, 9, 'o');
      L.g(111, 130, 14); L.s(114, 13, 'h'); L.s(112, 12, '  o o o o');
      L.p(118, 11, 3); L.p(123, 8, 3); L.s(124, 5, 'G');
      L.s(127, 13, 'g');
      // gap 131-133
      L.g(134, 159, 14); L.s(140, 13, 'g'); L.s(144, 12, 'o o o');
      L.s(152, 13, 'E');
      return L.done();
    },
  },
  // ------------------------------------------------------------------ 1-2
  {
    id: '1-2', world: 0, name: 'Hopper Hills',
    build() {
      const L = makeBuilder(170, 17);
      L.g(0, 30, 14); L.s(2, 13, 'S');
      L.sign(5, 13, 'Blue slimes hop toward you. Time your jumps!');
      L.s(18, 11, 'o o o'); L.s(24, 13, 'b');
      L.g(34, 44, 12); L.s(40, 11, 'b'); L.s(36, 9, 'o o o');
      L.sign(43, 11, 'Springs launch you sky-high!');
      L.g(45, 60, 14); L.s(46, 13, 'T');
      L.p(47, 6, 6); L.s(47, 5, 'oo oo'); L.s(51, 4, 'G');
      L.s(53, 13, 'g');
      L.sign(57, 13, 'Ride moving platforms across big gaps.');
      L.s(61, 12, 'M'); L.s(62, 10, 'o o o');
      L.g(67, 85, 14); L.s(68, 13, 'C');
      L.s(75, 13, 'g'); L.s(81, 13, 'b');
      L.p(72, 11, 3); L.p(77, 8, 3); L.s(77, 7, 'ooo');
      L.g(86, 90, 11); L.s(88, 7, 'G');
      L.s(91, 9, 'o o');
      L.g(95, 110, 12); L.s(98, 11, '^^'); L.s(103, 11, 'b'); L.s(108, 11, 'b');
      L.g(111, 125, 14); L.s(116, 12, 'V'); L.s(113, 12, 'oo');
      L.p(120, 7, 4); L.s(121, 5, 'G');
      L.g(126, 150, 14); L.s(135, 13, 'g'); L.s(141, 13, 'b'); L.s(130, 12, 'o o o o');
      L.g(154, 169, 14); L.s(156, 13, 'h'); L.s(163, 13, 'E');
      return L.done();
    },
  },
  // ------------------------------------------------------------------ 1-3
  {
    id: '1-3', world: 0, name: 'Crumbly Crossing',
    build() {
      const L = makeBuilder(180, 17);
      L.g(0, 12, 14); L.s(2, 13, 'S');
      L.sign(6, 13, 'Cracked blocks crumble when you stand on them. Keep moving!');
      L.s(13, 14, 'xxxxxxxxxxxx'); L.s(14, 11, 'o o o o o');
      L.g(25, 40, 14); L.s(30, 13, 'g'); L.s(36, 13, 'g'); L.s(27, 11, 'o o o o o');
      L.g(41, 60, 15); L.s(41, 14, '^'.repeat(20));
      L.p(43, 11, 3); L.p(48, 10, 3); L.p(53, 11, 3);
      L.s(44, 9, 'o'); L.s(49, 8, 'o'); L.s(54, 9, 'o'); L.s(58, 10, 'o');
      L.g(61, 75, 14); L.s(62, 13, 'C'); L.s(70, 13, 'b');
      L.g(76, 79, 12); L.g(80, 83, 10); L.g(84, 95, 8);
      L.s(88, 7, 'g'); L.s(90, 4, 'G'); L.s(92, 6, 'o o');
      L.g(96, 100, 14);
      L.goo(101, 118, 15);
      L.s(103, 13, 'xxx'); L.s(108, 12, 'xxx'); L.s(113, 13, 'xxx');
      L.s(108, 9, 'G'); L.s(104, 11, 'o'); L.s(114, 11, 'o');
      L.g(119, 140, 14); L.s(120, 13, 'C'); L.s(124, 13, 'g');
      L.s(130, 13, 'T'); L.p(128, 5, 5); L.s(130, 3, 'G'); L.s(128, 4, 'o   o');
      L.s(136, 13, 'b');
      L.g(145, 179, 14); L.s(155, 13, 'b'); L.s(160, 13, 'g'); L.s(166, 12, 'o o o');
      L.s(142, 11, 'oo');
      L.s(172, 13, 'E');
      return L.done();
    },
  },
  // ------------------------------------------------------------------ 2-1
  {
    id: '2-1', world: 1, name: 'Sunset Steps',
    build() {
      const L = makeBuilder(170, 17);
      L.g(0, 20, 14); L.s(2, 13, 'S');
      L.sign(5, 13, 'Red slimes are tough. It takes two hits to pop them!');
      L.s(14, 13, 'r'); L.s(10, 11, 'o o o');
      L.g(21, 26, 12); L.g(27, 32, 10); L.s(29, 9, 'o');
      L.s(33, 7, 'o  o'); L.s(34, 6, 'oo');
      L.g(37, 50, 11); L.s(44, 10, 'r'); L.s(40, 8, 'o o o');
      L.g(51, 70, 14); L.s(52, 13, 'C');
      L.sign(54, 13, 'Purple slimes fly. Bop them from above, or bounce off them!');
      L.s(58, 10, 'f'); L.s(63, 13, 'g');
      L.p(64, 11, 4); L.s(65, 8, 'G');
      L.s(72, 9, 'f');
      L.g(75, 95, 14); L.s(80, 13, 'r'); L.s(84, 13, '^^'); L.s(90, 13, 'r');
      L.s(83, 10, 'o o o');
      L.g(96, 100, 11); L.p(101, 8, 3); L.p(106, 6, 3); L.s(107, 4, 'G');
      L.g(101, 120, 14); L.s(110, 13, 'g'); L.s(115, 13, 'b');
      L.s(122, 12, 'M'); L.s(123, 10, 'o o o');
      L.g(129, 145, 14); L.s(130, 13, 'C'); L.s(136, 10, 'f'); L.s(140, 13, 'r');
      L.g(146, 150, 12); L.s(148, 11, 'h');
      L.s(152, 8, 'G');
      L.g(155, 169, 14); L.s(158, 13, 'g'); L.s(164, 13, 'E');
      return L.done();
    },
  },
  // ------------------------------------------------------------------ 2-2
  {
    id: '2-2', world: 1, name: 'Spike Gulch',
    build() {
      const L = makeBuilder(180, 17);
      L.g(0, 18, 14); L.s(2, 13, 'S');
      L.sign(5, 13, "Spiky slimes can't be stomped. Throw spoons at them instead!");
      L.s(13, 13, 'k');
      L.g(19, 30, 14); L.s(21, 13, '^^^'); L.s(26, 13, '^^^'); L.s(21, 10, 'ooo  ooo');
      L.g(31, 44, 12); L.s(38, 11, 'k'); L.s(34, 9, 'o o o o');
      L.g(45, 61, 16); L.s(45, 15, '^'.repeat(17));
      L.s(46, 12, 'xx'); L.s(50, 11, 'xx'); L.s(54, 11, 'xx'); L.s(58, 12, 'xx');
      L.s(52, 8, 'G'); L.s(56, 7, 'f');
      L.g(62, 80, 14); L.s(64, 13, 'C'); L.s(70, 13, 'r'); L.s(76, 13, 'k');
      L.g(81, 84, 11); L.g(85, 88, 8); L.s(86, 7, 'o');
      L.g(89, 110, 14); L.s(92, 13, '^'.repeat(14));
      L.p(90, 10, 4); L.p(96, 9, 4); L.p(102, 10, 4);
      L.s(97, 7, 'G'); L.s(100, 6, 'f'); L.s(91, 9, 'oo'); L.s(103, 9, 'oo');
      L.g(111, 130, 14); L.s(112, 13, 'C'); L.s(116, 13, 'k'); L.s(122, 13, 'r'); L.s(127, 13, 'g');
      L.g(131, 136, 12); L.g(137, 142, 10); L.s(140, 9, 'k');
      L.s(144, 7, 'G');
      L.g(147, 179, 14); L.s(150, 13, 'h'); L.s(156, 13, 'k'); L.s(163, 13, 'r');
      L.s(158, 10, 'o o o o');
      L.s(172, 13, 'E');
      return L.done();
    },
  },
  // ------------------------------------------------------------------ 2-3
  {
    id: '2-3', world: 1, name: 'Cliffside Climb',
    build() {
      const L = makeBuilder(40, 64);
      L.box(0, 0, 0, 63); L.box(39, 39, 0, 63);
      L.g(0, 39, 62); L.s(3, 61, 'S');
      L.sign(6, 61, 'Climb to the top of the cliff! Hold DOWN and press JUMP to drop through thin ledges.', 'Climb to the top of the cliff! Hold the down button and tap JUMP to drop through thin ledges.');
      L.s(14, 61, 'g'); L.s(24, 61, 'r');
      L.p(8, 59, 5); L.s(9, 58, 'o o');
      L.p(15, 56, 5); L.s(16, 55, 'o o');
      L.p(22, 53, 6); L.s(25, 52, 'r');
      L.p(30, 50, 5); L.s(32, 49, 'o');
      L.p(24, 47, 4); L.s(25, 46, 'oo');
      L.p(17, 44, 4); L.s(18, 43, 'g'); L.s(12, 42, 'f');
      L.p(9, 41, 5); L.s(10, 40, 'C');
      L.box(2, 6, 38, 39); L.s(3, 37, 'T'); L.s(5, 37, 'h');
      L.p(1, 30, 6); L.s(3, 27, 'G'); L.s(1, 29, 'o o');
      L.s(9, 30, 'V'); L.s(10, 27, 'o');
      L.box(14, 22, 25, 26); L.s(18, 24, 'k'); L.s(15, 23, 'o o o');
      L.s(25, 23, 'xxx'); L.s(30, 21, 'xxx');
      L.p(35, 19, 4); L.s(36, 16, 'G');
      L.p(28, 16, 4); L.s(24, 14, 'f'); L.s(29, 15, 'oo');
      L.p(21, 13, 4); L.s(22, 12, 'C');
      L.p(28, 10, 3); L.p(33, 7, 3); L.s(34, 5, 'G');
      L.p(14, 10, 4); L.s(15, 9, 'oo');
      L.box(4, 10, 7, 8); L.s(6, 6, 'E'); L.s(9, 6, 'o');
      return L.done();
    },
  },
  // ------------------------------------------------------------------ 3-1
  {
    id: '3-1', world: 2, name: 'Moonlit Marsh',
    build() {
      const L = makeBuilder(180, 17);
      L.g(0, 15, 14); L.s(2, 13, 'S');
      L.sign(5, 13, 'Green goo is deadly. Mind your step!');
      L.goo(16, 22, 15); L.s(17, 13, 'M'); L.s(18, 11, 'o o');
      L.g(23, 40, 14); L.s(28, 13, 'b'); L.s(35, 13, 'g'); L.s(31, 11, 'o o o');
      L.goo(41, 46, 15); L.s(43, 13, 'xx');
      L.g(47, 60, 14); L.s(48, 13, 'C'); L.s(55, 10, 'f'); L.s(58, 13, 'r');
      L.g(61, 64, 12);
      L.goo(65, 80, 15);
      L.p(67, 10, 3); L.s(71, 10, 'M'); L.p(79, 10, 3);
      L.s(72, 6, 'G'); L.s(75, 7, 'f'); L.s(67, 9, 'ooo'); L.s(79, 9, 'ooo');
      L.g(82, 100, 14); L.s(88, 13, 'k'); L.s(94, 13, 'b');
      L.g(101, 104, 11);
      L.goo(105, 124, 15);
      L.p(107, 10, 3); L.p(112, 8, 3); L.p(117, 10, 3); L.p(122, 12, 3);
      L.s(110, 6, 'f'); L.s(120, 7, 'f'); L.s(114, 5, 'G'); L.s(108, 9, 'oo'); L.s(118, 9, 'oo');
      L.g(125, 140, 14); L.s(126, 13, 'C'); L.s(132, 13, 'r'); L.s(137, 13, 'k');
      L.g(141, 145, 12); L.s(143, 11, 'h');
      L.goo(146, 155, 15); L.s(147, 11, 'M');
      L.g(156, 179, 14); L.s(163, 13, 'T'); L.s(163, 5, 'G');
      L.s(168, 13, 'b'); L.s(158, 12, 'o o');
      L.s(174, 13, 'E');
      return L.done();
    },
  },
  // ------------------------------------------------------------------ 3-2
  {
    id: '3-2', world: 2, name: 'Slime Castle',
    build() {
      const L = makeBuilder(190, 17);
      L.g(0, 14, 14); L.s(2, 13, 'S');
      L.sign(4, 13, 'The Slime King lives just past this castle. Show them what a spoon can do!');
      L.g(15, 40, 14); L.box(15, 40, 2, 5);
      L.s(20, 13, 'r'); L.s(26, 13, 'k'); L.s(29, 13, '^^'); L.s(34, 13, 'g');
      L.s(17, 10, 'o o o'); L.s(36, 10, 'o o');
      L.g(41, 44, 11); L.g(45, 48, 8);
      L.goo(49, 57, 15);
      L.s(50, 8, 'xxx'); L.s(54, 8, 'xxx'); L.s(53, 4, 'G');
      L.g(58, 75, 10); L.s(59, 9, 'C'); L.s(65, 9, 'r'); L.s(70, 9, 'b');
      L.g(76, 100, 14); L.s(80, 13, 'k'); L.s(86, 13, 'k'); L.s(92, 13, 'r');
      L.s(84, 9, 'f'); L.s(96, 9, 'f'); L.s(89, 12, 'h');
      L.g(101, 104, 14); L.s(105, 13, 'V');
      L.g(108, 111, 6); L.s(110, 3, 'G');
      L.g(112, 135, 14); L.s(113, 13, 'C'); L.s(118, 13, '^^^^^');
      L.p(117, 10, 5); L.s(117, 9, 'o o o');
      L.s(124, 13, 'r'); L.s(130, 13, 'k');
      L.goo(136, 159, 15);
      L.s(137, 12, 'M'); L.p(145, 11, 2); L.s(148, 12, 'M'); L.p(156, 10, 2);
      L.s(146, 7, 'G'); L.s(150, 8, 'f');
      L.g(160, 189, 14); L.s(162, 13, 'h'); L.s(165, 13, 'b'); L.s(170, 13, 'r'); L.s(175, 13, 'k');
      L.s(166, 10, 'o o o o');
      L.s(184, 13, 'E');
      return L.done();
    },
  },
  // ------------------------------------------------------------------ 3-3
  {
    id: '3-3', world: 2, name: 'Throne of Slime', boss: true,
    build() {
      const L = makeBuilder(30, 17);
      L.box(0, 0, 0, 16); L.box(29, 29, 0, 16);
      L.g(0, 29, 14); L.s(4, 13, 'S');
      L.p(4, 10, 4); L.p(22, 10, 4);
      L.s(19, 13, 'B');
      return L.done();
    },
  },
];
