// Sukli: one minute behind the counter of a sari-sari store.
//
// S holds the whole round. S.cur is the customer at the counter, S.line the people waiting,
// S.till the drawer and S.tray the change laid out so far. Money is a number (500 to 1);
// 'k' is a candy, which children accept as one peso.

const $ = (s) => document.querySelector(s),
  pick = (a) => a[(Math.random() * a.length) | 0],
  between = (a, b) => a + Math.floor(Math.random() * (b - a + 1)),
  clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const LEN = 60,
  peso = (n) => (n < 0 ? '−' : '') + '₱' + Math.abs(n).toLocaleString('en-PH');
// Carolers only come by in the Philippine Christmas season, September to January 6.
const pasko = ((d) => d.getMonth() > 7 || (d.getMonth() == 0 && d.getDate() < 7))(new Date());

/* money */
const TILL = [500, 200, 100, 50, 20, 10, 5, 1, 'k'],
  worth = (v) => (v == 'k' ? 1 : v),
  src = (v) => (v == 'k' ? 'kendi.webp' : (v < 50 ? 'c' : 'n') + v + '.webp'),
  pic = (v) => `<img src="${src(v)}" alt=""${v >= 50 ? ' class="bill"' : ''} draggable="false">`;
const label = (v) => (v == 'k' ? 'candy' : peso(v));
const size = (v, H) => {
  const h = H * (v == 'k' ? 0.6 : v >= 50 ? 0.76 : { 1: 0.78, 5: 0.84, 10: 0.89, 20: 0.96 }[v]);
  return [h * (v == 'k' ? 1.842 : v >= 50 ? 2.4264 : 1), h];
};
/** left edge of each piece: like pieces overlap closely, and all of them squeeze to fit the width */
function spread(vals, H, room) {
  const d = vals.map((v) => size(v, H)),
    x = [];
  let at = 0;
  vals.forEach((v, i) => {
    x.push(at);
    const n = vals[i + 1];
    at += d[i][0] * (n === v ? (v >= 50 ? 0.13 : 0.32) : v >= 50 ? (n >= 50 ? 0.42 : 0.9) : 0.94);
  });
  const last = x.length - 1,
    k = last > 0 && x[last] + d[last][0] > room ? Math.max(0, (room - d[last][0]) / x[last]) : 1;
  return vals.map((v, i) => ({ v, x: x[i] * k, w: d[i][0], h: d[i][1] }));
}

/* goods: name and price */
const GOODS = {
  itlog: 10,
  kape: 12,
  noodles: 14,
  sardinas: 28,
  suka: 9,
  toyo: 8,
  shampoo: 7,
  sabon: 16,
  yelo: 5,
  softdrinks: 22,
  pandesal: 4,
  tsitsirya: 11,
  load: 50,
  'kilo bigas': 50,
};

/* people */
const TONE = ['#c7d8ce', '#e2d5bf', '#c9d4df', '#e3cdc6', '#d3cfe0', '#dcdcc4'];
const GROWN = [
    'Aling Rosa',
    'Mang Ben',
    'Lola Caring',
    'Kuya Jun',
    'Ate Liza',
    'Mang Tonyo',
    'Aling Cora',
    'Tita Baby',
    'Lolo Pidong',
    'Kuya Marlon',
  ],
  KIDS = ['Totoy, 8 years old', 'Nene, 7 years old', 'Bong, 9 years old', 'Ging, 6 years old'];
const mouth = (c) =>
  `M-7.500 ${(7.5 - c * 0.25).toFixed(1)}Q0 ${(7.5 + c).toFixed(1)} 7.500 ${(7.5 - c * 0.25).toFixed(1)}`;
const face = (p, c) =>
  `<svg viewBox="-25 -25 50 50"><g transform="scale(${p.kid ? 0.84 : 1})"><circle r="24" fill="${TONE[p.tone]}"/><g fill="#14201b"><circle cx="-8" cy="-4" r="2.500"/><circle cx="8" cy="-4" r="2.500"/></g><g fill="none" stroke="#14201b" stroke-width="2.200" stroke-linecap="round"><path class="mo" d="${mouth(c)}"/><path class="br" d="M-12.500-11.500L-5-9M12.500-11.500L5-9" opacity="0"/></g></g></svg>`;

/* the drawer: what you open the day with. A customer's cash joins it once they are served. */
const FLOAT = { 500: 1, 200: 1, 100: 3, 50: 2, 20: 3, 10: 4, 5: 3, 1: 7, k: 10 };
/* what you can ask for, and how you say it */
const WORD = {
    1: 'piso',
    2: 'dos',
    3: 'tres',
    4: 'kwatro',
    5: 'singko',
    10: 'sampu',
    20: 'bente',
    50: 'singkwenta',
    100: 'isang daan',
    small: 'mas maliit',
  },
  ASK = [1, 2, 3, 4, 5, 10, 20, 50, 100];

