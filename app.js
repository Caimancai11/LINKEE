const $app = document.getElementById('app');
const $dialog = document.getElementById('dialog');
const MIN_TEAMS = 2;
const MAX_TEAMS = 4;

const store = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem('vinculo.' + key)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem('vinculo.' + key, JSON.stringify(value));
      return true;
    } catch {
      return false; // sin almacenamiento se juega igual, solo que no se guarda la partida
    }
  },
};

let own = store.get('propias', []); // tarjetas creadas en este móvil
let game = store.get('game', null);
let undo = game ? store.get('undo', []) : [];
// `off` son los temas desmarcados; `easy` deja solo las tarjetas fáciles.
let setup = { mode: 'teams', count: 2, names: ['', '', '', ''], classic: false, off: [], easy: false, ...store.get('setup', {}) };
let screen = 'home'; // 'home' | 'setup' | 'cards' | 'form' | 'game'
let editing = null; // tarjeta propia abierta en el formulario; null si es nueva

const allCards = () => [...CARDS, ...own];
const ownIds = () => own.map((c) => c.id);
const poolIds = ({ off, easy }) =>
  allCards()
    .filter((c) => !off.includes(c.tema) && (!easy || c.dificultad === 'facil'))
    .map((c) => c.id);

// Pone al día la partida guardada con las tarjetas añadidas o borradas.
function syncGame() {
  if (!game) return;
  const ids = allCards().map((c) => c.id);
  for (const id of [...game.cardIds, game.card]) if (id !== null && !ids.includes(id)) Game.removeCard(game, id);
  Game.addCards(game, poolIds(game.filter ?? { off: [], easy: false }), ownIds());
  if (!game.cardIds.length) Game.addCards(game, ids);
}
syncGame();

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const defaultName = (i) => `${setup.mode === 'pass' ? 'Jugador' : 'Equipo'} ${i + 1}`;
const card = () => allCards().find((c) => c.id === game.card);
const teamName = (t) => esc(game.teams[t].name);

/* ---------- Piezas ---------- */

// Cadena de eslabones: la usan el logo y el marcador L-I-N-K-E-E.
const chain = (links, label) =>
  `<div class="chain" role="img" aria-label="${esc(label)}">${links
    .map((l) => `<span class="link ${l.cls}">${l.text}</span>`)
    .join('')}</div>`;

function teamChain(team, fresh) {
  const used = {};
  const have = WORD.filter((l) => (used[l] = (used[l] || 0) + 1) <= team.letters[l]);
  const count = {};
  const links = WORD.map((l) => {
    count[l] = (count[l] || 0) + 1;
    const on = count[l] <= team.letters[l];
    const isNew = on && fresh === l && count[l] === Math.min(team.letters[l], NEED[l]);
    return { text: l, cls: (on ? 'on' : 'off') + (isNew ? ' fresh' : '') };
  });
  return chain(links, have.length ? `Letras conseguidas: ${have.join(', ')}` : 'Ninguna letra todavía');
}

const answerList = (c) => `
  <ol class="answers">
    ${c.pistas.map((p, i) => `<li><span>${esc(p)}</span><strong>${esc(c.respuestas_pistas[i])}</strong></li>`).join('')}
  </ol>`;

const undoButton = () =>
  undo.length ? `<button class="mini" data-do="undo">Deshacer: ${undo.at(-1).label}</button>` : '';

function poolNote() {
  const n = poolIds(setup).length;
  if (!n) return 'Elige al menos un tema con tarjetas.';
  return `${n} ${n === 1 ? 'tarjeta' : 'tarjetas'} en juego.${n < 15 ? ' Son pocas: pueden repetirse en la misma partida.' : ''}`;
}

/* ---------- Pantallas ---------- */

