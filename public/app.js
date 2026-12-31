const avatars = ['/images/yier.jpg', '/images/bubu.jpg'];
const names = ['一二', '布布'];
const screen = document.querySelector('#screen');
const status = document.querySelector('#status');
const home = document.querySelector('#home');
const countdown = document.querySelector('#countdown');
const countdownTitle = document.querySelector('#countdown-title');
const countdownTime = document.querySelector('#countdown-time');
const countdownZone = document.querySelector('#countdown-zone');
const midnightDialog = document.querySelector('#midnight');
const storedRoom = 'new-year-room';
const query = new URLSearchParams(location.search);
const roomCode = /^\d{6}$/.test(query.get('room') ?? '') ? query.get('room') : '';
let session = null;
let game = null;
let busy = false;
let timer;
let actionVersion = 0;
let rendered = '';
let clockOffset = Date.now() - performance.now();
let watchedMidnight = '';
let previousRemaining = null;
const celebrations = new Set();

try {
  const saved = JSON.parse(localStorage.getItem(storedRoom));
  if (saved && (!roomCode || roomCode === saved.code)) session = saved;
} catch {
  // A fresh session can start even if local storage is unavailable.
}

function keepSession(value) {
  session = value;
  try {
    if (value) localStorage.setItem(storedRoom, JSON.stringify(value));
    else localStorage.removeItem(storedRoom);
  } catch {
    // The current tab can still play with its in-memory session.
  }
}

async function request(path, body) {
  const start = performance.now();
  const headers = {};
  if (session) headers.Authorization = 'Bearer ' + session.token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST', headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(6500),
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
  const serverTime = (data.state ?? data).serverTime;
  if (Number.isFinite(serverTime)) clockOffset = serverTime - (start + performance.now()) / 2;
  return data;
}

function portrait(value, className = '') {
  return `<img class="${className}" src="${avatars[value]}" alt="">`;
}

function pair() {
  return `<div class="festival-pair" aria-hidden="true"><img src="/images/yier-festive.gif" alt=""><span>✦</span><img src="/images/bubu-festive.gif" alt=""></div>`;
}

function updateCountdown() {
  countdown.hidden = !game?.midnight;
  if (countdown.hidden) return;
  const key = `${game.code}:${game.midnight}`;
  if (key !== watchedMidnight) {
    watchedMidnight = key;
    previousRemaining = null;
    const zoneName = new Intl.DateTimeFormat('zh-CN', { timeZone: game.timeZone, timeZoneName: 'short' })
      .formatToParts(game.midnight).find(part => part.type === 'timeZoneName')?.value;
    countdownZone.textContent = '房主当地零点 · ' + (zoneName ?? game.timeZone);
  }

  const remaining = game.midnight - (clockOffset + performance.now());
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds / 3600) % 24;
  const minutes = Math.floor(seconds / 60) % 60;
  const clock = [hours, minutes, seconds % 60].map(value => String(value).padStart(2, '0')).join(':');
  const display = (days ? days + ' 天 ' : '') + clock;
  const label = remaining > 0 ? '跨年倒计时' : '新年快乐';
  if (countdownTime.textContent !== display) countdownTime.textContent = display;
  if (countdownTitle.textContent !== label) countdownTitle.textContent = label;
  countdown.classList.toggle('final-seconds', seconds > 0 && seconds <= 10);
  const justReachedMidnight = remaining <= 0 && (previousRemaining > 0 || remaining >= -120_000);
  if (justReachedMidnight && !celebrations.has(key)) {
    celebrations.add(key);
    showFireworks();
  }
  previousRemaining = remaining;
}

function showFireworks() {
  if (midnightDialog.open) return;
  const field = midnightDialog.querySelector('.fireworks');
  const bursts = [
    [22, 26, '#ffc680', 0], [78, 21, '#ffa6cb', 0.25],
    [14, 65, '#a99cff', 0.55], [86, 62, '#ffdd97', 0.8],
    [47, 15, '#c9bcff', 1.1],
  ];
  field.replaceChildren(...bursts.map(([x, y, color, delay]) => {
    const burst = document.createElement('div');
    burst.className = 'burst';
    burst.style.cssText = `left:${x}%;top:${y}%;--spark:${color};--launch:${delay}s`;
    for (let index = 0; index < 12; index++) {
      const spark = document.createElement('i');
      const angle = index * Math.PI / 6;
      spark.style.setProperty('--x', Math.cos(angle).toFixed(3));
      spark.style.setProperty('--y', Math.sin(angle).toFixed(3));
      burst.append(spark);
    }
    return burst;
  }));
  midnightDialog.showModal();
}