/* state */
const fresh = () => ({
  till: { ...FLOAT },
  asked: 0,
  got: 0,
  lost: 0,
  reply: null,
  phase: 'start',
  t: 0,
  P: 100,
  kita: 0,
  n: 0,
  served: 0,
  exact: 0,
  streak: 0,
  gave: 0,
  tray: [],
  line: [],
  cur: null,
  wait: 0,
  since: 0,
  plan: {},
  left: false,
  top: false,
});
let S = fresh(),
  best = 0,
  mute = false,
  id = 0,
  guard = 0,
  knows = false;
try {
  best = +localStorage.getItem('sukli-best2') || 0;
  mute = localStorage.getItem('sukli-mute') == '1';
  knows = localStorage.getItem('sukli-asked') == '1';
} catch {}
const keep = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};

/* orders */
const CASH = [500, 200, 100, 50, 20, 10, 5, 1];
const pieces = (c) =>
  CASH.reduce((n, b) => {
    n += Math.floor(c / b);
    c %= b;
    return n;
  }, 0);
function basket(n) {
  const lines = n < 2 ? 1 : n < 5 ? between(1, 2) : n < 9 ? 2 : between(2, 3),
    max = n < 2 ? 1 : n < 5 ? 2 : 3,
    out = [],
    names = Object.keys(GOODS);
  while (out.length < lines) {
    const g = pick(names);
    if (!out.some((o) => o[0] == g)) out.push([g, GOODS[g] > 20 && g != 'kilo bigas' ? 1 : between(1, max)]);
  }
  return out;
}
const sum = (a) => a.reduce((x, y) => x + y, 0),
  sumOf = (l) => sum(l.map(([g, q]) => (GOODS[g] || 1) * q));
/* totals that are one good ask away from a single bill: ₱150 paid with ₱200, "Meron ka bang singkwenta?", hand back ₱100 */
const NEAR = [
  [150, 200],
  [150, 200],
  [150, 200],
  [120, 200],
  [170, 200],
  [70, 100],
  [110, 200],
  [60, 100],
  [105, 200],
  [85, 100],
];
function order(p, n) {
  const kind = p.kind;
  if (kind == 'carol')
    return { kind, list: [], total: 0, paid: 0, cash: [], change: 0, say: 'Namamasko po!' };
  if (kind == 'boss')
    return {
      kind,
      list: [['kendi', 1]],
      total: 1,
      paid: 1000,
      cash: [1000],
      change: 999,
      say: 'Wala po akong barya.',
    };
  let list, total;
  do {
    list = basket(n);
    total = sumOf(list);
  } while (total == 50 || total == 100 || total > (n < 2 ? 24 : n < 5 ? 60 : 160));
  const fits = [20, 50, 100, 200, 500].filter((b) => b > total);
  let cash = [fits[0]],
    say = p.kid
      ? 'Pabili raw po, sabi ni Mama.'
      : pick(['Pabili po.', 'Pagbilhan po.', 'Tao po! Pabili po.', 'Eto po ang bayad.']);
  const near = !kind && !p.kid && n > 4 && Math.random() < 0.34 && pick(NEAR);
  let l = near && near[0] == 150 && Math.random() < 0.4 ? [['kilo bigas', 3]] : null;
  if (near)
    for (let i = 0; i < 4000 && !l; i++) {
      const b = basket(9);
      if (sumOf(b) == near[0]) l = b;
    }
  if (l) {
    list = l;
    total = near[0];
    cash = [near[1]];
  } else {
    if (n > 1 && Math.random() < 0.45) cash = [fits[Math.min(1, fits.length - 1)]];
    if (n > 6 && Math.random() < 0.16) cash = [500];
    if (kind == 'exact') {
      do {
        list = basket(3);
        total = sumOf(list);
      } while (total < 20 || total > 60);
      const t = Math.ceil(total / 10) - 1,
        c = total - t * 10,
        f = Math.ceil(c / 5) - 1;
      cash = [...Array(t).fill(10), ...Array(f).fill(5), ...Array(c - f * 5).fill(1)];
      say = 'Sakto po ’yan, puro barya.';
    } else if (kind == 'keep') {
      let tip;
      do {
        list = basket(3);
        total = sumOf(list);
        cash = [[20, 50, 100].find((b) => b > total) || 200];
        tip = cash[0] - total;
      } while (tip < 2 || tip > 15);
      say = 'Keep the change na po!';
    } else if (n > 2 && Math.random() < 0.4) {
      const r = total % 10;
      if (total > r && (r == 5 || r == 1 || r == 2)) {
        cash = [...cash, ...(r == 5 ? [5] : Array(r).fill(1))];
        say = `May dagdag po na ₱${r}.`;
      }
    }
  }
  const paid = sum(cash);
  return { kind: kind || '', list, total, paid, cash, change: paid - total, say };
}
/** the fewest pieces that make an amount from a limited stock, or null when it can't be done */
function fewest(amount, stock) {
  const dead = new Set(),
    go = (i, left) => {
      if (!left) return [];
      if (i == CASH.length || dead.has(i * 1e4 + left)) return null;
      const v = CASH[i];
      for (let n = Math.min(stock[v] || 0, Math.floor(left / v)); n >= 0; n--) {
        const r = go(i + 1, left - n * v);
        if (r) return [...Array(n).fill(v), ...r];
      }
      dead.add(i * 1e4 + left);
      return null;
    };
  return go(0, amount);
}
const ENDLESS = Object.fromEntries(CASH.map((v) => [v, 99]));
/** what lies on the counter once they add more. A big bill that is no longer needed goes back to them. */
function paying(o, got) {
  const cash = [...o.cash, ...got].sort((a, b) => b - a);
  while (cash.length > 1 && sum(cash) - cash[0] >= o.total) cash.shift();
  return cash;
}
/** the change you would owe if they had the amount you ask for */
const after = (o, x) => sum(paying(o, fewest(x, ENDLESS))) - o.total;
/** can this customer be given exact change right now? Kids also take candy for the last few pesos. */
const makes = (o, p) =>
  !o.change ||
  fewest(o.change, S.till) ||
  (p.kid && [1, 2, 3, 4].some((c) => c <= S.till.k && c <= o.change && fewest(o.change - c, S.till)));
