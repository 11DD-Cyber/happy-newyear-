const canvas = document.querySelector('#map');
const ctx = canvas.getContext('2d');
const width = canvas.width;
const height = canvas.height;
const backdrop = document.createElement('canvas');
backdrop.width = width;
backdrop.height = height;
const art = backdrop.getContext('2d');
const bears = [
  { x: 173, y: 185, facing: 1, row: 0, strut: 0, element: document.querySelector('#bear-0') },
  { x: 211, y: 179, facing: -1, row: 0, strut: 0, element: document.querySelector('#bear-1') },
];
const places = [
  { x: 192, y: 110, label: '钟楼', text: '零点时，烟花会从钟楼后面升起来。' },
  { x: 76, y: 143, label: '默契大挑战', href: '/' },
  { x: 307, y: 143, label: '投喂摊', text: '一只熊丢饺子，一只熊拖盘子接。这个摊位现在可以逛到门口。' },
  { x: 302, y: 200, label: '娃娃机', text: '一只熊移夹子，一只熊按下爪。这个摊位现在可以逛到门口。' },
];
const buildings = [
  { x: 173, y: 41, w: 38, h: 59 },
  { x: 44, y: 94, w: 64, h: 40 },
  { x: 275, y: 94, w: 64, h: 40 },
  { x: 277, y: 161, w: 51, h: 33 },
  { x: 43, y: 167, w: 56, h: 23 },
];
const hint = document.querySelector('#hint');
const switchBear = document.querySelector('#switch');
const visit = document.querySelector('#visit');
const dialog = document.querySelector('#stall');
const directions = new Set();
const pointerDirections = new Map();
let selected = 0;
let nearby = null;
let previous = performance.now();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function rect(x, y, w, h, color) {
  art.fillStyle = color;
  art.fillRect(x, y, w, h);
}

function lantern(x, y) {
  rect(x + 3, y - 5, 1, 6, '#76556c');
  rect(x + 1, y, 5, 1, '#ffb067');
  rect(x, y + 1, 7, 5, '#e95d69');
  rect(x + 1, y + 1, 2, 4, '#ffad73');
  rect(x + 1, y + 6, 5, 1, '#a73b59');
  rect(x + 3, y + 7, 1, 2, '#ffcb78');
}

function tree(x, y, size = 1) {
  rect(x + 7 * size, y + 17 * size, 3 * size, 5 * size, '#714c60');
  [[6, 0, 5, 4], [4, 4, 9, 4], [2, 8, 13, 5], [0, 13, 17, 5]].forEach(([a, b, w, h], i) => {
    rect(x + a * size, y + b * size, w * size, h * size, i % 2 ? '#295653' : '#347064');
    rect(x + (a + 1) * size, y + b * size, Math.max(2, w - 4) * size, size, '#8da2ab');
  });
}

function outlineRoad(x, y, w, h) {
  rect(x - 2, y - 2, w + 4, h + 4, '#494064');
  rect(x, y, w, h, '#63526d');
  for (let j = 0; j < h; j += 7) {
    for (let i = (j % 2) * -6; i < w; i += 12) {
      const left = Math.max(0, i);
      const length = Math.min(i + 11, w) - left;
      if (length > 0) rect(x + left, y + j, length, Math.min(5, h - j), (j + i) % 3 === 0 ? '#78617a' : '#6c5776');
    }
  }
}

