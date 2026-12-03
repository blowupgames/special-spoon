// Rough reachability check for every level: can you get from S to E, and are
// the golden spoons near somewhere you can stand? Uses grid-based jump rules.
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../game/js/levels.js'), 'utf8');
const { LEVELS } = new Function(src + '; return { LEVELS };')();

let bad = 0;
for (const def of LEVELS) {
  const { w, h, grid } = def.build();
  const at = (x, y) => (x < 0 || x >= w ? '#' : y < 0 || y >= h ? ' ' : grid[y][x]);
  const solid = (c) => c === '#' || c === 'x';
  const floor = new Set();
  // moving platforms add standable cells along their path
  const extra = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(x, y);
    if (c === 'M') for (let dx = 0; dx <= 5; dx++) extra.push([x + dx, y - 1]);
    if (c === 'V') for (let dy = 0; dy <= 5; dy++) for (let dx = 0; dx < 3; dx++) extra.push([x + dx, y - 1 - dy]);
  }
  const free = (x, y) => !solid(at(x, y)) && at(x, y) !== '~';
  const stand = (x, y) => free(x, y) && free(x, y - 1) && (solid(at(x, y + 1)) || at(x, y + 1) === '=' || at(x, y + 1) === 'T' || extra.some(([a, b]) => a === x && b === y)) && at(x, y + 1) !== '^' && at(x, y) !== '^';
  let start, exit, goldens = [], boss = false;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = at(x, y);
    if (c === 'S') start = [x, y];
    if (c === 'E') exit = [x, y];
    if (c === 'G') goldens.push([x, y]);
    if (c === 'B') boss = true;
  }
  const key = (x, y) => x + ',' + y;
  const seen = new Set([key(...start)]);
  const q = [start];
  while (q.length) {
    const [x, y] = q.shift();
    const spring = at(x, y) === 'T';
    const up = spring ? 9 : 3;
    for (let dy = -up; dy <= h; dy++) {
      const reach = dy >= 0 ? 5 + Math.floor(dy / 2) : dy >= -2 ? 5 : 4; // dx counts cells, so a 4-tile gap is dx=5
      for (let dx = -reach; dx <= reach; dx++) {
        const nx = x + dx, ny = y + dy;
        if (!stand(nx, ny) || seen.has(key(nx, ny))) continue;
        seen.add(key(nx, ny)); q.push([nx, ny]);
      }
    }
  }
  if (process.env.DBG === def.id) console.log([...seen].join(" "));
  const reachable = [...seen].map((k) => k.split(',').map(Number));
  const near = ([gx, gy]) => reachable.some(([x, y]) => Math.abs(gx - x) <= 3 && gy <= y && y - gy <= (at(x, y) === 'T' ? 9 : 4));
  const problems = [];
  if (!boss) {
    if (!exit) problems.push('no exit');
    else if (!reachable.some(([x, y]) => Math.abs(x - exit[0]) <= 1 && Math.abs(y - exit[1]) <= 1)) problems.push('exit unreachable');
    if (goldens.length !== 3) problems.push(`goldens=${goldens.length}`);
  }
  goldens.forEach((g) => { if (!near(g)) problems.push('golden unreachable at ' + g); });
  console.log(def.id.padEnd(4), `${w}x${h}`.padEnd(7), problems.length ? 'PROBLEMS: ' + problems.join('; ') : 'ok');
  if (problems.length) bad++;
}
process.exit(bad ? 1 : 0);