/** what else they carry. A clever ask works more often than not, and when the drawer can't cover the change they nearly always hold something that fixes it, if anything can. */
function pockets(o, p) {
  const plain = !o.kind && !p.kid,
    k = (o.pocket = plain
      ? {
          1: pick([0, 1, 2, 3, 4, 5]),
          5: pick([0, 0, 1, 1, 2]),
          10: pick([0, 1, 1, 2]),
          20: pick([0, 0, 1, 1]),
          50: pick([0, 0, 0, 1]),
          100: pick([0, 0, 0, 0, 1]),
        }
      : {});
  const hold = (x) => {
    const need = {};
    for (const v of fewest(x, ENDLESS)) need[v] = (need[v] || 0) + 1;
    for (const v in need) k[v] = Math.max(k[v] || 0, need[v]);
  };
  if (o.kind == 'boss') hold(pick([1, 1, 20, 50, 100]));
  if (p.kid && !o.kind && Math.random() < 0.25) hold(between(1, 4));
  if (!plain) return o;
  const next = [20, 50, 100, 200].find((b) => b >= o.total);
  if (o.cash[0] > next && Math.random() < 0.5) hold(next);
  for (const x of ASK) {
    const c = after(o, x);
    if (c > 9 && S.till[c] && Math.random() < 0.7) hold(x);
  }
  if (makes(o, p) || Math.random() > 0.92) return o;
  const ways = ASK.filter((x) => fewest(after(o, x), S.till));
  if (ways.length) {
    hold(pick(ways.slice(0, 2)));
    for (const x of ways) if (Math.random() < 0.6) hold(x);
    return o;
  }
  for (const x of [1, 2, 3, 4, 5])
    for (const y of [10, 20, 50, 100])
      if (fewest(after({ ...o, cash: paying(o, fewest(x, ENDLESS)) }, y), S.till)) {
        hold(x);
        hold(y);
        return o;
      }
  return o;
}
function enqueue() {
  const i = S.n + S.line.length,
    pl = S.plan,
    kind =
      i == pl.exact || i == pl.coins
        ? 'exact'
        : i == pl.keep
          ? 'keep'
          : i == pl.carol
            ? 'carol'
            : i == pl.boss
              ? 'boss'
              : '';
  const used = S.line.map((p) => p.name),
    kid = !kind && Math.random() < 0.27,
    name =
      kind == 'boss'
        ? 'Boss Rey'
        : kind == 'carol'
          ? 'Carolers'
          : pick((kid ? KIDS : GROWN).filter((x) => !used.includes(x)));
  S.line.push({ id: ++id, name, kid: kid || kind == 'carol', kind, tone: (id * 5 + (id >> 2)) % 6 });
}

/* drawing */
const say = (t, bad) => {
  $('#say').textContent = t;
  $('#say').className = bad === true || bad == 1 ? 'bad' : bad || '';
};
const curve = () =>
  S.P > 58 ? 5.5 - (100 - S.P) * 0.09 : S.P > 28 ? 1.5 - (58 - S.P) * 0.13 : -3.5 - (28 - S.P) * 0.07;
