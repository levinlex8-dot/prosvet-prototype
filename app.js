import { drawSky, localDay, progress, recordPractice, skyBanner } from './sky.js';
import { languages, translate } from './i18n.js';

const root = document.querySelector('#main');
const languageSelect = document.querySelector('#language');
const languageDialog = document.querySelector('#language-dialog');
const navigation = ['home', 'sound', 'breath', 'journal', 'practice'];
const pages = [...navigation, 'course', 'sky'];
const locales = { ru: 'ru-RU', en: 'en-GB', ja: 'ja-JP', id: 'id-ID' };
const moods = ['calm', 'tired', 'restless', 'bright'];
const journalFields = ['thoughts', 'gratitude', 'intention'];
const sounds = {
  bowl: { partials: [[168,.65],[421,.3],[693,.12],[990,.06]], duration: 12 },
  chime: { partials: [[495,.7],[742,.3],[1333,.15],[1890,.09]], duration: 6 },
  gong: { partials: [[81,.6],[147,.32],[224,.2],[399,.15],[612,.08]], duration: 18 }
};
const icons = {
  home: '<path d="m3 11 9-7 9 7v9h-6v-6H9v6H3z"/>',
  sound: '<path d="M3 11v2m4-6v10m5-13v16m5-13v10m4-6v2"/>',
  breath: '<path d="M3 8h12a3 3 0 1 0-3-3M3 12h16a2 2 0 1 1-2 2M3 16h9a2 2 0 1 1-2 2"/>',
  journal: '<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18m3-12h5m-5 4h5"/>',
  practice: '<path d="M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z"/>',
  course: '<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 3v6m8-6v6M4 11h16m-11 5h6"/>',
  fullscreen: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/>',
  collapse: '<path d="M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5"/>',
  install: '<path d="M12 3v12m-4-4 4 4 4-4M5 15v5h14v-5"/>',
  arrow: '<path d="M4 12h15m-5-5 5 5-5 5"/>'
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const iconBox = (name) => `<span class="icon-box">${icon(name)}</span>`;

function read(name, fallback) {
  try { return JSON.parse(localStorage.getItem('prosvet.' + name)) ?? fallback; }
  catch { return fallback; }
}
function write(name, value) {
  try { localStorage.setItem('prosvet.' + name, JSON.stringify(value)); return true; }
  catch { return false; }
}

let language = read('language', null);
let pendingFocus = false;
let audioContext;
let activeSound;
let tick;
let orbitAnimation;

const t = (key) => translate(language || 'ru', key);
const dateLabel = (date, options) => new Intl.DateTimeFormat(locales[language || 'ru'], options).format(date);
const durationLabel = (value, unit) => new Intl.NumberFormat(locales[language || 'ru'], {
  style: 'unit', unit, unitDisplay: 'short'
}).format(value);
const minutesLabel = (value) => durationLabel(value, 'minute');
const page = () => pages.find((item) => location.hash.split('/')[0] === '#' + item) || 'home';
const heading = (title, intro) => `<div class="page-heading"><h1>${t(title)}</h1><p>${t(intro)}</p></div>`;
const action = (route, key, kind = 'secondary') => `<a class="${kind}" href="#${route}">${t(key)}</a>`;
const selectOptions = (keys, blank = false) => (blank ? `<option value="">${t('choose')}</option>` : '') +
  keys.map((key) => `<option value="${key}">${t(key)}</option>`).join('');

function courseState() {
  const saved = read('course', 0);
  if (Array.isArray(saved?.days)) return saved;
  const legacy = Math.min(21, Math.max(0, Math.floor(Number(saved) || 0)));
  return { legacy, days: [] };
}

function skyProgress() {
  return progress(read('entries', []), courseState());
}

function showReward(points) {
  const reward = root.querySelector('.reward');
  if (points === null) {
    reward.textContent = t('storageError');
    return;
  }
  if (!points) {
    reward.textContent = t('alreadyEarned');
    return;
  }
  const total = skyProgress().total;
  const completed = Math.floor(total / 7) > Math.floor((total - points) / 7);
  const title = completed ? t('newFigure') : t('newStars');
  reward.innerHTML = `<a href="#sky"><strong>✦ +${points}</strong> ${title} <span>${t('sky')} →</span></a>`;
}

function home() {
  const seen = read('messageDate', null) === localDay();
  const day = new Date();
  const dayIndex = Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 86400000);
  const message = t('messages')[dayIndex % t('messages').length];
  const cards = ['sound','breath','journal'].map((name) =>
    `<a class="destination" href="#${name}">${iconBox(name)}<h3>${t(name)}</h3><p>${t(name + 'Short')}</p></a>`).join('');
  root.innerHTML = `
    <section class="hero">
      <img class="hero-art" src="assets/bowl.jpg" alt="" fetchpriority="high">
      <div class="hero-content"><p class="eyebrow">${t('space')}</p><h1>${t('hero')}</h1>
      <p>${t('heroCopy')}</p><a class="primary" href="#practice">${t('heroAction')} ${icon('arrow')}</a></div>
    </section>
    ${skyBanner(t, skyProgress())}
    <div class="section home-grid">
      <section><h2>${t('explore')}</h2><div class="card-grid">${cards}</div></section>
      <section class="message">${iconBox('practice')}<h2>${t('message')}</h2>
      <p id="message-intro" ${seen ? 'hidden' : ''}>${t('messagePrompt')}</p>
      <blockquote id="daily-message" aria-live="polite">${seen ? message : ''}</blockquote>
      <button id="reveal" class="secondary" type="button" ${seen ? 'hidden' : ''}>${t('reveal')}</button></section>
    </div>`;
  root.querySelector('#reveal').onclick = () => {
    write('messageDate', localDay());
    const quote = root.querySelector('#daily-message');
    quote.textContent = message;
    quote.tabIndex = -1;
    quote.focus();
    root.querySelector('#message-intro').hidden = true;
    root.querySelector('#reveal').hidden = true;
  };
}