const views = {
  home: () => `
    <section class="screen home">
      <div class="hero">
        <h1 tabindex="-1" aria-label="Vínculo">
          ${chain([...'VÍNCULO'].map((text, i) => ({ text, cls: `on hue${i % 4}` })), 'Vínculo')}
        </h1>
        <p class="lead">Cuatro preguntas.<br>Una sola conexión.<br>Grítala antes que nadie.</p>
      </div>
      <div class="actions">
        ${
          game
            ? `<button class="btn yellow" data-do="resume">Continuar partida<small>${game.teams.map((t) => esc(t.name)).join(', ')}</small></button>`
            : ''
        }
        <button class="btn red" data-do="setup" data-arg="teams">Por equipos<small>De 2 a 4 equipos y alguien que presenta</small></button>
        <button class="btn green" data-do="setup" data-arg="pass">Pasa el móvil<small>Un solo dispositivo y lector rotatorio</small></button>
        <div class="pair">
          <button class="btn plain" data-do="cards">Crear tarjetas</button>
          <button class="btn plain" data-do="rules">Cómo jugar</button>
        </div>
      </div>
    </section>`,

  cards: () => `
    <section class="screen">
      <header class="bar"><button class="mini" data-do="home">Atrás</button></header>
      <h1 tabindex="-1">Nuestras tarjetas</h1>
      ${
        own.length
          ? `<p>Entran en todas las partidas, salvo que las quites al configurarla. Ojo, aquí se ven los vínculos.</p>
      <ul class="own">
        ${own
          .map(
            (c) => `<li>
          <strong>${esc(c.vinculo)}</strong>
          <button class="mini" data-do="editCard" data-arg="${c.id}" aria-label="Editar ${esc(c.vinculo)}">Editar</button>
          <button class="mini" data-do="askDelete" data-arg="${c.id}" aria-label="Borrar ${esc(c.vinculo)}">Borrar</button>
        </li>`
          )
          .join('')}
      </ul>`
          : `<p class="lead">Aún no hay ninguna. Piensa en algo que una a vuestro grupo, como «Exnovios de Marta» o «Sitios donde hemos perdido las llaves», y busca cuatro respuestas.</p>`
      }
      <footer class="dock"><button class="btn red" data-do="newCard">Crear tarjeta</button></footer>
    </section>`,

  form: () => {
    const c = editing ?? store.get('borrador', null) ?? { vinculo: '', pistas: [], respuestas_pistas: [] };
    const field = (name, label, value, max) => `
      <label class="field"><span>${label}</span>
        <input name="${name}" maxlength="${max}" value="${esc(value ?? '')}" required enterkeyhint="next"></label>`;
    return `
    <section class="screen">
      <header class="bar"><button class="mini" data-do="cards">Atrás</button></header>
      <h1 tabindex="-1">${editing ? 'Editar tarjeta' : 'Tarjeta nueva'}</h1>
      <form id="card-form" class="form" autocomplete="off">
        ${field('vinculo', '¿Qué une las cuatro respuestas?', c.vinculo, 80)}
        <p>Pon primero la pista más difícil y deja la más fácil para el final.</p>
        ${[0, 1, 2, 3]
          .map(
            (i) => `<fieldset class="clue-edit"><legend>Pista ${i + 1}</legend>
          ${field(`pista${i}`, 'Pregunta', c.pistas[i], 120)}
          ${field(`respuesta${i}`, 'Respuesta', c.respuestas_pistas[i], 60)}
        </fieldset>`
          )
          .join('')}
        <p id="card-error" role="alert"></p>
        <button class="btn red" type="submit">Guardar tarjeta</button>
      </form>
    </section>`;
  },

  setup: () => `
    <section class="screen">
      <header class="bar">
        <button class="mini" data-do="home">Atrás</button>
      </header>
      <h1 tabindex="-1">${setup.mode === 'pass' ? '¿Quién juega?' : '¿Qué equipos juegan?'}</h1>
      <form id="setup-form" class="form" autocomplete="off">
        <fieldset class="counts">
          <legend>${setup.mode === 'pass' ? 'Jugadores' : 'Equipos'}</legend>
          ${[2, 3, 4]
            .map(
              (n) => `<label><input type="radio" name="count" value="${n}" ${n === setup.count ? 'checked' : ''}><span>${n}</span></label>`
            )
            .join('')}
        </fieldset>
        <div class="names">
          ${setup.names
            .slice(0, setup.count)
            .map(
              (name, i) => `
            <label class="name team${i}">
              <span class="sr">Nombre de ${defaultName(i)}</span>
              <input name="name${i}" maxlength="16" value="${esc(name)}" placeholder="${defaultName(i)}" enterkeyhint="done">
            </label>`
            )
            .join('')}
        </div>
        <label class="switch">
          <input type="checkbox" name="classic" role="switch" ${setup.classic ? 'checked' : ''}>
          <span class="track" aria-hidden="true"></span>
          <span><strong>Modo clásico</strong>Pueden tocar letras repetidas, que se canjean para robar o elegir letra. Partidas más largas.</span>
        </label>
        ${
          own.length
            ? `<label class="switch">
          <input type="checkbox" name="tema" value="propias" role="switch" ${setup.off.includes('propias') ? '' : 'checked'}>
          <span class="track" aria-hidden="true"></span>
          <span><strong>Incluir nuestras tarjetas (${own.length})</strong>Salen en todas las partidas, alternadas con las demás.</span>
        </label>`
            : ''
        }
        <fieldset class="themes">
          <legend>Temas</legend>
          ${Object.entries(TEMAS)
            .filter(([key]) => key !== 'propias')
            .map(
              ([key, name]) => `<label><input type="checkbox" name="tema" value="${key}" ${setup.off.includes(key) ? '' : 'checked'}><span>${name}</span></label>`
            )
            .join('')}
        </fieldset>
        <label class="switch">
          <input type="checkbox" name="easy" role="switch" ${setup.easy ? 'checked' : ''}>
          <span class="track" aria-hidden="true"></span>
          <span><strong>Solo fáciles</strong>Para jugar con niños o con quien no ve tantas series.</span>
        </label>
        <p id="pool-note" role="status">${poolNote()}</p>
        <button class="btn red" type="submit" ${poolIds(setup).length ? '' : 'disabled'}>Empezar partida</button>
      </form>
    </section>`,

  board: () => `
    <section class="screen">
      <header class="bar">
        <button class="mini" data-do="home">Salir</button>
        <button class="mini" data-do="rules">Cómo jugar</button>
      </header>
      <h1 tabindex="-1">Marcador</h1>
      ${undoButton() && `<div class="tools">${undoButton()}</div>`}
      <div class="teams">
        ${game.teams
          .map((team, t) => {
            const spares = Game.spares(team);
            return `
          <article class="team team${t}">
            <h2>${esc(team.name)}</h2>
            ${teamChain(team)}
            ${
              game.classic
                ? `<p class="spares">${spares.length ? `Repetidas: <strong>${spares.join(' ')}</strong>` : 'Sin letras repetidas'}</p>
            <div class="trades">
              <button class="mini" data-do="steal" data-arg="${t}" ${Game.canSteal(game, t) ? '' : 'disabled'}>Robar letra<small>Cuesta 2 repetidas</small></button>
              <button class="mini" data-do="choose" data-arg="${t}" ${Game.canChoose(game, t) ? '' : 'disabled'}>Elegir letra<small>Cuesta 3 repetidas</small></button>
            </div>`
                : ''
            }
          </article>`;
          })
          .join('')}
      </div>
      ${game.classic ? '' : '<p class="note">Los canjes de letras repetidas están en el modo clásico, que se activa al crear la partida.</p>'}
      <footer class="dock">
        <button class="btn red" data-do="startRound">Empezar ronda ${game.round + 1}</button>
      </footer>
    </section>`,

  handover: () => `
    <section class="screen center team${game.reader}">
      <p class="lead">Ronda ${game.round}. Pásale el móvil a</p>
      <h1 class="giant" tabindex="-1">${teamName(game.reader)}</h1>
      <p class="lead">Te toca leer las preguntas en voz alta. También puedes responder.</p>
      <footer class="dock"><button class="btn yellow" data-do="ready">Tengo el móvil</button></footer>
    </section>`,

  round: () => {
    const c = card();
    const last = game.revealed === 4;
    return `
    <section class="screen round">
      <header class="bar">
        <h1 tabindex="-1">Ronda ${game.round}</h1>
        <ul class="chips" aria-label="Quién sigue en la ronda">
          ${game.teams
            .map((t, i) => `<li class="team${i} ${game.out.includes(i) ? 'out' : ''}">${esc(t.name)}${game.out.includes(i) ? '<span class="sr"> (eliminado)</span>' : ''}</li>`)
            .join('')}
        </ul>
      </header>
      <ol class="clues" aria-live="polite">
        ${c.pistas
          .map((p, i) => {
            const open = i < game.revealed;
            const now = i === game.revealed - 1;
            return `<li class="clue ${open ? 'open' : ''} ${now ? 'now' : ''}">
              <b aria-hidden="true">${i + 1}</b>
              <p>${open ? esc(p) : `<span class="sr">Pista ${i + 1} oculta</span>`}</p>
            </li>`;
          })
          .join('')}
      </ol>
      <div class="tools">
        <button class="mini" data-do="skip">Saltar tarjeta</button>
        ${undoButton()}
      </div>
      <footer class="dock">
        ${
          last
            ? '<button class="btn plain" data-do="giveUp">Nadie lo sabe, ver solución</button>'
            : `<button class="btn plain" data-do="reveal">${game.revealed ? 'Revelar siguiente pista' : 'Revelar primera pista'}</button>`
        }
        <button class="btn red buzzer" data-do="buzz" ${game.revealed ? '' : 'disabled'}>¡VÍNCULO!<small>Responder</small></button>
      </footer>
    </section>`;
  },

  buzz: () => `
    <section class="screen">
      <h1 tabindex="-1">¿Quién lo ha gritado primero?</h1>
      <div class="picker">
        ${game.teams
          .map(
            (t, i) => `<button class="pick team${i}" data-do="pickTeam" data-arg="${i}" ${game.out.includes(i) ? 'disabled' : ''}>${esc(t.name)}${game.out.includes(i) ? '<small>Eliminado de esta ronda</small>' : ''}</button>`
          )
          .join('')}
      </div>
      <footer class="dock"><button class="btn plain" data-do="cancelBuzz">Falsa alarma, volver a las pistas</button></footer>
    </section>`,

  answering: () => `
    <section class="screen center team${game.answering}">
      <p class="lead">Responde</p>
      <h1 class="giant" tabindex="-1">${teamName(game.answering)}</h1>
      <p class="lead">Di en voz alta qué une las respuestas. Después, comprobadlo.</p>
      <footer class="dock">
        <button class="btn yellow" data-do="askAnswer">Ver respuesta oculta</button>
        <button class="btn plain" data-do="undo">No ha sido ${teamName(game.answering)}, cambiar</button>
      </footer>
    </section>`,

  answer: () => {
    const c = card();
    return `
    <section class="screen">
      <p class="lead">El vínculo es</p>
      <h1 class="solution" tabindex="-1">${esc(c.vinculo)}</h1>
      ${answerList(c)}
      <footer class="dock">
        <p class="who">¿Ha acertado ${teamName(game.answering)}?</p>
        <button class="btn green" data-do="hit">Acertó<small>+1 letra</small></button>
        <button class="btn red" data-do="miss">Falló<small>Eliminado de esta ronda</small></button>
      </footer>
    </section>`;
  },

  result: () => {
    const c = card();
    const s = game.scored;
    return `
    <section class="screen ${s ? `team${s.team}` : ''}">
      ${
        s
          ? `<h1 tabindex="-1">${teamName(s.team)} gana una ${s.letter}${s.repeated ? ' repetida' : ''}</h1>${teamChain(game.teams[s.team], s.letter)}`
          : '<h1 tabindex="-1">Nadie se lleva letra</h1>'
      }
      <p class="lead">El vínculo era</p>
      <p class="solution">${esc(c.vinculo)}</p>
      ${answerList(c)}
      ${undoButton() && `<div class="tools">${undoButton()}</div>`}
      <footer class="dock"><button class="btn yellow" data-do="leaveResult">${game.winner === null ? 'Ver marcador' : 'Ver quién gana'}</button></footer>
    </section>`;
  },

  win: () => `
    <section class="screen center team${game.winner}">
      <p class="lead">Cadena completa</p>
      <h1 class="giant" tabindex="-1">¡Gana ${teamName(game.winner)}!</h1>
      ${teamChain(game.teams[game.winner])}
      <p class="lead">En ${game.round} ${game.round === 1 ? 'ronda' : 'rondas'}</p>
      ${undoButton() && `<div class="tools">${undoButton()}</div>`}
      <footer class="dock">
        <button class="btn yellow" data-do="rematch">Revancha</button>
        <button class="btn plain" data-do="finish">Volver al inicio</button>
      </footer>
    </section>`,
};