function mouths(c = curve()) {
  for (const m of document.querySelectorAll('#cust .mo')) m.setAttribute('d', mouth(c));
  for (const b of document.querySelectorAll('#cust .br')) b.setAttribute('opacity', c < -3 ? 1 : 0);
}
function drawPeople() {
  const [p, ...rest] = S.line;
  $('#who').innerHTML = face(p, 4);
  $('#who').className = '';
  void $('#who').offsetWidth;
  $('#who').className = 'pop';
  $('#line').innerHTML = rest
    .slice(0, 3)
    .map((q) => face(q, 4))
    .join('');
  $('#name').textContent = p.name;
  mouths();
}
function put(el, p, H) {
  el.style.width = p.w + 'px';
  el.style.height = p.h + 'px';
  el.style.marginTop = -p.h / 2 + 'px';
}
function drawOrder() {
  const o = S.cur;
  $('#app').classList.toggle('idle', !o);
  if (!o) return;
  $('#list').innerHTML =
    o.list.map(([g, q]) => `<li>${q} ${g}<b>${(GOODS[g] || 1) * q}</b></li>`).join('') ||
    '<li lang="en">Give any amount</li>';
  $('#total').textContent = peso(o.total);
  $('#paid').textContent = peso(o.paid);
  $('#askb').disabled = o.kind == 'carol';
  const c = $('#cash'),
    H = c.clientHeight * 1.12;
  c.replaceChildren(
    ...spread(o.cash, H, c.clientWidth).map((p) => {
      const e = document.createElement('div');
      e.className = 'pc';
      e.innerHTML = pic(p.v);
      put(e, p);
      e.style.transform = `translateX(${p.x}px)`;
      return e;
    }),
  );
}
const traySum = () => S.tray.reduce((s, p) => s + worth(p.v), 0),
  left = (v) => (S.till[v] || 0) - S.tray.filter((p) => p.v == v).length;
function drawTill() {
  for (const v of TILL) {
    const n = left(v),
      b = $('#m' + v);
    b.querySelector('.n').textContent = n;
    b.classList.toggle('out', n < 1);
    b.setAttribute(
      'aria-label',
      `${v == 'k' ? 'Candy, worth ₱1 to kids' : peso(v)}, ${n ? n + ' left' : v == 'k' ? 'none left' : 'none left, ask for some'}`,
    );
  }
}
const still = matchMedia('(prefers-reduced-motion:reduce)');
const bump = (vals) => {
  if (!still.matches)
    for (const v of new Set(vals))
      $('#m' + v)
        ?.querySelector('.n')
        .animate([{ transform: 'none' }, { transform: 'scale(1.5)' }, { transform: 'none' }], {
          duration: 460,
          easing: 'ease-out',
        });
};
function drawTray() {
  const box = $('#laid'),
    H = box.clientHeight,
    l = S.tray,
    pos = spread(
      l.map((p) => p.v),
      H,
      box.clientWidth - 4,
    ),
    live = new Set(l.map((p) => '' + p.id));
  for (const e of [...box.children]) if (!live.has(e.dataset.id) && !e.classList.contains('gone')) e.remove();
  l.forEach((p, i) => {
    let e = box.querySelector(`[data-id="${p.id}"]`);
    const q = pos[i],
      to = `translateX(${q.x.toFixed(1)}px)`;
    if (!e) {
      e = document.createElement('button');
      e.type = 'button';
      e.className = 'pc new';
      e.dataset.id = p.id;
      e.setAttribute('aria-label', 'Take back ' + label(p.v));
      e.innerHTML = pic(p.v);
      put(e, q);
      e.style.transform = to + ' translateY(16px) scale(1.080)';
      box.append(e);
      e.getBoundingClientRect();
      e.classList.remove('new');
    }
    e.style.zIndex = i;
    e.style.transform = to;
  });
  $('#hint').hidden = $('#clr').hidden = false;
  $('#hint').hidden = l.length > 0;
  $('#clr').hidden = !l.length;
  $('#give').textContent = l.length ? 'Give ' + peso(traySum()) : 'Give nothing';
  drawTill();
}
let lastMood = 0,
  lastSec = -1,
  lastFace = 0;
function drawHud() {
  const m = S.P > 58 ? 0 : S.P > 28 ? 1 : 2,
    s = Math.max(0, Math.ceil(LEN - S.t));
  $('#pas i').style.transform = `scaleX(${S.P / 100})`;
  if (m != lastMood) {
    $('#pas').dataset.mood = m;
    if (m > lastMood && S.phase == 'play' && S.cur && !S.reply)
      say(
        m == 1
          ? pick(['Ang tagal naman.', 'Naiinip na po ako.'])
          : pick(['Bilisan n’yo naman po!', 'Ang haba na ng pila!']),
      );
    lastMood = m;
  }
  if (S.cur && !S.reply && Math.abs(S.t - lastFace) > 0.2) {
    lastFace = S.t;
    mouths();
  }
  if (s != lastSec) {
    lastSec = s;
    $('#time').textContent = s;
    $('#time').className = s <= 10 && S.phase == 'play' ? 'low' : '';
    $('#pas').setAttribute('aria-valuenow', Math.round(S.P));
  }
  $('#kita').textContent = peso(S.kita);
}
const gain = (t, bad) => {
  const s = document.createElement('span');
  s.textContent = t;
  $('#gain').className = bad ? 'bad' : '';
  $('#gain').replaceChildren(s);
};

