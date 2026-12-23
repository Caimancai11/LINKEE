// Reglas del juego, sin nada de interfaz. Cada función modifica la partida `g`.
const WORD = ['L', 'I', 'N', 'K', 'E', 'E'];
const NEED = { L: 1, I: 1, N: 1, K: 1, E: 2 };
const STEAL_COST = 2;
const CHOOSE_COST = 3;
const MIN_ROUNDS = WORD.length; // ninguna partida acaba antes: cada ronda da como mucho una letra

function shuffle(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Reparte las tarjetas `first` entre las primeras del mazo para que salgan en cualquier partida.
// Si son más de cuatro, se alternan una a una con las demás, en el orden recibido.
function putFirst(first, rest, rng = Math.random) {
  if (!first.length) return rest;
  if (first.length <= 4) {
    const fill = MIN_ROUNDS - first.length;
    return [...shuffle([...first, ...rest.slice(0, fill)], rng), ...rest.slice(fill)];
  }
  const [a, b] = rng() < 0.5 ? [first, rest] : [rest, first];
  const deck = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) deck.push(...a.slice(i, i + 1), ...b.slice(i, i + 1));
  return deck;
}

const Game = {
  // `seen` va de la vista hace más tiempo a la más reciente. Las vistas van al final del mazo,
  // salvo las de `first`, que se turnan: primero las no vistas y luego las más antiguas.
  create({ mode, names, classic, cardIds, seen = [], first = [] }, rng) {
    const fresh = cardIds.filter((id) => !seen.includes(id));
    const old = cardIds.filter((id) => seen.includes(id));
    const deck = [...shuffle(fresh, rng), ...shuffle(old, rng)];
    return {
      mode,
      classic,
      teams: names.map((name) => ({ name, letters: { L: 0, I: 0, N: 0, K: 0, E: 0 } })),
      cardIds,
      deck: putFirst(
        deck.filter((id) => first.includes(id)).sort((a, b) => seen.indexOf(a) - seen.indexOf(b)),
        deck.filter((id) => !first.includes(id)),
        rng
      ),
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
  addCards(g, cardIds, first = [], rng) {
    const added = cardIds.filter((id) => !g.cardIds.includes(id));
    if (!added.length) return;
    g.cardIds.push(...added);
    const isFirst = (id) => first.includes(id);
    const rest = g.deck.filter((id) => !isFirst(id));
    const others = added.filter((id) => !isFirst(id));
    g.deck = putFirst(
      [...added, ...g.deck].filter(isFirst),
      others.length ? shuffle([...rest, ...others], rng) : rest,
      rng
    );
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
