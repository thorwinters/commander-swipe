// Skip the ~100 most-played staples (Sol Ring etc.): every commander plays them, so they say nothing about taste.
const POOL = 'https://api.scryfall.com/cards/random?q=' + encodeURIComponent('legal:commander -t:basic edhrec>100 edhrec<6000');
const KEY = 'commander-swipe';
// liked: { cardName: [{ slug, name, id, rate }] } where rate = share of that commander's EDHREC decks that play the card
// passed: [cardName], in swipe order; surprise: Surprise me toggle; dismissed: [commander slug] turned down as matches
const store = JSON.parse(localStorage.getItem(KEY) || '{"liked":{}}');
store.passed ||= []; // saves from before these fields existed
store.dismissed ||= [];
store.surprise ??= true; // on unless turned off: ??= keeps a saved false
const save = () => localStorage.setItem(KEY, JSON.stringify(store));
const $ = id => document.getElementById(id);
const card = $('card'), msg = $('msg');

function slugify(name) {
  return name.normalize('NFD').replace(/[̀-ͯ']/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
function edhrecSlug(c) {
  // shortcut: split/aftermath use both halves, other multi-face layouts the front face; verify if a layout comes back empty
  return slugify(['split', 'aftermath'].includes(c.layout) ? c.name : c.name.split(' // ')[0]);
}
console.assert(slugify("Y'shtola, Night's Blessed") === 'yshtola-nights-blessed');
console.assert(slugify('Fire // Ice') === 'fire-ice' && slugify('Lim-Dûl the Necromancer') === 'lim-dul-the-necromancer');

function rank(liked) {
  const scores = {};
  for (const [cardName, cmdrs] of Object.entries(liked))
    for (const c of cmdrs) {
      const s = scores[c.slug] ||= { ...c, score: 0, cards: [] };
      s.score += c.rate;
      s.cards.push(cardName);
    }
  return Object.values(scores).sort((a, b) => b.score - a.score);
}
console.assert(rank({ A: [{ slug: 'x', rate: .2 }, { slug: 'y', rate: .5 }], B: [{ slug: 'x', rate: .4 }] })[0].slug === 'x');

// EDHREC names partner and background pairs "A // B"; double-faced commanders go by their front face only.
const commanderCards = name => name.split(' // ');
console.assert(commanderCards('Ishai, Ojutai Dragonspeaker // Vial Smasher the Fierce').length === 2);
console.assert(commanderCards('Kefka, Court Mage').length === 1);
const openCmdrs = new Set();
const faceImgs = name => commanderCards(name).map(n => Object.assign(document.createElement('img'), {
  alt: n, src: 'https://api.scryfall.com/cards/named?format=image&version=normal&exact=' + encodeURIComponent(n) }));
const edhrecUrl = slug => 'https://edhrec.com/commanders/' + slug;

// Surprise me: a commander becomes a match once it plays MATCH_AT of your liked cards; most matched cards wins, then score.
const MATCH_AT = 5;
function nextMatch() {
  if (!store.surprise) return null;
  return rank(store.liked).filter(c => c.cards.length >= MATCH_AT && !store.dismissed.includes(c.slug))
    .sort((a, b) => b.cards.length - a.cards.length || b.score - a.score)[0] || null;
}

function render() {
  const liked = Object.keys(store.liked).length;
  const top = rank(store.liked).slice(0, 10);
  $('summary').textContent = !liked ? 'Swipe right on cards you would play.'
    : `Based on ${liked} card${liked > 1 ? 's' : ''} you'd play. ` + (focused()
      ? `Now dealing cards from your top ${FOCUS_TOP} commanders.`
      : `Narrowing to your top ${FOCUS_TOP} after ${FOCUS_AFTER}.`);
  $('results').innerHTML = '';
  for (const c of top) {
    const li = document.createElement('li');
    li.innerHTML = `<details><summary><img alt="" loading="lazy"><span><strong></strong><small></small></span></summary>
      <div class="full"><div class="faces"></div><a class="button" target="_blank" rel="noopener">Open on EDHREC ↗</a></div></details>`;
    const details = li.querySelector('details');
    li.querySelector('summary img').src = `https://cards.scryfall.io/art_crop/front/${c.id[0]}/${c.id[1]}/${c.id}.jpg`;
    li.querySelector('strong').textContent = c.name;
    li.querySelector('small').textContent = `Plays ${c.cards.length} of your picks: ${c.cards.slice(0, 3).join(', ')}${c.cards.length > 3 ? '…' : ''}`;
    li.querySelector('.button').href = edhrecUrl(c.slug);
    details.ontoggle = () => {
      details.open ? openCmdrs.add(c.slug) : openCmdrs.delete(c.slug);
      const faces = li.querySelector('.faces');
      if (details.open && !faces.childElementCount) faces.append(...faceImgs(c.name)); // only when expanded: Scryfall rate limit
    };
    details.open = openCmdrs.has(c.slug); // keep rows expanded across re-renders after each swipe
    $('results').append(li);
  }
  const likedNames = Object.keys(store.liked);
  $('tab-liked').textContent = `Liked cards (${likedNames.length})`;
  $('tab-passed').textContent = `Passed cards (${store.passed.length})`;
  const fits = new Set(matched?.cards); // the liked cards the commander on screen plays
  fillNames($('liked-list'), likedNames, 'passed', fits);
  fillNames($('passed-list'), store.passed, 'liked');
}

function fillNames(ol, names, other, fits = new Set()) {
  ol.innerHTML = '';
  if (!names.length) ol.innerHTML = '<li class="hint">Nothing yet.</li>';
  for (const n of [...new Set(names)].reverse()) { // newest first
    const li = document.createElement('li');
    li.className = fits.has(n) ? 'row fit' : 'row';
    li.innerHTML = '<a target="_blank" rel="noopener"></a><button></button><button>Remove</button>';
    const [a, move, del] = li.children;
    a.href = 'https://scryfall.com/search?q=' + encodeURIComponent(`!"${n}"`);
    a.textContent = n;
    if (fits.has(n)) a.setAttribute('aria-label', `${n}, fits this match`); // the green bar, for screen readers
    move.textContent = `Move to ${other}`;
    move.setAttribute('aria-label', `Move ${n} to ${other} cards`);
    del.setAttribute('aria-label', `Remove ${n}`);
    // A match on screen is re-checked after a list change: its count, its marked rows, or whether it still stands.
    move.onclick = async () => { await moveCard(n); if (matched) refresh(); };
    del.onclick = () => { removeCard(n); if (matched) refresh(); };
    ol.append(li);
  }
}

function removeCard(n) {
  delete store.liked[n];
  store.passed = store.passed.filter(p => p !== n);
  save();
  render();
}

async function moveCard(n) {
  if (n in store.liked) {
    delete store.liked[n];
    store.passed.push(n);
    save();
    return render();
  }
  try { // passed → liked needs the full card for its EDHREC commander data
    const r = await fetch('https://api.scryfall.com/cards/named?exact=' + encodeURIComponent(n));
    if (!r.ok) throw new Error('Scryfall ' + r.status);
    const c = await r.json();
    store.passed = store.passed.filter(p => p !== n);
    await like(c); // saves and renders
  } catch (e) {
    alert(`Couldn't move ${n} to liked: ${e.message}`);
  }
}

const tabs = document.querySelectorAll('[role=tab]');
tabs.forEach(t => t.onclick = () => tabs.forEach(u => {
  u.setAttribute('aria-selected', u === t);
  $(u.getAttribute('aria-controls')).hidden = u !== t;
}));

async function like(c) {
  let cmdrs = [];
  try {
    const r = await fetch(`https://json.edhrec.com/pages/cards/${edhrecSlug(c)}.json`);
    if (r.ok) {
      const lists = (await r.json()).container.json_dict.cardlists;
      cmdrs = (lists.find(l => l.tag === 'topcommanders')?.cardviews || [])
        .map(v => ({ slug: v.sanitized, name: v.name, id: v.id, rate: v.num_decks / v.potential_decks }));
    }
  } catch (e) { console.warn('EDHREC lookup failed for', c.name, e); }
  store.liked[c.name] = cmdrs; // kept even when EDHREC has no data, so the count stays honest
  save();
  render();
}

// After FOCUS_AFTER right swipes, deal only cards from the current top FOCUS_TOP commanders' decks.
const FOCUS_AFTER = 8, FOCUS_TOP = 5, MIN_SYNERGY = 0.1; // synergy filter drops generic staples that don't separate commanders
const seen = new Set(store.passed), cmdrPages = {}; // passed cards stay out of focused picks across reloads
const focused = () => Object.keys(store.liked).length >= FOCUS_AFTER;

function cmdrCards(slug) {
  return cmdrPages[slug] ||= fetch(`https://json.edhrec.com/pages/commanders/${slug}.json`)
    .then(r => r.ok ? r.json() : Promise.reject(new Error('EDHREC ' + r.status)))
    .then(d => d.container.json_dict.cardlists.flatMap(l => l.cardviews).filter(v => v.synergy >= MIN_SYNERGY).map(v => v.name))
    .catch(e => { delete cmdrPages[slug]; console.warn('EDHREC commander page failed', slug, e); return []; });
}

async function focusedName() {
  if (!focused()) return null;
  const top = rank(store.liked).filter(c => !(store.surprise && store.dismissed.includes(c.slug))).slice(0, FOCUS_TOP);
  const lists = await Promise.all(top.map(c => cmdrCards(c.slug)));
  const names = [...new Set(lists.flat())].filter(n => !seen.has(n) && !(n in store.liked));
  return names.length ? names[Math.floor(Math.random() * names.length)] : null; // exhausted: fall back to random
}

const image = c => c.image_uris?.normal || c.card_faces?.[0]?.image_uris?.normal;
async function fetchCard() {
  const name = await focusedName();
  const r = await fetch(name ? 'https://api.scryfall.com/cards/named?exact=' + encodeURIComponent(name) : POOL);
  if (!r.ok) throw new Error('Scryfall ' + r.status);
  const c = await r.json();
  seen.add(name).add(c.name).add(c.name.split(' // ')[0]); // EDHREC names double-faced cards by front face
  new Image().src = image(c); // preload
  return c;
}

const swiped = c => c.name in store.liked || store.passed.includes(c.name);
// Intent: keep out lands that give no interesting choice or data point for choosing a commander.
// Boring land: a land on every face whose rules text does nothing except add mana or enter tapped. Never dealt.
// Every sentence, once reminder text is dropped, must be one of these; any other text means the card is shown.
const DULL = [
  /^[^:"]*: (choose a color|add\b)/i, // a mana ability, whatever its cost
  /^add\b|^if .*, (instead )?add\b/i, // its later sentences
  /^activate only/i, // when it can be used; a spending restriction names what the deck is built on, so it is not dull
  /^(whenever [^,:]* becomes tapped, it|[^,:]*) (deals \d+ damage to you|doesn't untap during your next untap step)/i, // its drawbacks
  /^(if you don't, )?[^,:]* enters tapped( unless .*)?$/i,
  /^(as [^,:]* enters, |then )(you may (pay|reveal an? (plains|island|swamp|mountain|forest)\b)|choose a (color|creature type|basic land type))/i, // pay life or reveal a basic land type to enter untapped; revealing a creature type is typal, not dull
];
const SCALES = /\b(for each|equal to|where X)\b/i; // mana that grows with your board makes a build-around land: shown
// Any colour or type, including what another land could produce: a multicolour-strategy land, shown.
// Only "in your commander's color identity" (Command Tower) stays dull, because every deck plays that.
const ANY_COLOR = /\bmana of any (one )?(color|type)(?! in\b)|\bany combination of colors/i;
const TELLING_TYPE = /\b(Creature|Artifact|Gate|Urza's)\b/; // a type other cards count or care about: shown
function boringLand(c) {
  return (c.card_faces || [c]).every(f => /\bLand\b/.test(f.type_line ?? c.type_line) && !TELLING_TYPE.test(f.type_line ?? c.type_line)
    && (f.oracle_text || '').replace(/\([^)]*\)/g, '').split(/\.\s*|\n/)
      .every(s => !s.trim() || DULL.some(re => re.test(s.trim())) && !SCALES.test(s) && !ANY_COLOR.test(s)));
}
let current = null, matched = null, upcoming = fetchCard(), busy = false;
const matchBox = $('match'), matchLink = $('match-link');
const active = () => matched ? matchBox : card; // whichever is in the swipe area

async function show() {
  const was = matched?.slug;
  matched = nextMatch();
  render(); // marks the liked cards this match plays, or clears the marks
  if (matched && matched.slug !== was) $('tab-liked').click(); // a new match: bring its marked cards into view, without scrolling
  matchBox.hidden = !matched;
  card.hidden = !!matched;
  $('yes').hidden = !!matched;
  matchLink.hidden = !matched;
  $('no').setAttribute('aria-label', matched ? 'Dismiss this commander' : 'Pass on this card');
  if (matched) {
    matchBox.style.opacity = '';
    matchBox.querySelector('.faces').replaceChildren(...faceImgs(matched.name));
    matchBox.querySelector('.match-name').textContent = `${matched.name} plays ${matched.cards.length} of your picks, highlighted in Liked cards`;
    matchLink.href = edhrecUrl(matched.slug);
    matchLink.setAttribute('aria-label', `Open on EDHREC: ${matched.name} (new tab)`); // starts with the visible text
    msg.textContent = '';
    return; // the prefetched card waits in `upcoming` until the match is dismissed
  }
  try {
    current = await upcoming;
    // Checked at display time so it covers every route: random pool, focus picks and the prefetched card.
    for (let tries = 0; swiped(current) || boringLand(current); tries++) {
      if (tries >= 20) throw new Error('only repeats');
      current = await fetchCard();
    }
  } catch (e) {
    current = null;
    msg.textContent = 'Could not load a card. Tap to retry.';
    card.style.opacity = 0;
    upcoming = fetchCard();
    return;
  }
  upcoming = fetchCard();
  upcoming.catch(() => {}); // handled when awaited in show()
  card.src = image(current);
  card.alt = current.name;
}
card.onload = () => { card.style.opacity = 1; msg.textContent = ''; };
msg.onclick = () => !current && show();

// Runs show() unless a swipe is mid-flight, e.g. after toggling Surprise me or starting over.
async function refresh() {
  if (busy) return;
  busy = true;
  await show();
  busy = false;
}

function snapBack(el) {
  el.classList.add('fly');
  el.style.transform = '';
  el.style.outlineColor = 'transparent';
}

async function decide(yes) {
  if (busy || !(current || matched)) return;
  const el = active();
  if (matched && yes) { matchLink.click(); return snapBack(el); } // a match's ♥ opens EDHREC; it stays until dismissed
  busy = true;
  let liking;
  if (matched) { store.dismissed.push(matched.slug); save(); }
  else if (yes) liking = like(current);
  else { store.passed.push(current.name); save(); render(); }
  el.classList.add('fly');
  el.style.transform = `translateX(${yes ? 150 : -150}%) rotate(${yes ? 25 : -25}deg)`;
  el.style.opacity = 0;
  await new Promise(r => setTimeout(r, 250));
  await liking; // a like can complete a match, so wait for its EDHREC data before picking what comes next
  el.classList.remove('fly');
  el.style.transform = '';
  el.style.outlineColor = 'transparent';
  msg.textContent = 'Loading…';
  await show();
  busy = false;
}

const deck = $('deck');
let x0 = null, dx = 0;
deck.onpointerdown = e => {
  if (busy || !(current || matched)) return; // no capture, so "Tap to retry" still gets its click
  x0 = e.clientX; dx = 0;
  active().classList.remove('fly');
  deck.setPointerCapture(e.pointerId);
};
deck.onpointermove = e => {
  if (x0 === null) return;
  dx = e.clientX - x0;
  const el = active();
  el.style.transform = `translateX(${dx}px) rotate(${dx / 15}deg)`;
  el.style.outlineColor = Math.abs(dx) > 100 ? (dx > 0 ? 'var(--yes)' : 'var(--no)') : 'transparent';
};
deck.onpointerup = deck.onpointercancel = () => {
  if (x0 === null) return;
  x0 = null;
  if (Math.abs(dx) > 100) return decide(dx > 0);
  snapBack(active());
};
$('yes').onclick = () => decide(true);
$('no').onclick = () => decide(false);
document.onkeydown = e => { if (e.key === 'ArrowRight') decide(true); if (e.key === 'ArrowLeft') decide(false); };

const toggle = $('surprise');
function applySurprise() {
  $('tab-cmdrs').hidden = !!store.surprise; // surprise hides the commander list
  if (store.surprise && $('tab-cmdrs').getAttribute('aria-selected') === 'true') $('tab-liked').click();
}
toggle.checked = !!store.surprise;
toggle.onchange = () => {
  store.surprise = toggle.checked;
  save();
  applySurprise();
  if (matched || nextMatch()) refresh(); // show a waiting match now, or leave a match when turning it off
};

$('reset').onclick = () => {
  if (!confirm('Forget all your swipes?')) return;
  Object.assign(store, { liked: {}, passed: [], dismissed: [] }); // keeps the Surprise me setting
  save();
  render();
  if (matched) refresh();
};

applySurprise();
show(); // renders the lists first