/* sound */
let ac;
function tone(f, d = 0.12, g = 0.1, type = 'sine', when = 0) {
  try {
    const t = ac.currentTime + when,
      o = ac.createOscillator(),
      v = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    v.gain.setValueAtTime(g, t);
    v.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(v).connect(ac.destination);
    o.start(t);
    o.stop(t + d);
  } catch {}
}
function rustle() {
  try {
    const n = (ac.sampleRate * 0.1) | 0,
      b = ac.createBuffer(1, n, ac.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++)
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 1.6) * (0.6 + 0.4 * Math.sin(i / 90));
    const s = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      v = ac.createGain();
    s.buffer = b;
    f.type = 'bandpass';
    f.frequency.value = 3800;
    f.Q.value = 0.6;
    v.gain.value = 0.22;
    s.connect(f).connect(v).connect(ac.destination);
    s.start();
  } catch {}
}
function sound(k, v) {
  if (mute) return;
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state == 'suspended') ac.resume();
  } catch {
    return;
  }
  if (k == 'tap') {
    if (v == 'k' || v >= 50) rustle();
    else {
      const f = { 1: 4300, 5: 3700, 10: 3200, 20: 2700 }[v];
      tone(f, 0.22, 0.05);
      tone(f * 1.47, 0.15, 0.03);
      tone(f * 2.09, 0.08, 0.015);
    }
  }
  if (k == 'ok') {
    tone(880, 0.16, 0.06);
    tone(1318, 0.3, 0.06, 'sine', 0.07);
  }
  if (k == 'ask') {
    tone(587, 0.1, 0.05);
    tone(740, 0.16, 0.05, 'sine', 0.09);
  }
  if (k == 'over') {
    tone(494, 0.16, 0.07);
    tone(392, 0.26, 0.07, 'sine', 0.1);
  }
  if (k == 'no') {
    tone(220, 0.14, 0.1, 'triangle');
    tone(196, 0.2, 0.1, 'triangle', 0.11);
  }
  if (k == 'end') [784, 659, 523].forEach((f, i) => tone(f, 0.34, 0.06, 'sine', i * 0.17));
  if (k == 'open') [523, 784].forEach((f, i) => tone(f, 0.26, 0.06, 'sine', i * 0.11));
}
const buzz = (n) => {
  try {
    navigator.vibrate?.(n);
  } catch {}
};

/* play */
function open() {
  S = fresh();
  S.phase = 'play';
  // one of each surprise per round, never two on the same customer
  const spots = [between(3, 4), between(5, 6), between(7, 8)].sort(() => Math.random() - 0.5);
  S.plan = {
    exact: spots[0],
    coins: between(11, 13),
    keep: spots[1],
    carol: pasko ? spots[2] : -1,
    boss: between(9, 10),
  };
  for (let i = 0; i < 4; i++) enqueue();
  lastSec = -1;
  lastMood = 0;
  lastFace = 0;
  $('#pas').dataset.mood = 0;
  $('#gain').textContent = '';
  sound('open');
  show();
  serveNext();
}
function serveNext() {
  S.cur = pockets(order(S.line[0], S.n), S.line[0]);
  $('#hint').textContent =
    knows || makes(S.cur, S.line[0]) ? 'Your change goes here' : 'Short on coins? Tap Ask';
  S.since = S.t;
  S.wait = 0;
  guard = performance.now() + 260;
  drawPeople();
  drawOrder();
  say(S.cur.say);
  drawTray();
}
function leave() {
  for (const e of $('#laid').children) {
    e.classList.add('gone');
    e.style.transform += ' translateY(-46px)';
    setTimeout(() => e.remove(), 260);
  }
  S.cur = null;
  S.tray = [];
  S.n++;
  S.line.shift();
  enqueue();
  S.wait = 0.6;
  drawOrder();
  drawTray();
}
/** the sale is done: the change leaves the drawer, the customer's cash goes in */
function settle() {
  for (const p of S.tray) S.till[p.v]--;
  const cash = S.cur.cash.filter((v) => v in S.till);
  for (const v of cash) S.till[v]++;
  setTimeout(() => bump(cash), 60);
}

