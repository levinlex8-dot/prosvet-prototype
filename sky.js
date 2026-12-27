// Each set of seven stars traces one figure. Coordinates share a 600 × 240 sky.
const figures = [
  [[49,113],[77,75],[122,62],[153,90],[181,126],[127,159],[89,133]],
  [[237,127],[274,93],[297,47],[322,84],[359,102],[343,147],[296,178]],
  [[411,71],[458,109],[501,125],[554,94],[530,147],[484,178],[446,153]]
];
const perSky = figures.flat().length;
const storagePrefix = 'prosvet.stars.';

export function localDay(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
}

// Separate keys keep simultaneous sessions independent. A sound earns at most
// one star per timbre per local day. A breath session earns its elapsed minutes.
export function recordPractice(kind, value) {
  const day = localDay();
  const id = kind === 'sound' ? value : crypto.randomUUID();
  const key = storagePrefix + day + '.' + kind + '.' + id;
  const points = kind === 'sound' ? 1 : value;
  try {
    if (localStorage.getItem(key) !== null) return 0;
    localStorage.setItem(key, String(points));
    return points;
  } catch {
    return null;
  }
}

export function progress(entries, course) {
  const byDay = new Map();
  function add(day, points) {
    byDay.set(day, (byDay.get(day) || 0) + points);
  }
  const journalDays = new Set(entries.map(entry => entry.day || localDay(new Date(entry.date))));
  for (const day of journalDays) add(day, 1);
  for (const day of course.days) add(day, 1);
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(storagePrefix)) continue;
      const day = key.slice(storagePrefix.length).split('.')[0];
      const points = Number(localStorage.getItem(key));
      if ([1, 3, 5].includes(points)) add(day, points);
    }
  } catch {
    // The rest of the app can still display the sky with storage disabled.
  }

  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - 6 + index);
    return { date, points: byDay.get(localDay(date)) || 0 };
  });
  // Earlier versions stored only the number of completed days. Count them
  // towards the lifetime sky without inventing dates for the weekly chart.
  const total = [...byDay.values()].reduce((sum, n) => sum + n, course.legacy);
  return { total, week, last: Math.max(0, Math.ceil(total / perSky) - 1) };
}

function starMap(count) {
  let index = 0;
  let lines = '';
  let stars = '';
  for (const figure of figures) {
    for (const [position, [x, y]] of figure.entries()) {
      const lit = index < count;
      if (position) {
        const [fromX, fromY] = figure[position - 1];
        lines += `<line x1="${fromX}" y1="${fromY}" x2="${x}" y2="${y}" class="${lit ? 'joined' : ''}"/>`;
      }
      const state = lit ? 'lit' : index === count ? 'next' : 'waiting';
      stars += `<g transform="translate(${x} ${y})" class="sky-star ${state}">
        <circle r="6"/>
        <path d="M0 -15 Q1.6 -2 12 0 Q1.6 2 0 15 Q-1.6 2 -12 0 Q-1.6 -2 0 -15Z"/>
      </g>`;
      index++;
    }
  }
  return `<svg class="star-map" viewBox="0 0 600 240" aria-hidden="true">${lines}${stars}</svg>`;
}

export function skyBanner(t, { total, last }) {
  return `<a href="#sky" class="sky-banner">
    <div><h2>${t('sky')} <span aria-hidden="true">↗</span></h2>
      <p>${total ? t('stars') + ' · ' + total : t('firstStar')}</p></div>
    ${starMap(total - last * perSky)}
  </a>`;
}

export function drawSky(root, t, dateLabel, data) {
  const { total, last, week } = data;
  const highest = Math.max(1, ...week.map(day => day.points));
  const active = week.filter(day => day.points).length;
  const days = week.map(({date, points}) => {
    const label = dateLabel(date, { day: 'numeric', month: 'long' });
    return `<li aria-label="${label} · ${t('points')} ${points}">
      <strong>${points}</strong><div><i ${points ? '' : 'hidden'} style="height:${points / highest * 100}%"></i></div>
      <span>${dateLabel(date, { weekday: 'short' })}</span></li>`;
  }).join('');
  const ways = ['sound','breath','journal','course'].map((route) =>
    `<a href="#${route}"><span><strong>${t(route)}</strong>${t(route + 'Rule')}</span><b aria-hidden="true">→</b></a>`).join('');
  root.innerHTML = `<a class="sky-back" href="#home">← ${t('home')}</a>
    <section class="sky-view">
      <div class="sky-intro">
        <h1>${t('sky')}</h1><p>${t('moreStars')}</p>
        <dl class="sky-stats">
          <div><dt>${t('points')}</dt><dd>${total}</dd></div>
          <div><dt>${t('constellations')}</dt><dd>${Math.floor(total / 7)}</dd></div>
        </dl>
        <a class="primary" href="#sound">${t('listenNow')}</a>
      </div>
      <div class="sky-atlas">
        <div id="map"></div>
        <div class="sky-controls">
          <button type="button" class="icon-button" id="earlier" aria-label="${t('earlier')}" ${last ? '' : 'hidden'}>←</button>
          <span id="sky-caption" aria-live="polite"></span>
          <button type="button" class="icon-button" id="later" aria-label="${t('later')}" ${last ? '' : 'hidden'}>→</button>
        </div>
      </div>
    </section>
    <div class="sky-details">
      <section class="card"><h2>${t('week')}</h2><p>${t('activeDays')} · ${active}/7</p>
        <ol class="week-chart">${days}</ol>
        <p>${t('skyStorage')}</p>
      </section>
      <section class="card"><h2>${t('earn')}</h2><div class="sky-ways">${ways}</div></section>
    </div>`;
  const earlier = root.querySelector('#earlier');
  const later = root.querySelector('#later');
  let current = last;
  function show(index) {
    current = index;
    const count = Math.min(perSky, total - current * perSky);
    root.querySelector('#map').innerHTML = starMap(count);
    const page = last ? t('skyPage') + ' ' + (current + 1) + ' · ' : '';
    root.querySelector('#sky-caption').textContent = page + t('stars') + ' ' + count + '/' + perSky;
    earlier.disabled = current === 0;
    later.disabled = current === last;
  }
  earlier.onclick = () => show(current - 1);
  later.onclick = () => show(current + 1);
  show(last);
}