/* ---------- Render ---------- */

let shown = null;

function render() {
  const view = screen === 'game' ? game.phase : screen;
  const changed = view !== shown;
  const animate = changed && shown && !document.hidden && document.startViewTransition;
  shown = view;
  const html = views[view]();
  const paint = () => {
    $app.innerHTML = html;
    if (changed) {
      scrollTo(0, 0);
      $app.querySelector('h1')?.focus({ preventScroll: true });
    }
    $app.querySelector('.clue.now')?.scrollIntoView({ block: 'nearest' });
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Si el navegador cancela la animación, la pantalla cambia igual.
  if (animate && !calm) document.startViewTransition(paint).ready.catch(() => {});
  else paint();
  keepAwake();
}

function commit() {
  store.set('game', game);
  store.set('undo', undo);
  render();
}

// Guarda cómo estaba la partida justo antes de una acción que se puede deshacer.
function remember(label) {
  undo = [...undo, { label, game: JSON.stringify(game) }].slice(-5);
}

// Las tarjetas vistas salen las últimas en la próxima partida. La recién vista va al final.
function markSeen() {
  const seen = [...store.get('seen2', []).filter((id) => id !== game.card), game.card];
  // Al verlas todas se empieza de cero, pero las propias conservan su turno.
  const restart = () => seen.filter((id) => id === game.card || ownIds().includes(id));
  store.set('seen2', seen.length >= allCards().length ? restart() : seen);
}

/* ---------- Diálogos ---------- */

function openDialog(html) {
  $dialog.innerHTML = html;
  if (!$dialog.open) $dialog.showModal();
}

const closeButton = (text) => `<button class="btn plain" data-do="close">${text}</button>`;

function rulesDialog() {
  openDialog(`
    <h2>Cómo jugar</h2>
    <ol class="steps">
      <li><strong>Escuchad las pistas</strong>Se revelan cuatro preguntas, de una en una. Pensad las respuestas sin decirlas.</li>
      <li><strong>Gritad «¡Vínculo!»</strong>En cuanto sepáis qué une las respuestas. Si falláis, quedáis fuera hasta la ronda siguiente.</li>
      <li><strong>Completad L-I-N-K-E-E</strong>Cada acierto da una letra. Gana quien reúna las seis.</li>
    </ol>
    <p>En modo clásico, 2 letras repetidas sirven para robar una a un rival y 3 para elegir la que os falta.</p>
    ${closeButton('Entendido')}`);
}

function stealDialog(t) {
  const needed = Game.missing(game.teams[t]);
  openDialog(`
    <h2>¿Qué letra roba ${teamName(t)}?</h2>
    <p>Te cuesta 2 letras repetidas. Las que te faltan están en amarillo.</p>
    ${game.teams
      .map((rival, r) => {
        const letters = Object.keys(NEED).filter((l) => rival.letters[l] > 0);
        if (r === t || !letters.length) return '';
        return `<h3>${esc(rival.name)}</h3><div class="letters">${letters
          .map(
            (l) => `<button class="letter ${needed.includes(l) ? 'need' : ''}" data-do="doSteal" data-arg="${t},${r},${l}" aria-label="Robar la ${l} a ${esc(rival.name)}">${l}</button>`
          )
          .join('')}</div>`;
      })
      .join('')}
    ${closeButton('Cancelar')}`);
}

function chooseDialog(t) {
  openDialog(`
    <h2>¿Qué letra elige ${teamName(t)}?</h2>
    <p>Te cuesta 3 letras repetidas.</p>
    <div class="letters">${[...new Set(Game.missing(game.teams[t]))]
      .map((l) => `<button class="letter need" data-do="doChoose" data-arg="${t},${l}" aria-label="Elegir la ${l}">${l}</button>`)
      .join('')}</div>
    ${closeButton('Cancelar')}`);
}

/* ---------- Acciones ---------- */

function start(names) {
  const filter = { off: setup.off, easy: setup.easy };
  const ids = poolIds(filter);
  undo = [];
  game = Game.create({
    mode: setup.mode,
    classic: setup.classic,
    names,
    cardIds: ids.length ? ids : allCards().map((c) => c.id),
    seen: store.get('seen2', []),
    first: ownIds(),
  });
  game.filter = filter;
  screen = 'game';
  commit();
}

function celebrateWin() {
  if (game.phase !== 'win') return;
  confetti(160);
  setTimeout(() => confetti(120), 600);
}

const actions = {
  home() {
    screen = 'home';
    render();
  },
  setup(mode) {
    setup.mode = mode;
    setup.off = setup.off.filter((t) => t !== 'propias'); // quitarlas vale solo para una partida
    screen = 'setup';
    render();
  },
  resume() {
    screen = 'game';
    render();
  },
  rules: rulesDialog,
  close: () => $dialog.close(),

  startRound() {
    undo = [];
    Game.startRound(game);
    markSeen();
    commit();
  },
  skip() {
    remember('saltar tarjeta');
    Game.skip(game);
    markSeen();
    commit();
  },
  undo() {
    const last = undo.pop();
    if (!last) return;
    game = JSON.parse(last.game);
    commit();
  },
  ready() {
    game.phase = 'round';
    commit();
  },
  reveal() {
    Game.reveal(game);
    commit();
  },
  buzz() {
    Game.buzz(game);
    navigator.vibrate?.([60, 40, 120]);
    commit();
  },
  cancelBuzz() {
    Game.cancelBuzz(game);
    commit();
  },
  pickTeam(t) {
    remember('quién responde');
    Game.pickTeam(game, Number(t));
    commit();
  },
  askAnswer() {
    const who = teamName(game.answering);
    openDialog(`
      <h2>¿Ya ha respondido ${who}?</h2>
      <p>${
        game.mode === 'pass'
          ? `Pásale el móvil a ${who}. Si falla, los demás siguen jugando, así que nadie más debe mirar.`
          : 'Que solo mire quien presenta. Si falla, los demás equipos siguen jugando.'
      }</p>
      <button class="btn yellow" data-do="showAnswer">Sí, ver respuesta</button>
      ${closeButton('Todavía no')}`);
  },
  showAnswer() {
    $dialog.close();
    Game.showAnswer(game);
    commit();
  },
  hit() {
    remember('acertó');
    Game.hit(game);
    commit();
    confetti();
  },
  miss() {
    remember('falló');
    Game.miss(game);
    commit();
  },
  giveUp() {
    remember('nadie lo sabe');
    Game.giveUp(game);
    commit();
  },
  leaveResult() {
    Game.leaveResult(game);
    commit();
    celebrateWin();
  },

  steal: (t) => stealDialog(Number(t)),
  choose: (t) => chooseDialog(Number(t)),
  doSteal(arg) {
    const [t, rival, letter] = arg.split(',');
    $dialog.close();
    remember('robar letra');
    Game.steal(game, Number(t), Number(rival), letter);
    commit();
    celebrateWin();
  },
  doChoose(arg) {
    const [t, letter] = arg.split(',');
    $dialog.close();
    remember('elegir letra');
    Game.choose(game, Number(t), letter);
    commit();
    celebrateWin();
  },

  rematch() {
    setup.mode = game.mode;
    setup.classic = game.classic;
    Object.assign(setup, game.filter);
    start(game.teams.map((t) => t.name));
  },
  finish() {
    game = null;
    undo = [];
    screen = 'home';
    commit();
  },

  cards() {
    screen = 'cards';
    render();
  },
  newCard() {
    editing = null;
    screen = 'form';
    render();
  },
  editCard(id) {
    editing = own.find((c) => c.id === id);
    screen = 'form';
    render();
  },
  askDelete(id) {
    openDialog(`
      <h2>¿Borrar «${esc(own.find((c) => c.id === id).vinculo)}»?</h2>
      <p>No se puede recuperar.</p>
      <button class="btn red" data-do="deleteCard" data-arg="${id}">Borrar tarjeta</button>
      ${closeButton('Cancelar')}`);
  },
  deleteCard(id) {
    $dialog.close();
    saveOwn(own.filter((c) => c.id !== id));
    undo = []; // los pasos guardados podrían volver a la tarjeta borrada
    commit();
  },
};

function saveOwn(cards) {
  if (!store.set('propias', cards)) return false;
  own = cards;
  syncGame();
  store.set('game', game);
  return true;
}

function readCard() {
  const data = new FormData(document.getElementById('card-form'));
  const get = (name) => data.get(name).trim();
  return {
    id: editing?.id ?? `p${Date.now()}`,
    tema: 'propias',
    dificultad: 'facil', // las conocéis vosotros: entran siempre en «Solo fáciles»
    pistas: [0, 1, 2, 3].map((i) => get(`pista${i}`)),
    respuestas_pistas: [0, 1, 2, 3].map((i) => get(`respuesta${i}`)),
    vinculo: get('vinculo'),
  };
}

function submitCard() {
  const c = readCard();
  const $error = document.getElementById('card-error');
  if (![c.vinculo, ...c.pistas, ...c.respuestas_pistas].every(Boolean)) {
    $error.textContent = 'Rellena el vínculo, las cuatro preguntas y sus respuestas.';
    return;
  }
  if (!saveOwn(editing ? own.map((o) => (o.id === c.id ? c : o)) : [...own, c])) {
    $error.textContent = 'No se ha guardado: el navegador no permite guardar datos. Prueba fuera del modo incógnito.';
    return;
  }
  if (!editing) store.set('borrador', null);
  actions.cards();
}

document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-do]');
  if (button && !button.disabled) actions[button.dataset.do](button.dataset.arg);
  else if (e.target === $dialog) $dialog.close(); // toque fuera del cuadro
});