/* asking */
function askPanel(on, focus = true) {
  if (on && (S.phase != 'play' || !S.cur || S.reply || S.cur.kind == 'carol')) return;
  const was = !$('#ask').hidden;
  $('#ask').hidden = !on;
  for (const e of document.querySelectorAll('#bills,#coins,#till>.act')) e.inert = on;
  if (focus && was != on) $(on ? '#asks button' : '#askb').focus({ preventScroll: true });
}
function ask(x) {
  if (S.phase != 'play' || !S.cur || S.reply) return;
  askPanel(false);
  S.asked++;
  S.cur.asks = (S.cur.asks || 0) + 1;
  S.reply = { x, at: S.t + 0.55 };
  $('#name').textContent = 'You';
  say(`Meron ka bang ${WORD[x]}?`, 'me');
  sound('ask');
  mouths(0.5);
  if (!knows) {
    knows = true;
    keep('sukli-asked', 1);
    $('#hint').textContent = 'Your change goes here';
  }
}
function answer() {
  const { x } = S.reply,
    o = S.cur,
    p = S.line[0],
    many = o.asks > 2,
    k = o.pocket || (o.pocket = {}),
    top = o.cash[0];
  S.reply = null;
  $('#name').textContent = p.name;
  let got = null;
  if (x != 'small') got = fewest(x, k);
  else for (const b of [20, 50, 100, 200]) if (!got && b >= o.total && b < top) got = fewest(b, k);
  const cash = got ? paying(o, got) : o.cash,
    paid = sum(cash);
  if (paid != o.paid) {
    const all = [...o.cash, ...got];
    for (const v of got) k[v]--;
    for (const v of cash) all.splice(all.indexOf(v), 1);
    for (const v of all) k[v] = (k[v] || 0) + 1;
    S.got++;
    o.asked = true;
    o.cash = cash;
    o.paid = paid;
    o.change = paid - o.total;
    S.P = clamp(S.P + 7, 0, 100);
    say(
      o.kind == 'boss'
        ? 'Ay, meron pala!'
        : all.length
          ? 'Ay, meron! Eto na lang po.'
          : pick(['Meron po, eto.', 'Ay, meron!', 'Eto po, sakto.']),
    );
    if (o.kind == 'boss') o.kind = '';
    sound('tap', got[0]);
    buzz(12);
    drawOrder();
    $('#paid').classList.remove('pop');
    void $('#paid').offsetWidth;
    return $('#paid').classList.add('pop');
  }
  S.P -= many ? 8 : 3;
  sound('no');
  mouths();
  say(
    many
      ? 'Ang dami n’yo naman pong tanong.'
      : got
        ? 'Ayan na nga po.'
        : o.kind == 'exact'
          ? 'Sakto na po ’yan.'
          : p.kid
            ? 'Ito lang po bigay ni Mama.'
            : x == 'small'
              ? 'Ito lang po talaga.'
              : pick(['Wala po, eh.', 'Naku, wala po.', 'Ubos na po barya ko.']),
    many,
  );
}
function sorry() {
  if (S.phase != 'play' || !S.cur || S.reply) return;
  askPanel(false);
  S.P -= 10;
  S.lost++;
  S.streak = 0;
  S.tray = [];
  say('Ay, sige po. Sa susunod na lang.');
  gain('No sale', 1);
  sound('over');
  mouths(-2);
  leave();
}