function stall(x, y, w, palette, prop) {
  const [roof, roofLight, trim, panel] = palette;
  rect(x - 3, y + 34, w + 9, 9, '#25233e');
  rect(x + 3, y + 12, w - 6, 29, '#302440');
  rect(x + 6, y + 14, w - 12, 24, panel);
  rect(x + 8, y + 19, w - 16, 13, '#ffbf78');
  rect(x + 10, y + 20, w - 20, 11, '#6c4461');
  rect(x + 5, y + 32, w - 10, 4, trim);
  rect(x + 8, y + 36, 4, 6, '#553446');
  rect(x + w - 12, y + 36, 4, 6, '#553446');
  rect(x + 8, y, w - 16, 3, roofLight);
  rect(x + 4, y + 3, w - 8, 3, roof);
  rect(x, y + 6, w, 9, roof);
  for (let i = 0; i < w; i += 8) rect(x + i, y + 8, 4, 6, roofLight);
  rect(x, y + 14, w, 3, trim);
  lantern(x + 2, y + 20);
  lantern(x + w - 9, y + 20);
  for (let i = 0; i < 3; i++) {
    rect(x + w / 2 - 12 + i * 8, y + 25, 5, 4, prop);
    rect(x + w / 2 - 11 + i * 8, y + 24, 3, 1, '#ffe4a1');
  }
}

function drawPlaza() {
  rect(0, 0, width, height, '#272749');
  rect(0, 0, width, 48, '#222441');
  rect(0, 42, width, 5, '#343252');
  for (let index = 0; index < 95; index++) {
    const x = (index * 79 + 29) % width;
    const y = (index * 37 + 5) % height;
    rect(x, y, 1 + index % 3, 1, index % 3 ? '#424367' : '#9286a6');
  }
  outlineRoad(15, 145, 353, 25);
  outlineRoad(135, 105, 114, 131);
  outlineRoad(247, 196, 117, 20);
  for (const x of [13, 29, 112, 130, 238, 254, 342, 360]) {
    tree(x, x % 3 === 0 ? 54 : 69);
    if (x < 35 || x > 341) tree(x, 182);
  }
  for (const x of [8, 113, 257, 368]) {
    rect(x + 4, 135, 1, 24, '#785773');
    rect(x + 4, 135, 8, 1, '#9a7183');
    lantern(x + 8, 136);
  }
  for (let x = 26; x <= 358; x += 19) {
    const y = 35 + Math.round(8 * Math.sin((x - 26) * Math.PI / 85) ** 2);
    rect(x - 2, y - 1, 20, 1, '#64415c');
    lantern(x, y);
  }
  rect(164, 95, 56, 12, '#282440');
  rect(169, 90, 46, 11, '#7e516a');
  rect(173, 52, 38, 42, '#82546e');
  rect(179, 52, 26, 42, '#a46a76');
  rect(184, 83, 16, 17, '#492e50');
  rect(188, 87, 8, 13, '#ffae64');
  rect(174, 51, 36, 3, '#f7ad78');
  rect(170, 47, 44, 5, '#a64467');
  rect(176, 43, 32, 4, '#cf5b78');
  rect(182, 39, 20, 4, '#ec7c84');
  rect(188, 34, 8, 5, '#ffba80');
  rect(183, 60, 18, 15, '#4c3658');
  rect(186, 57, 12, 21, '#4c3658');
  rect(186, 60, 12, 15, '#ffdf9e');
  rect(184, 63, 16, 9, '#ffdf9e');
  rect(191, 62, 1, 6, '#714364');
  rect(191, 67, 5, 1, '#714364');
  stall(44, 93, 64, ['#aa466e', '#ee788a', '#ffb078', '#794568'], '#f5a9bf');
  stall(275, 93, 64, ['#b94f62', '#f28f74', '#ffd088', '#91535e'], '#ffd89c');
  stall(277, 160, 51, ['#5e668d', '#92adbc', '#e8a6aa', '#586282'], '#b7ceea');
  rect(42, 179, 59, 13, '#322944');
  rect(43, 172, 56, 9, '#895d70');
  rect(40, 173, 62, 2, '#c78483');
  for (const x of [51, 67, 84]) {
    rect(x, 167, 10, 6, '#b3566b');
    rect(x + 4, 167, 2, 6, '#ffe0a1');
  }
  for (const x of [124, 258]) {
    rect(x, 188, 6, 13, '#8b5770');
    rect(x + 1, 190, 1, 12, '#ffd18b');
    lantern(x, 180);
  }
  rect(184, 215, 16, 2, '#c19b95');
  rect(180, 218, 24, 2, '#a57c89');
}

