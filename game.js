// Reglas del juego, sin nada de interfaz. Cada función modifica la partida `g`.
const WORD = ['L', 'I', 'N', 'K', 'E', 'E'];
const NEED = { L: 1, I: 1, N: 1, K: 1, E: 2 };
const STEAL_COST = 2;
const CHOOSE_COST = 3;

function shuffle(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const Game = {
  // Las tarjetas ya vistas en otras partidas van al final del mazo.
  create({ mode, names, classic, cardIds, seen = [] }, rng) {
    const fresh = cardIds.filter((id) => !seen.includes(id));
    const old = cardIds.filter((id) => seen.includes(id));
    return {
      mode,
      classic,
      teams: names.map((name) => ({ name, letters: { L: 0, I: 0, N: 0, K: 0, E: 0 } })),
      cardIds,
      deck: [...shuffle(fresh, rng), ...shuffle(old, rng)],
      phase: 'board',
      round: 0,
      reader: 0,
      card: null,
      revealed: 0,
      out: [],
      answering: null,
      scored: null,
      winner: null,
    };
  },

  // Mezcla en el mazo de una partida empezada las tarjetas añadidas después.
  addCards(g, cardIds, rng) {
    const added = cardIds.filter((id) => !g.cardIds.includes(id));
    if (!added.length) return;
    g.cardIds.push(...added);
    g.deck = shuffle([...g.deck, ...added], rng);
  },

  missing(team) {
    return Object.keys(NEED).flatMap((l) => Array(Math.max(0, NEED[l] - team.letters[l])).fill(l));
  },
  spares(team) {
    return Object.keys(NEED).flatMap((l) => Array(Math.max(0, team.letters[l] - NEED[l])).fill(l));
  },
  canSteal(g, t) {
    return (
      Game.spares(g.teams[t]).length >= STEAL_COST &&
      g.teams.some((r, i) => i !== t && Object.values(r.letters).some((n) => n > 0))
    );
  },
  canChoose(g, t) {
    return Game.spares(g.teams[t]).length >= CHOOSE_COST && Game.missing(g.teams[t]).length > 0;
  },

  // Quita una tarjeta borrada; si estaba en juego, la ronda se anula.
  removeCard(g, id) {
    g.cardIds = g.cardIds.filter((c) => c !== id);
    g.deck = g.deck.filter((c) => c !== id);
    if (g.card !== id) return;
    g.card = null;
    g.answering = null;
    if (g.phase !== 'win') g.phase = g.winner === null ? 'board' : 'win';
  },

  draw(g, rng) {
    if (!g.deck.length) {
      const others = g.cardIds.filter((c) => c !== g.card);
      g.deck = shuffle(others.length ? others : g.cardIds, rng);
    }
    g.card = g.deck.shift();
    g.revealed = 0;
    g.out = [];
    g.answering = null;
    g.scored = null;
  },
  // Cambia la tarjeta sin gastar la ronda: vuelven a jugar todos.
  skip(g, rng) {
    if (g.phase === 'round') Game.draw(g, rng);
  },
  startRound(g, rng) {
    Game.draw(g, rng);
    g.reader = g.round % g.teams.length;
    g.round++;
    g.phase = g.mode === 'pass' ? 'handover' : 'round';
  },
  reveal(g) {
    if (g.phase === 'round' && g.revealed < 4) g.revealed++;
  },
  buzz(g) {
    if (g.phase === 'round' && g.revealed > 0) g.phase = 'buzz';
  },
  cancelBuzz(g) {
    if (g.phase === 'buzz') g.phase = 'round';
  },
  pickTeam(g, t) {
    if (g.phase !== 'buzz' || g.out.includes(t)) return;
    g.answering = t;
    g.phase = 'answering';
  },
  showAnswer(g) {
    if (g.phase === 'answering') g.phase = 'answer';
  },
  hit(g, rng = Math.random) {
    if (g.phase !== 'answer') return;
    const team = g.teams[g.answering];
    const pool = g.classic ? WORD : Game.missing(team);
    const letter = pool[Math.floor(rng() * pool.length)];
    g.scored = { team: g.answering, letter, repeated: !Game.missing(team).includes(letter) };
    team.letters[letter]++;
    g.phase = 'result';
    if (!Game.missing(team).length) g.winner = g.answering;
  },
  miss(g) {
    if (g.phase !== 'answer') return;
    g.out.push(g.answering);
    g.answering = null;
    g.phase = g.out.length === g.teams.length ? 'result' : 'round';
  },
  giveUp(g) {
    if (g.phase === 'round' && g.revealed === 4) g.phase = 'result';
  },
  leaveResult(g) {
    if (g.phase === 'result') g.phase = g.winner === null ? 'board' : 'win';
  },

  steal(g, t, rival, letter) {
    if (g.phase !== 'board' || t === rival || !Game.canSteal(g, t)) return false;
    if (!(g.teams[rival]?.letters[letter] > 0)) return false;
    Game.spend(g.teams[t], STEAL_COST);
    g.teams[rival].letters[letter]--;
    Game.gain(g, t, letter);
    return true;
  },
  choose(g, t, letter) {
    if (g.phase !== 'board' || !Game.canChoose(g, t)) return false;
    if (!Game.missing(g.teams[t]).includes(letter)) return false;
    Game.spend(g.teams[t], CHOOSE_COST);
    Game.gain(g, t, letter);
    return true;
  },
  spend(team, n) {
    for (const l of Game.spares(team).slice(0, n)) team.letters[l]--;
  },
  gain(g, t, letter) {
    g.teams[t].letters[letter]++;
    if (!Game.missing(g.teams[t]).length) {
      g.winner = t;
      g.phase = 'win';
    }
  },
};

if (typeof module !== 'undefined') module.exports = { Game, WORD, NEED };