function give() {
  if (S.phase != 'play' || !S.cur || S.reply || performance.now() < guard) return;
  const o = S.cur,
    g = traySum(),
    kid = S.line[0].kid,
    candy = S.tray.some((p) => p.v == 'k'),
    tubo = Math.max(1, Math.round(o.total * 0.2));
  const sulk = (t, p) => {
    S.P -= p;
    S.streak = 0;
    say(t, 1);
    sound('no');
    buzz([30, 40, 30]);
    const m = $('#mat');
    m.classList.remove('nope');
    void m.offsetWidth;
    m.classList.add('nope');
  };
  const need = (fewest(o.change, S.till) || { length: pieces(o.change) }).length;
  const done = (t, p) => {
    S.P = clamp(S.P + 13 + 3 * Math.min(8, need) + (S.t - S.since < 4.5 ? 5 : 0), 0, 100);
    S.served++;
    say(t);
    gain(p);
    sound('ok');
    buzz(15);
    mouths(7);
    settle();
    leave();
  };
  if (o.kind == 'carol') {
    if (g) {
      S.kita -= g;
      S.P = clamp(S.P + 30, 0, 100);
      S.served++;
      say('Ang babait ninyo, thank you!');
      gain(peso(-g));
      sound('ok');
      mouths(7);
    } else {
      say('Ang babarat ninyo, thank you!');
      sound('over');
      mouths(-5);
    }
    settle();
    return leave();
  }
  if (candy && !kid) return sulk('Barya po, hindi kendi.', 7);
  if (o.kind == 'keep' && g < o.change) {
    const tip = o.change - g;
    S.kita += tubo + tip;
    S.exact++;
    S.streak++;
    return done('Sige po, salamat!', `+${peso(tubo + tip)} with tip`);
  }
  if (g < o.change) return sulk(`Kulang po ng ${peso(o.change - g)}.`, 9);
  if (g > o.change) {
    const x = g - o.change;
    S.kita += tubo - x;
    S.gave += x;
    S.streak = 0;
    S.served++;
    S.P = clamp(S.P + 9, 0, 100);
    say(pick(['Uy, sobra! Salamat!', 'Ang bait n’yo naman!']));
    gain(`${peso(x)} too much`, 1);
    sound('over');
    buzz(40);
    mouths(8);
    settle();
    return leave();
  }
  // "buo": you asked, and now there is one single piece to hand back, or nothing at all. A round amount is good too.
  const buo = !o.asked || o.change % 10 ? 0 : S.tray.length < 2 ? 5 : 2,
    wow = o.change ? 'buo' : 'sakto';
  S.exact++;
  S.streak++;
  const extra = clamp(S.streak - 2, 0, 5) + (candy ? 1 : 0) + buo;
  S.kita += tubo + extra;
  done(
    candy
      ? 'Yehey, kendi!'
      : buo
        ? `Ayos, ${wow}! Salamat.`
        : o.kind == 'boss'
          ? 'Uy, ang galing!'
          : pick(['Salamat po!', 'Ayos! Salamat.', 'Salamat, suki!']),
    buo
      ? `${wow == 'buo' ? 'Buo' : 'Sakto'}!  +${peso(tubo + extra)}`
      : S.streak > 2
        ? `${S.streak} in a row  +${peso(tubo + extra)}`
        : `+${peso(tubo + extra)}`,
  );
}
function finish(left) {
  askPanel(false, false);
  S.reply = null;
  S.phase = 'end';
  S.left = left;
  S.cur = null;
  S.tray = [];
  if (left) S.P = 0;
  else S.t = LEN;
  S.top = S.kita > best;
  if (S.top) {
    best = S.kita;
    keep('sukli-best2', best);
  }
  drawHud();
  drawTray();
  sound('end');
  say(left ? 'Sa kabila na lang tayo!' : 'Ay, sarado na?', left);
  if (left) mouths(-6);
  setTimeout(() => {
    if (S.phase == 'end') show();
  }, 1100);
}
const RANK = [
  [170, 'Aling Nena level'],
  [105, 'Suki ng buong barangay'],
  [60, 'Mabilis magsukli'],
  [25, 'Marunong nang magsukli'],
  [-1e9, 'Bantay lang muna'],
];
const HERO =
  '<div id="hero" aria-hidden="true">' +
  [1000, 500, 200, 100, 50]
    .map((v, i) => `<img class="bill" src="n${v}.webp" alt="" style="transform:rotate(${-22 + i * 9.5}deg)">`)
    .join('') +
  [
    [20, 54, 23],
    [10, 69, 20.5],
    [5, 81, 18.5],
    [1, 63, 16.5],
  ]
    .map(
      ([v, x, w], i) =>
        `<img class="c" src="c${v}.webp" alt="" style="left:${x}%;width:${w}%;bottom:${[13, 3, 16, -5][i]}%">`,
    )
    .join('') +
  '</div>';
function show() {
  const p = S.phase,
    b = $('#body');
  b.className = p;
  $('#app').classList.toggle('play', p == 'play');
  $('#panel').inert = p == 'play';
  for (const q of ['#top', '#cust', '#order', '#mat', '#till']) $(q).inert = p != 'play';
  if (p == 'start')
    b.innerHTML = `<div><h1 lang="fil">Sukli</h1><p class="lead">Give every customer the right change before the line runs out of patience.</p></div>${HERO}<ul class="how"><li>Tap money to lay it out or take it back.</li><li>Your drawer can run out of coins.</li><li>Short? Ask “Meron ka bang ₱50?”</li><li>Kids take candy as ₱1. Grown-ups won’t.</li></ul>`;
  if (p == 'pause')
    b.innerHTML = '<div><h2>Paused</h2><p class="lead">The line is right where you left it.</p></div>';
  if (p == 'end')
    b.innerHTML = `<h2>${S.left ? `The line left after ${Math.round(S.t)} seconds` : `<span lang="fil">${RANK.find((r) => S.kita >= r[0])[1]}</span>`}</h2><div><p class="sum">${peso(S.kita)}</p><p class="lead">${S.top ? 'Earned today. Your best so far.' : `Earned today. Your best is ${peso(best)}.`}</p></div><dl><dt>Customers served</dt><dd>${S.served}</dd><dt>Exact change</dt><dd>${S.exact}</dd><dt>Asks that worked</dt><dd>${S.asked ? S.got + ' of ' + S.asked : 0}</dd><dt>Given away by mistake</dt><dd>${peso(S.gave)}</dd></dl>`;
  if (p == 'end') $('#panel').focus({ preventScroll: true });
  $('#start').textContent = {
    start: 'Open the store',
    pause: 'Continue',
    end: 'Play again',
    play: 'Open the store',
  }[p];
}
const pause = () => {
  if (S.phase == 'play') {
    S.phase = 'pause';
    show();
  }
};