function snow(now) {
  for (let index = 0; index < 35; index++) {
    const x = (index * 101 + now * (.003 + index % 4 * .001)) % width;
    const y = (index * 73 + now * (.009 + index % 5 * .002)) % height;
    ctx.fillStyle = index % 5 === 0 ? '#fff3dbb3' : '#d4c9d566';
    ctx.fillRect(Math.floor(x), Math.floor(y), index % 5 === 0 ? 2 : 1, 1);
  }
}

function free(x, y) {
  return x > 10 && x < width - 10 && y > 43 && y < height - 8
    && !buildings.some(box => x > box.x - 4 && x < box.x + box.w + 4 && y > box.y && y < box.y + box.h);
}

function move(now) {
  const dt = Math.min((now - previous) / 1000, .04);
  previous = now;
  const held = new Set([...directions, ...pointerDirections.values()]);
  const dx = Number(held.has('right')) - Number(held.has('left'));
  const dy = Number(held.has('down')) - Number(held.has('up'));
  const current = bears[selected];
  const step = 67 * dt / (dx && dy ? Math.SQRT2 : 1);
  const beforeX = current.x;
  const beforeY = current.y;
  if (!dialog.open) {
    if (free(current.x + dx * step, current.y)) current.x += dx * step;
    if (free(current.x, current.y + dy * step)) current.y += dy * step;
    if (dx) {
      current.facing = dx;
      current.row = 1;
    } else if (dy) {
      current.row = dy < 0 ? 2 : 0;
      current.facing = 1;
    }
  }
  const distance = Math.hypot(current.x - beforeX, current.y - beforeY);
  current.strut = distance > 0 ? current.strut + distance : 0;
  bears.forEach((bear, index) => {
    const frame = index === selected && !reducedMotion.matches ? Math.floor(bear.strut / 5) % 6 : 0;
    bear.element.style.left = bear.x / width * 100 + '%';
    bear.element.style.top = bear.y / height * 100 + '%';
    bear.element.style.zIndex = 3 + Math.round(bear.y);
    bear.element.style.setProperty('--row', bear.row * 50 + '%');
    bear.element.style.setProperty('--facing', bear.facing);
    bear.element.style.setProperty('--frame', frame * 20 + '%');
    bear.element.classList.toggle('active', index === selected);
  });
  const found = places.find(place => Math.hypot(place.x - current.x, place.y - current.y) < 27);
  if (nearby !== found) {
    nearby = found;
    visit.disabled = !found;
    visit.textContent = found ? '查看' + found.label : '靠近摊位';
    hint.textContent = found ? '已到' + found.label + '。按空格或点按钮查看。' : '方向键或 WASD 走路，靠近摊位后按空格。';
  }
  ctx.drawImage(backdrop, 0, 0);
  if (!reducedMotion.matches) snow(now);
  requestAnimationFrame(move);
}

const keys = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right' };
document.addEventListener('keydown', event => {
  if (dialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = keys[event.key];
  if (direction) {
    event.preventDefault();
    directions.add(direction);
  } else if (event.code === 'Space' && (event.target === document.body || event.target === canvas)) {
    event.preventDefault();
    visit.click();
  }
});
document.addEventListener('keyup', event => directions.delete(keys[event.key]));
window.addEventListener('blur', () => { directions.clear(); pointerDirections.clear(); });
document.querySelectorAll('[data-direction]').forEach(button => {
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    pointerDirections.set(event.pointerId, button.dataset.direction);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => pointerDirections.delete(event.pointerId));
  }
});
switchBear.addEventListener('click', () => {
  selected = 1 - selected;
  switchBear.textContent = selected === 0 ? '切换到布布' : '切换到一二';
});
visit.addEventListener('click', () => {
  if (!nearby) return;
  if (nearby.href) { location.href = nearby.href; return; }
  document.querySelector('#stall-title').textContent = nearby.label;
  document.querySelector('#stall-text').textContent = nearby.text;
  dialog.showModal();
});
document.querySelector('#close').addEventListener('click', () => dialog.close());
drawPlaza();
requestAnimationFrame(move);