function stopAudio(tail = .16) {
  if (!activeSound) return;
  const { envelope, nodes, timeout, button } = activeSound;
  clearTimeout(timeout);
  const now = audioContext.currentTime;
  envelope.gain.cancelScheduledValues(now);
  envelope.gain.setTargetAtTime(0, now, .025);
  for (const node of nodes) node.stop(now + tail);
  nodes.at(-1).onended = () => envelope.disconnect();
  button.textContent = t('play');
  button.setAttribute('aria-pressed', 'false');
  activeSound = undefined;
}

async function playSound(key, button) {
  const alreadyPlaying = activeSound?.button === button;
  stopAudio();
  if (alreadyPlaying) return;
  try {
    audioContext ??= new AudioContext();
    await audioContext.resume();
    if (!button.isConnected) return;
    stopAudio();
    root.querySelector('.reward').replaceChildren();
    const { partials, duration } = sounds[key];
    const start = audioContext.currentTime;
    const envelope = audioContext.createGain();
    envelope.gain.setValueAtTime(.42, start);
    envelope.connect(audioContext.destination);
    const nodes = partials.map(([frequency, level], index) => {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      const strike = start + (key === 'chime' ? index * .15 : 0);
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001, strike);
      gain.gain.exponentialRampToValueAtTime(level * .18, strike + .035);
      gain.gain.exponentialRampToValueAtTime(.0001, strike + duration * (1 - index * .12));
      oscillator.connect(gain).connect(envelope);
      oscillator.start(strike);
      return oscillator;
    });
    const timeout = setTimeout(() => {
      stopAudio();
      showReward(recordPractice('sound', key));
    }, duration * 1000);
    activeSound = { button, timeout, nodes, envelope };
    button.textContent = t('stop');
    button.setAttribute('aria-pressed', 'true');
  } catch {
    const status = root.querySelector('#audio-status');
    if (status) status.textContent = t('audioError');
  }
}

