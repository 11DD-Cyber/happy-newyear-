import { syncPark } from './park-server.mjs';
import { createServer } from 'node:http';
import { randomInt, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { newYearMidnight } from './midnight.mjs';

const questions = JSON.parse(await readFile(new URL('./questions.json', import.meta.url), 'utf8'));
const rooms = new Map();
const roundSize = 20;
const roomLifetime = 12 * 60 * 60 * 1000;
const staticFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ...['park.js','cabin-quiz.js','plush.js','gltf.js','garden.js','multiplayer.js'].map(name=>['/'+name,[name,'text/javascript; charset=utf-8']]),
  ['/park.glb',['park.glb','model/gltf-binary']],
  ['/ride', ['ride.html', 'text/html; charset=utf-8']],
  ['/ride.js', ['ride.js', 'text/javascript; charset=utf-8']],
  ['/three.js', ['three.js', 'text/javascript; charset=utf-8']],
  ['/plaza', ['plaza.html', 'text/html; charset=utf-8']],
  ['/plaza.css', ['plaza.css', 'text/css; charset=utf-8']],
  ['/plaza.js', ['plaza.js', 'text/javascript; charset=utf-8']],
  ['/images/plaza-yier.png', ['images/plaza-yier.png', 'image/png']],
  ['/images/plaza-bubu.png', ['images/plaza-bubu.png', 'image/png']],
  ['/images/portrait.png', ['images/portrait.png', 'image/png']],
  ['/images/winter.png', ['images/winter.png', 'image/png']],
  ['/sky.js', ['sky.js', 'text/javascript; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/manifest.webmanifest', ['manifest.webmanifest', 'application/manifest+json']],
  ['/sw.js', ['sw.js', 'text/javascript; charset=utf-8']],
  ['/images/yier.jpg', ['images/yier.jpg', 'image/jpeg']],
  ['/images/bubu.jpg', ['images/bubu.jpg', 'image/jpeg']],
  ['/images/yier-festive.gif', ['images/yier-festive.gif', 'image/gif']],
  ['/images/bubu-festive.gif', ['images/bubu-festive.gif', 'image/gif']],
  ['/images/bubu-waiting.gif', ['images/bubu-waiting.gif', 'image/gif']],
  ['/images/celebration.gif', ['images/celebration.gif', 'image/gif']],
  ['/images/celebration-yier.gif', ['images/celebration-yier.gif', 'image/gif']],
  ['/images/match-hug.webp', ['images/match-hug.webp', 'image/webp']],
  ['/images/match-reaction.gif', ['images/match-reaction.gif', 'image/gif']],
  ['/images/icon-192.png', ['images/icon-192.png', 'image/png']],
  ['/images/icon-512.png', ['images/icon-512.png', 'image/png']],
]);

function createRound() {
  const deck = [...questions];
  for (let index = 0; index < roundSize; index++) {
    const other = randomInt(index, deck.length);
    [deck[index], deck[other]] = [deck[other], deck[index]];
  }
  return { id: randomUUID(), questions: deck.slice(0, roundSize), index: 0, answers: [], ready: new Set() };
}

function state(room, player) {
  const round = room.round;
  const answers = round.answers[round.index] ?? [];
  const revealed = answers[0] !== undefined && answers[1] !== undefined;
  return {
    practice: room.practice, launch: room.launch,
    partnerHolding: room.holds[1-player] > Date.now(),
    player, code: room.code, joined: room.tokens.length === 2, round: round.id,
    midnight: room.midnight, timeZone: room.timeZone, serverTime: Date.now(),
    index: round.index, total: roundSize, question: round.questions[round.index],
    ownChoice: answers[player] ?? null, answers: revealed ? answers : null,
    ready: round.ready.has(player),
    score: round.answers.filter(([first, second]) => first !== undefined && first === second).length,
    done: round.index === roundSize,
  };
}

function json(response, status, payload) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(payload));
}