function readSetup() {
  const data = new FormData(document.getElementById('setup-form'));
  setup.count = Math.min(MAX_TEAMS, Math.max(MIN_TEAMS, Number(data.get('count')) || MIN_TEAMS));
  setup.names = setup.names.map((old, i) => data.get(`name${i}`) ?? old);
  setup.classic = data.has('classic');
  setup.easy = data.has('easy');
  const on = data.getAll('tema');
  setup.off = Object.keys(TEMAS).filter((t) => !on.includes(t) && (t !== 'propias' || own.length));
}

// Lo que se escribe en una tarjeta nueva no se pierde al salir de la app.
document.addEventListener('input', (e) => {
  if (e.target.closest('#card-form') && !editing) store.set('borrador', readCard());
});

document.addEventListener('change', (e) => {
  if (!e.target.closest('#setup-form')) return;
  readSetup();
  if (e.target.name === 'count') {
    render();
    document.querySelector('[name=count]:checked').focus();
  } else {
    document.getElementById('pool-note').textContent = poolNote();
    document.querySelector('#setup-form [type=submit]').disabled = !poolIds(setup).length;
  }
});

document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.id === 'card-form') return submitCard();
  readSetup();
  const names = setup.names.slice(0, setup.count).map((n, i) => n.trim() || defaultName(i));
  store.set('setup', setup);
  if (!poolIds(setup).length) return;
  if (!game) return start(names);
  actions.replaceGame = () => {
    $dialog.close();
    start(names);
  };
  openDialog(`
    <h2>Hay una partida a medias</h2>
    <p>Si empiezas otra, se pierde el marcador de ${game.teams.map((t) => esc(t.name)).join(', ')}.</p>
    <button class="btn red" data-do="replaceGame">Empezar otra</button>
    ${closeButton('Cancelar')}`);
});

/* ---------- Móvil: pantalla encendida y uso sin conexión ---------- */

let wakeLock = null;
async function keepAwake() {
  if (!navigator.wakeLock || document.hidden) return;
  if (screen !== 'game') {
    wakeLock?.release();
    wakeLock = null;
  } else if (!wakeLock || wakeLock.released) {
    try {
      wakeLock = await navigator.wakeLock.request('screen');
    } catch {
      /* el sistema puede negarlo, por ejemplo con poca batería */
    }
  }
}
document.addEventListener('visibilitychange', keepAwake);

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch((err) => console.warn('Sin modo offline:', err));
}

render();