function sound() {
  const tracks = Object.keys(sounds).map((key) => `<article class="card track">
    <div><h3>${t(key)}</h3><p>${t(key + 'Description')} · ${durationLabel(sounds[key].duration, 'second')}</p></div>
    <button class="secondary" data-sound="${key}" aria-pressed="false">${t('play')}</button>
    </article>`).join('');
  root.innerHTML = heading('soundTitle', 'soundIntro') + tracks + `<div class="reward" role="status"></div><p class="status" id="audio-status" role="status"></p>
    <section class="section"><h2>${t('gift')}</h2><div class="card-grid">
    ${meditationCard('shortMeditation', 1)}${meditationCard('longMeditation', 5)}</div></section>`;
  for (const button of root.querySelectorAll('[data-sound]')) {
    button.onclick = () => playSound(button.dataset.sound, button);
  }
}
function meditationCard(key, duration) {
  return `<article class="card"><h3>${t(key)} · ${minutesLabel(duration)}</h3>
    <p>${t('meditateIntro')}</p><div class="actions"><a class="secondary" href="#breath/${duration}">${t('start')}</a></div></article>`;
}

function breath() {
  const duration = Number(location.hash.split('/')[1]);
  root.innerHTML = heading('breath', 'breathIntro') + `
    <section class="card room">
      <div class="orbit-wrap"><div class="orbit"></div><span class="phase" aria-live="polite">${t('ready')}</span></div>
      <label>${t('time')} <select id="duration" style="width:auto">
        ${[1,3,5].map((minutes) => `<option value="${minutes}" ${minutes === duration ? 'selected' : ''}>${minutesLabel(minutes)}</option>`).join('')}
      </select></label>
      <p id="clock" aria-hidden="true"></p><div class="actions"><button id="toggle" class="primary">${t('start')}</button>
      <button id="reset" class="secondary" disabled>${t('reset')}</button></div>
      <div class="reward" role="status"></div>
    </section>`;
  const phase = root.querySelector('.phase');
  const durationSelect = root.querySelector('#duration');
  const orbit = root.querySelector('.orbit');
  const clock = root.querySelector('#clock');
  const toggle = root.querySelector('#toggle');
  const reset = root.querySelector('#reset');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let previous = 0;
  let started;
  function refresh() {
    const total = Number(durationSelect.value) * 60000;
    const elapsed = Math.min(total, previous + (started === undefined ? 0 : performance.now() - started));
    const remaining = Math.ceil((total - elapsed) / 1000);
    clock.textContent = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0');
    let label = t('ready');
    if (elapsed === total) {
      clearInterval(tick);
      orbitAnimation?.cancel();
      started = undefined;
      previous = total;
      label = t('complete');
      showReward(recordPractice('breath', Number(durationSelect.value)));
      toggle.textContent = t('start');
      durationSelect.disabled = false;
    } else if (started !== undefined || elapsed) {
      label = elapsed % 10000 < 4000 ? t('inhale') : t('exhale');
    }
    if (phase.textContent !== label) phase.textContent = label;
  }
  toggle.onclick = () => {
    if (started !== undefined) {
      previous += performance.now() - started;
      started = undefined;
      clearInterval(tick);
      orbitAnimation?.pause();
      toggle.textContent = t('resume');
    } else {
      if (previous >= Number(durationSelect.value) * 60000) previous = 0;
      if (!reduceMotion) {
        orbitAnimation?.cancel();
        orbitAnimation = orbit.animate([
          { transform: 'scale(.8)', easing: 'ease-in-out' },
          { transform: 'scale(1.13)', offset: .4, easing: 'ease-in-out' },
          { transform: 'scale(.8)' }
        ], { duration: 10000, iterations: Infinity });
        orbitAnimation.currentTime = previous % 10000;
      }
      root.querySelector('.reward').replaceChildren();
      started = performance.now();
      tick = setInterval(refresh, 90);
      durationSelect.disabled = true;
      reset.disabled = false;
      toggle.textContent = t('pause');
    }
    refresh();
  };
  reset.onclick = () => {
    clearInterval(tick);
    orbitAnimation?.cancel();
    started = undefined;
    previous = 0;
    durationSelect.disabled = false;
    root.querySelector('.reward').replaceChildren();
    reset.disabled = true;
    toggle.textContent = t('start');
    refresh();
  };
  durationSelect.onchange = () => reset.onclick();
  refresh();
}