function render() {
  updateCountdown();
  const view = JSON.stringify({ game, busy }, (key, value) => key === 'serverTime' ? undefined : value);
  if (view === rendered) return;
  rendered = view;
  home.hidden = !game;
  if (!game) {
    screen.innerHTML = `<div class="intro">${pair()}<h1>隔着屏幕<br><em>也有默契</em></h1><p>20 道题，看看你们会指向哪只熊。</p>
      <button id="create" class="primary" ${busy ? 'disabled' : ''}>创建双人房间</button>
      <form id="join" class="join"><label class="sr-only" for="code">六位房间码</label><input id="code" name="code" inputmode="numeric" autocomplete="off" minlength="6" maxlength="6" pattern="[0-9]{6}" placeholder="输入六位房间码" required value="${roomCode}"><button ${busy ? 'disabled' : ''}>加入</button></form>
      <a class="plaza-link" href="/plaza">去像素广场逛逛 ↗</a></div>`;
    return;
  }
  if (!game.joined) {
    const invite = new URL('/', location.href);
    invite.searchParams.set('room', game.code);
    screen.innerHTML = `<div class="intro"><img class="waiting-sticker" src="/images/bubu-waiting.gif" alt=""><h1>等另一只熊</h1><p>请对方打开同一个 App，输入房间码。</p>
      <div class="room-code" aria-label="房间码">${game.code}</div>
      <button id="copy" class="primary">复制邀请链接</button>
      <input id="invite" aria-label="邀请链接" hidden readonly value="">
      </div>`;
    screen.querySelector('#invite').value = invite.href;
    return;
  }
  if (game.done) {
    screen.innerHTML = `<div class="intro finale"><img class="waiting-sticker" src="/images/celebration.gif" alt=""><h1>默契出炉</h1><div class="score">${game.score}<small> / ${game.total}</small></div><p>你们有 ${game.score} 题指向了同一只熊。</p>
      ${game.player === 0 ? `<button id="restart" class="primary" ${busy ? 'disabled' : ''}>随机再来一局</button>` : '<p>等房主开启下一局。</p>'}</div>`;
    return;
  }
  const same = game.answers?.[0] === game.answers?.[1];
  const buttons = avatars.map((_, index) => {
    const disabled = busy || game.ownChoice !== null;
    return `<button class="choice ${game.ownChoice === index ? 'selected' : ''}" data-choice="${index}" aria-label="${names[index]}" ${disabled ? 'disabled' : ''}>${portrait(index)}</button>`;
  }).join('');
  const good = same ? '选到了同一只熊！' : '这题各有各的答案。';
  screen.innerHTML = `<div class="progress-line"><span>第 ${game.index + 1} / ${game.total} 题</span><span>默契 ${game.score}</span></div>
    <progress max="${game.total}" value="${game.index + 1}" aria-label="答题进度"></progress>
    <div class="question"><h1>${game.question}</h1>
    ${game.answers
      ? `<div class="picks"><div><span>你选了</span>${portrait(game.answers[game.player])}</div><div><span>对方选了</span>${portrait(game.answers[1 - game.player])}</div></div>
        <div class="reaction ${same ? 'reaction-match' : ''}"><img src="${same ? '/images/match-hug.webp' : '/images/match-reaction.gif'}" alt=""><p>${good}</p></div>
        <button id="next" class="primary" ${busy || game.ready ? 'disabled' : ''}>${game.ready ? '等对方继续…' : game.index + 1 === game.total ? '查看成绩' : '下一题'}</button>`
      : `<div class="choices">${buttons}</div><p class="feedback">${game.ownChoice !== null ? '已锁定，等对方选好就揭晓。' : '点选一只熊。'}</p>`}
    </div>`;
}

function queuePoll() {
  clearTimeout(timer);
  if (!session) return;
  timer = setTimeout(refresh, 850);
}

async function refresh() {
  const active = session;
  const version = actionVersion;
  if (!active || busy) return queuePoll();
  try {
    const data = await request('/api/rooms/' + active.code);
    if (session !== active || version !== actionVersion || busy) return;
    game = data;
    status.textContent = '';
    render();
  } catch (error) {
    if (session !== active || version !== actionVersion) return;
    status.textContent = error.status ? error.message : '连接断开，正在重连…';
    if ([401, 404].includes(error.status)) {
      keepSession(null);
      game = null;
      render();
    }
  } finally {
    queuePoll();
  }
}

async function act(path, body = {}) {
  if (busy) return;
  const codeInput = screen.querySelector('#code')?.value;
  busy = true;
  actionVersion++;
  clearTimeout(timer);
  status.textContent = '';
  render();
  try {
    const data = await request(path, body);
    if (data.token) {
      keepSession({ token: data.token, code: data.state.code });
      const url = new URL(location.href);
      url.searchParams.set('room', data.state.code);
      history.replaceState(null, '', url);
    }
    game = data.state ?? data;
  } catch (error) {
    status.textContent = error.status ? error.message : '连接失败，请重试。';
  } finally {
    busy = false;
    render();
    if (!game && codeInput) screen.querySelector('#code').value = codeInput;
    queuePoll();
  }
}

screen.addEventListener('submit', event => {
  event.preventDefault();
  const code = new FormData(event.target).get('code');
  if (/^\d{6}$/.test(code)) act(`/api/rooms/${code}/join`);
});

screen.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.id === 'create') return act('/api/rooms', { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
  if (button.id === 'copy') {
    const invite = screen.querySelector('#invite');
    try {
      await navigator.clipboard.writeText(invite.value);
      status.textContent = '邀请链接已复制。';
    } catch {
      invite.hidden = false;
      invite.focus();
      invite.select();
      status.textContent = '长按链接复制，或直接分享房间码。';
    }
    return;
  }
  if (!game) return;
  const base = '/api/rooms/' + game.code;
  const current = { round: game.round, index: game.index };
  if (button.dataset.choice !== undefined) return act(base + '/answer', { ...current, choice: Number(button.dataset.choice) });
  if (button.id === 'next') return act(base + '/next', current);
  if (button.id === 'restart') return act(base + '/restart', current);
});

home.addEventListener('click', () => {
  if (busy) return;
  if (!confirm('返回首页后会清除本机的房间记录，确定退出吗？')) return;
  keepSession(null);
  location.replace('/');
});

document.querySelector('#back-to-game').addEventListener('click', () => midnightDialog.close());
setInterval(updateCountdown, 125);
render();
if (session) refresh();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