async function readJson(request) {
  let input = '';
  for await (const chunk of request) {
    input += chunk;
    if (input.length > 4096) return {};
  }
  try {
    const data = JSON.parse(input);
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function createRoom(timeZone, practice) {
  let code;
  do { code = String(randomInt(100000, 1000000)); } while (rooms.has(code));
  const now = Date.now();
  const room = { code, practice, holds: [0, 0], launch: 0, tokens: [randomUUID()], round: createRound(), activity: now, ...newYearMidnight(now, timeZone) };
  if (practice) room.tokens.push(randomUUID());
  rooms.set(code, room);
  return room;
}

const server = createServer(async (request, response) => {
  try {
    const path = new URL(request.url, 'http://localhost').pathname;
    const asset = request.method === 'GET' && staticFiles.get(path);
    if (asset) {
      const data = await readFile(new URL('./public/' + asset[0], import.meta.url));
      response.writeHead(200, { 'Content-Type': asset[1], 'Cache-Control': 'no-cache' });
      return response.end(data);
    }
    if (request.method === 'POST' && path === '/api/rooms') {
      const { timeZone, practice } = await readJson(request);
      const room = createRoom(timeZone, practice === true);
      return json(response, 201, { token: room.tokens[0], state: state(room, 0) });
    }
    const route = /^\/api\/rooms\/(\d{6})(?:\/(join|park|hold|answer|next|restart))?$/.exec(path);
    if (!route) return json(response, 404, { error: '找不到这个页面。' });
    const [, code, action] = route;
    const room = rooms.get(code);
    if (!room) return json(response, 404, { error: '房间不存在，请检查房间码或重新开一局。' });

    if (request.method === 'POST' && action === 'join') {
      if (room.tokens.length === 2) return json(response, 409, { error: '这个房间已经有两个人了。' });
      room.tokens.push(randomUUID());
      room.activity = Date.now();
      return json(response, 200, { token: room.tokens[1], state: state(room, 1) });
    }

    const player = room.tokens.findIndex(token => request.headers.authorization === 'Bearer ' + token);
    if (player < 0) return json(response, 401, { error: '请重新加入房间。' });
    room.activity = Date.now();
    if (request.method === 'GET' && !action) return json(response, 200, state(room, player));
    if (request.method !== 'POST' || !action) return json(response, 405, { error: '这个操作暂不可用。' });

    const data = await readJson(request);
    if (action === 'park') {
      const park = syncPark(room,player,data);
      if (park.trip?.id === 'wheel') park.quiz = state(room,player);
      return json(response,200,park);
    }
    if (action === 'hold' && room.tokens.length === 2) {
      const now = Date.now();
      room.holds[player] = data.down === true ? now + 1800 : 0;
      if (room.holds[player] && (room.practice || room.holds[1-player] > now) && now > room.launch + 9000) {
        room.launch = now + 1200;
        room.holds.fill(0);
      }
      return json(response, 200, state(room, player));
    }
    const round = room.round;
    if (room.tokens.length < 2 || data.round !== round.id || data.index !== round.index) {
      return json(response, 200, state(room, player));
    }
    if (action === 'restart' && player === 0 && round.index === roundSize) {
      room.round = createRound();
    }
    if (round.index < roundSize) {
      if (action === 'answer' && (data.choice === 0 || data.choice === 1)) {
        const answers = round.answers[round.index] ??= [];
        answers[player] ??= data.choice;
        if (room.practice) answers[1] ??= randomInt(2);
      }
      if (action === 'next' && state(room, player).answers) {
        round.ready.add(player);
        if (room.practice) round.ready.add(1);
        if (round.ready.size === 2) {
          round.index++;
          round.ready.clear();
        }
      }
    }
    return json(response, 200, state(room, player));
  } catch (error) {
    console.error(error);
    if (!response.headersSent) json(response, 500, { error: '服务暂时不可用，请重试。' });
  }
});

setInterval(() => {
  for (const [code, room] of rooms) {
    if (Date.now() - room.activity > roomLifetime) rooms.delete(code);
  }
}, 60_000).unref();

const port = Number(process.env.PORT ?? '8787');
server.listen(port, '0.0.0.0', () => console.log('http://localhost:' + port));