function journal() {
  root.innerHTML = heading('journal','journalIntro') + `
    <form class="card journal">
      <label>${t('mood')}<select name="mood">${selectOptions(moods, true)}</select></label>
      <div class="settings-grid journal-fields">${journalFields.map((key) => `<label>${t(key)}<textarea name="${key}" maxlength="1600"></textarea></label>`).join('')}</div>
      <div class="actions"><button class="primary">${t('save')}</button></div>
      <p class="status" role="status"></p>
      <div class="reward" role="status"></div>
    </form>
    <section class="section"><h2>${t('entries')}</h2><div id="entries"></div></section>`;
  const form = root.querySelector('form');
  const entries = root.querySelector('#entries');
  function showEntries() {
    const data = read('entries', []);
    entries.replaceChildren();
    if (!data.length) {
      const empty = document.createElement('p');
      empty.textContent = t('empty');
      entries.append(empty);
    }
    for (const entry of data.slice().reverse()) {
      const card = document.createElement('article');
      card.className = 'card entry';
      const title = document.createElement('h3');
      const mood = moods.includes(entry.mood) ? ' · ' + t(entry.mood) : '';
      title.textContent = dateLabel(new Date(entry.date), { dateStyle: 'medium' }) + mood;
      card.append(title);
      for (const field of journalFields) {
        if (!entry[field]) continue;
        const paragraph = document.createElement('p');
        const label = document.createElement('strong');
        label.textContent = t(field) + ' · ';
        paragraph.append(label, entry[field]);
        card.append(paragraph);
      }
      entries.append(card);
    }
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    const data = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
    const status = form.querySelector('.status');
    if (!Object.values(data).some(Boolean)) { status.textContent = t('noEntry'); return; }
    const now = new Date();
    const day = localDay(now);
    const entries = read('entries', []);
    const earned = entries.some(entry => (entry.day || localDay(new Date(entry.date))) === day);
    const items = [...entries, { ...data, date: now.toISOString(), day }];
    if (!write('entries', items)) { status.textContent = t('storageError'); return; }
    form.reset();
    status.textContent = t('saved');
    showReward(earned ? 0 : 1);
    showEntries();
  };
  showEntries();
}