let last = 0;
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (S.phase == 'play') {
    S.t += dt;
    if (S.reply) {
      if (S.t >= S.reply.at) answer();
    } else if (S.cur) S.P -= dt * (3 + (4.3 * S.t) / LEN);
    else if ((S.wait -= dt) <= 0) serveNext();
    if (S.P <= 0) {
      S.P = 0;
      finish(true);
    } else if (S.t >= LEN) finish(false);
    else drawHud();
  }
  requestAnimationFrame(tick);
}

/* controls */
const key = (v) =>
  `<button type="button" id="m${v}" data-v="${v}" aria-label="${v == 'k' ? 'Candy, worth ₱1 to kids' : peso(v)}">${pic(v)}${v >= 50 ? '' : v == 'k' ? 'Candy' : peso(v)}<span class="n"></span></button>`;
$('#asks').innerHTML = [...ASK, 'small']
  .map(
    (x) =>
      `<button type="button" data-x="${x}">${x == 'small' ? '<span lang="fil">mas<br>maliit</span>' : `<span class="stk">${x < 5 ? pic(1).repeat(x) : pic(x)}</span>${peso(x)}`}</button>`,
  )
  .join('');
$('#bills').innerHTML = TILL.slice(0, 4).map(key).join('');
$('#coins').innerHTML = TILL.slice(4).map(key).join('');
const add = (v) => {
  if (S.phase != 'play' || !S.cur || S.tray.length > 29) return;
  if (left(v) < 1) {
    if (v == 'k') sound('no');
    else askPanel(true);
    return;
  }
  S.tray.push({ id: ++id, v });
  S.tray.sort((a, b) => TILL.indexOf(a.v) - TILL.indexOf(b.v) || a.id - b.id);
  sound('tap', v);
  drawTray();
};
$('#till').addEventListener('click', (e) => {
  const v = e.target.closest('button')?.dataset.v;
  if (v) add(v == 'k' ? v : +v);
});
$('#laid').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.classList.contains('gone')) return;
  const p = S.tray.find((p) => p.id == b.dataset.id);
  if (p) {
    S.tray = S.tray.filter((q) => q != p);
    sound('tap', p.v);
    drawTray();
  }
});
$('#clr').addEventListener('click', () => {
  S.tray = [];
  drawTray();
});
$('#give').addEventListener('click', give);
$('#askb').addEventListener('click', () => askPanel(true));
$('#askx').addEventListener('click', () => askPanel(false));
$('#askn').addEventListener('click', sorry);
$('#asks').addEventListener('click', (e) => {
  const x = e.target.closest('button')?.dataset.x;
  if (x) ask(x == 'small' ? x : +x);
});
$('#start').addEventListener('click', () => {
  if (S.phase == 'pause') {
    S.phase = 'play';
    sound('open');
    show();
  } else open();
});
const drawMute = () => {
  $('#mute').setAttribute('aria-pressed', mute);
};
$('#mute').addEventListener('click', () => {
  mute = !mute;
  keep('sukli-mute', mute ? 1 : 0);
  drawMute();
});
addEventListener('keydown', (e) => {
  if (S.phase != 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (!$('#ask').hidden) {
    const x = [...ASK, 'small'][(+e.key + 9) % 10];
    if (e.key >= '0' && e.key <= '9') ask(x);
    else if (e.key == 'Escape') askPanel(false);
    return;
  }
  if (e.key == 'a') return askPanel(true);
  const v = { 1: 1, 2: 5, 3: 10, 4: 20, 5: 50, 6: 100, 7: 200, 8: 500, 9: 'k' }[e.key];
  if (v) add(v);
  else if (e.key == 'Enter') {
    e.preventDefault();
    if (!e.repeat) give();
  } else if (e.key == 'Backspace') {
    S.tray = [];
    drawTray();
  } else if (e.key == 'Escape') pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
new ResizeObserver(() => {
  if (S.cur) {
    drawOrder();
    drawTray();
  }
}).observe($('#app'));

/* start */
drawMute();
show();
drawTray();
drawHud();
requestAnimationFrame((t) => {
  last = t;
  tick(t);
});
