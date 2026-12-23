const test = require('node:test');
const assert = require('node:assert/strict');
const { Game } = require('../game.js');
const { CARDS } = require('../cards.js');

const make = (over = {}) =>
  Game.create({ mode: 'teams', names: ['A', 'B'], classic: false, cardIds: [1, 2, 3], ...over });

const answerWith = (g, t) => {
  Game.reveal(g);
  Game.buzz(g);
  Game.pickTeam(g, t);
  Game.showAnswer(g);
};

test('tarjetas: al menos 25, ids únicos y 4 pistas con 4 respuestas', () => {
  assert.ok(CARDS.length >= 25);
  assert.equal(new Set(CARDS.map((c) => c.id)).size, CARDS.length);
  assert.equal(new Set(CARDS.map((c) => c.vinculo)).size, CARDS.length, 'vínculos repetidos');
  assert.equal(new Set(CARDS.flatMap((c) => c.pistas)).size, CARDS.length * 4, 'preguntas repetidas');
  for (const c of CARDS) {
    assert.equal(c.pistas.length, 4, `tarjeta ${c.id}`);
    assert.equal(c.respuestas_pistas.length, 4, `tarjeta ${c.id}`);
    assert.ok([...c.pistas, ...c.respuestas_pistas, c.vinculo].every((s) => s.trim()), `tarjeta ${c.id}`);
  }
});

test('modo normal: seis aciertos completan LINKEE sin repetidas', () => {
  const g = make();
  for (let i = 0; i < 6; i++) {
    assert.equal(g.winner, null);
    Game.startRound(g);
    answerWith(g, 0);
    Game.hit(g);
    Game.leaveResult(g);
  }
  assert.deepEqual(g.teams[0].letters, { L: 1, I: 1, N: 1, K: 1, E: 2 });
  assert.equal(g.winner, 0);
  assert.equal(g.phase, 'win');
});

test('modo clásico: puede tocar una letra repetida', () => {
  const g = make({ classic: true });
  for (let i = 0; i < 2; i++) {
    Game.startRound(g);
    answerWith(g, 0);
    Game.hit(g, () => 0);
    Game.leaveResult(g);
  }
  assert.equal(g.teams[0].letters.L, 2);
  assert.equal(g.scored.repeated, true);
  assert.deepEqual(Game.spares(g.teams[0]), ['L']);
});

test('fallar elimina de la ronda; si fallan todos, nadie puntúa', () => {
  const g = make();
  Game.startRound(g);
  answerWith(g, 0);
  Game.miss(g);
  assert.equal(g.phase, 'round');
  Game.buzz(g);
  Game.pickTeam(g, 0);
  assert.equal(g.phase, 'buzz', 'un eliminado no puede responder');
  Game.pickTeam(g, 1);
  Game.showAnswer(g);
  Game.miss(g);
  assert.equal(g.phase, 'result');
  assert.equal(g.scored, null);
  Game.leaveResult(g);
  Game.startRound(g);
  assert.deepEqual(g.out, []);
});

test('no se puede pulsar sin pistas ni rendirse antes de la cuarta', () => {
  const g = make();
  Game.startRound(g);
  Game.buzz(g);
  assert.equal(g.phase, 'round');
  Game.reveal(g);
  Game.giveUp(g);
  assert.equal(g.phase, 'round');
  for (let i = 0; i < 9; i++) Game.reveal(g);
  assert.equal(g.revealed, 4);
  Game.giveUp(g);
  assert.equal(g.phase, 'result');
});

test('robar cuesta 2 repetidas y quita la letra al rival', () => {
  const g = make({ classic: true });
  g.teams[0].letters = { L: 2, I: 0, N: 0, K: 0, E: 2 };
  g.teams[1].letters.K = 1;
  assert.equal(Game.steal(g, 0, 1, 'K'), false, 'la segunda E no es repetida');
  g.teams[0].letters.E = 3;
  assert.equal(Game.steal(g, 0, 1, 'N'), false, 'el rival no la tiene');
  assert.equal(Game.steal(g, 0, 1, 'K'), true);
  assert.deepEqual(g.teams[0].letters, { L: 1, I: 0, N: 0, K: 1, E: 2 });
  assert.equal(g.teams[1].letters.K, 0);
});

test('elegir cuesta 3 repetidas, solo letras que faltan, y puede ganar', () => {
  const g = make({ classic: true });
  g.teams[0].letters = { L: 4, I: 1, N: 1, K: 0, E: 2 };
  assert.equal(Game.choose(g, 0, 'I'), false);
  assert.equal(Game.choose(g, 0, 'K'), true);
  assert.deepEqual(g.teams[0].letters, { L: 1, I: 1, N: 1, K: 1, E: 2 });
  assert.equal(g.phase, 'win');
  assert.equal(g.winner, 0);
});

test('pasa el móvil: el lector rota y el mazo se rebaraja al agotarse', () => {
  const g = make({ mode: 'pass', names: ['A', 'B', 'C'] });
  const readers = [];
  for (let i = 0; i < 4; i++) {
    Game.startRound(g);
    assert.equal(g.phase, 'handover');
    readers.push(g.reader);
  }
  assert.deepEqual(readers, [0, 1, 2, 0]);
  assert.ok(g.card);
});

test('las tarjetas ya vistas salen las últimas', () => {
  const g = make({ seen: [1, 2] });
  assert.equal(g.deck[0], 3);
});

test('el mazo sale en orden aleatorio, sin repetir hasta agotarlo', () => {
  const cardIds = CARDS.map((c) => c.id);
  const a = make({ cardIds });
  const b = make({ cardIds });
  assert.notDeepEqual(a.deck, b.deck);
  assert.notDeepEqual(a.deck, cardIds);
  assert.deepEqual([...a.deck].sort((x, y) => x - y), cardIds);
});

test('una partida empezada recibe las tarjetas nuevas una sola vez', () => {
  const g = make();
  Game.startRound(g);
  Game.addCards(g, [1, 2, 3, 4, 5]);
  Game.addCards(g, [1, 2, 3, 4, 5]);
  assert.equal(g.deck.length, 4);
  assert.ok(!g.deck.includes(g.card));
});