function practice() {
  const prior = read('practice', {});
  const selected = prior.date === localDay() && moods.includes(prior.mood) &&
    ['attention', 'rest', 'reflect'].includes(prior.goal) && [1,3,5].includes(prior.duration);
  root.innerHTML = heading('practiceTitle','practiceIntro') + `
    <form class="card">
      <div class="settings-grid">
        <label>${t('mood')}<select name="mood" required>${selectOptions(moods, true)}</select></label>
        <label>${t('goal')}<select name="goal" required>${selectOptions(['attention','rest','reflect'], true)}</select></label>
        <label>${t('time')}<select name="duration">${[1,3,5].map((n) => `<option value="${n}">${minutesLabel(n)}</option>`).join('')}</select></label>
      </div>
      <div class="actions"><button class="primary">${t('match')}</button></div>
      <div id="result" aria-live="polite"></div>
    </form>
    <section class="section"><h2>${t('gift')}</h2><div class="card-grid">
      ${meditationCard('shortMeditation', 1)}${meditationCard('longMeditation', 5)}
      <article class="card"><h3>${t('course')}</h3><p>${t('courseIntro')}</p><div class="actions">${action('course','start')}</div></article>
    </div></section>
    <section class="section"><h2>${t('sessions')}</h2><div class="card-grid">
      ${['individual','group','weekly'].map((key) => `<article class="card"><h3>${t(key)}</h3><p>${t(key + 'Info')}</p>
        <div class="actions"><button class="secondary" data-session="${key}">${t('booking')}</button></div></article>`).join('')}
    </div></section>
    <dialog id="session"><h2></h2><p>${t('bookingPreview')}</p><form method="dialog"><button class="secondary">${t('close')}</button></form></dialog>`;
  const form = root.querySelector('form');
  const result = root.querySelector('#result');
  function showPlan({ mood, goal, duration }) {
    const first = mood === 'restless' || goal === 'attention' ? 'breath' : 'sound';
    const second = goal === 'reflect' || mood === 'bright' ? 'journal' : (first === 'breath' ? 'sound' : 'breath');
    const plan = [first, second];
    if (duration > 1 && !plan.includes('journal')) plan.push('journal');
    result.innerHTML = `<h2 class="section">${t('practiceTitle')} · ${minutesLabel(duration)}</h2>
      <ol class="lesson-list">${plan.map((key) => {
        const route = key === 'breath' ? 'breath/' + duration : key;
        return '<li>' + action(route, key) + '</li>';
      }).join('')}</ol>`;
  }
  if (selected) {
    for (const field of ['mood','goal','duration']) form.elements[field].value = prior[field];
    showPlan(prior);
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    data.duration = Number(data.duration);
    data.date = localDay();
    write('practice', data);
    showPlan(data);
  };
  const dialog = root.querySelector('#session');
  for (const button of root.querySelectorAll('[data-session]')) {
    button.onclick = () => {
      dialog.querySelector('h2').textContent = t(button.dataset.session);
      dialog.showModal();
    };
  }
}

function course() {
  root.innerHTML = heading('course', 'courseIntro') + action('practice','practice') + '<section class="card section" id="course-content"></section>';
  const content = root.querySelector('#course-content');
  const state = courseState();
  const count = state.legacy + state.days.length;
  const next = count + 1;
  const phase = Math.floor(count / 7);
  const completed = count === 21;
  const prompt = t('coursePrompts')[count % 7];
  const phaseNote = t('coursePhases')[phase];
  const day = language === 'ja' ? next + '日目' : t('day') + ' ' + next;
  content.innerHTML = `<h2>${completed ? t('courseDone') : day}</h2>
    ${completed ? '' : `<p>${prompt} ${phaseNote}</p>`}
    <div><progress class="progress" max="21" value="${count}" aria-label="${t('completedDays')}"></progress>
    <p>${t('completedDays')} · ${count}/21</p></div>
    ${completed ? '' : `<div class="actions">${action('breath','breath')}<button class="primary" id="finish">${t('finishDay')}</button></div>
    <p class="status" role="status"></p>`}
    <div class="reward" role="status"></div>`;
  if (!completed) content.querySelector('#finish').onclick = () => {
    const latest = courseState();
    if (latest.legacy + latest.days.length !== count) {
      course();
      return;
    }
    if (!write('course', { legacy: state.legacy, days: [...state.days, localDay()] })) {
      content.querySelector('.status').textContent = t('storageError');
      return;
    }
    course();
    showReward(1);
    root.querySelector('#course-content h2').tabIndex = -1;
    root.querySelector('#course-content h2').focus();
  };
}

function sky() {
  drawSky(root, t, dateLabel, skyProgress());
}

const views = {home, sound, breath, journal, practice, course, sky};
function render() {
  stopAudio();
  clearInterval(tick);
  orbitAnimation?.cancel();
  document.documentElement.lang = language || 'ru';
  languageSelect.value = language || 'ru';
  document.querySelectorAll('[data-text]').forEach((item) => item.textContent = t(item.dataset.text));
  document.querySelectorAll('[data-aria]').forEach((item) => item.setAttribute('aria-label', t(item.dataset.aria)));
  const route = page();
  const today = new Date();
  const date = document.querySelector('#today');
  date.dateTime = localDay().split('-').map((part) => part.padStart(2, '0')).join('-');
  date.textContent = dateLabel(today, { day: 'numeric', month: 'long', weekday: 'long' });
  const current = { course: 'practice', sky: 'home' }[route] || route;
  document.querySelector('#nav').innerHTML = navigation.map((name) =>
    `<a class="nav-link" href="#${name}" ${name === current ? 'aria-current="page"' : ''}>
      ${icon(name)}<span>${t(name)}</span></a>`).join('');
  updateAppControls();
  views[route]();
  if (pendingFocus) {
    root.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    pendingFocus = false;
  }
}
function setLanguage(value) {
  const draft = page() === 'journal' ? new FormData(root.querySelector('form')) : undefined;
  language = value;
  write('language', value);
  render();
  if (draft) for (const [field, content] of draft) root.querySelector('form').elements[field].value = content;
}
const fullscreen = document.querySelector('#fullscreen');
const install = document.querySelector('#install');
const installDialog = document.querySelector('#install-dialog');
const appStatus = document.querySelector('#app-status');
const standalone = matchMedia('(display-mode: standalone)');
let installPrompt;
let installed = false;
let immersive = false;

function updateAppControls() {
  const full = Boolean(document.fullscreenElement) || immersive;
  const fullLabel = t(full ? 'exitFullscreen' : 'fullscreen');
  fullscreen.innerHTML = icon(full ? 'collapse' : 'fullscreen');
  fullscreen.setAttribute('aria-label', fullLabel);
  fullscreen.setAttribute('aria-pressed', String(full));
  fullscreen.title = fullLabel;
  install.innerHTML = icon('install');
  install.title = t('install');
  install.setAttribute('aria-label', t('install'));
  install.hidden = installed || standalone.matches || navigator.standalone === true;
}

fullscreen.onclick = async () => {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
  } else if (immersive) {
    immersive = false;
  } else if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
    try { await document.documentElement.requestFullscreen(); }
    catch { immersive = true; }
  } else {
    immersive = true;
  }
  document.documentElement.classList.toggle('immersive', immersive);
  if (immersive) appStatus.textContent = t('immersiveStatus');
  else appStatus.textContent = '';
  updateAppControls();
};
document.addEventListener('fullscreenchange', updateAppControls);
standalone.addEventListener('change', updateAppControls);
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
});
window.addEventListener('appinstalled', () => {
  installPrompt = undefined;
  installed = true;
  updateAppControls();
});
install.onclick = async () => {
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = undefined;
    try { await prompt.prompt(); return; }
    catch { /* Show the browser's manual installation steps below. */ }
  }
  const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  document.querySelector('#install-instructions').textContent = t(iOS ? 'installIOS' : 'installOther');
  installDialog.showModal();
};
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    // All online functionality works independently of the offline cache.
  });
}
document.querySelector('.skip').onclick = (event) => { event.preventDefault(); root.focus(); };
languageSelect.onchange = () => setLanguage(languageSelect.value);
languageDialog.addEventListener('close', () => {
  if (languages.includes(languageDialog.returnValue)) setLanguage(languageDialog.returnValue);
});
window.addEventListener('storage', (event) => {
  if (event.key && !event.key.startsWith('prosvet.')) return;
  if (page() === 'sky') sky();
  if (page() === 'home') {
    const banner = root.querySelector('.sky-banner');
    if (banner) banner.outerHTML = skyBanner(t, skyProgress());
  }
});
window.addEventListener('hashchange', () => { pendingFocus = true; render(); });
if (!languages.includes(language)) language = null;
render();
if (!language) languageDialog.showModal();
