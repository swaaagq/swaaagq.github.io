import { createStage } from './stage.js?v=8';

const doc = document.documentElement;
const canvas = document.querySelector('#stage');
const themeColor = document.querySelector('meta[name=theme-color]');
const sections = Array.from(document.querySelectorAll('.panel'));
const navLinks = Array.from(document.querySelectorAll('.header-nav a, .chapters a'));
const wipeElements = Array.from(document.querySelectorAll('[data-wipe]'));
const picker = document.querySelector('.edition-picker');
const autoplayButton = document.querySelector('[data-autoplay]');
const editionWord = document.querySelector('.hero-word');
const heroInfo = document.querySelector('.hero-info');
const heroIndex = document.querySelector('.hero-index');
const badge = document.querySelector('#edition-badge');
const description = document.querySelector('#edition-copy');
const editionDetail = document.querySelector('#edition-detail');
const announcement = document.querySelector('#edition-announcement');
const editionButtons = Array.from(document.querySelectorAll('[data-edition]'));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const pointer = { x: 0, y: 0 };
const mouse = { x: 0, y: 0 };
const editions = [
  {
    name: 'The Original',
    word: 'RED BULL',
    copy: 'Cobalt and silver meet on the curved shell.',
    detail: 'Scroll to see how the curve of the can changes the shape of the label and the reflections on it.',
  },
  {
    name: 'Red Edition',
    word: 'RED EDITION',
    copy: 'Cranberry red with silver bulls at the shoulder.',
    detail: 'An outlined RED wordmark and vertical lettering follow the curve of the can.',
  },
];

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => {
  const p = clamp((x - a) / (b - a));
  return p * p * (3 - 2 * p);
};
const easeInOut = (p) => p < .5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;

let width = 0, height = 0, canLength = 0, portrait = false;
let stage = null, lenis = null;
const hasEditionPreset = new URLSearchParams(location.search).get('edition') === 'red';
let current = Number(hasEditionPreset), activePanel = -1, lastScroll = -1;
let timer = Infinity, activeSwitch = null, queued = null, paused = hasEditionPreset;
let dirty = true;
let wipePositions = [];
let panelLayout = [];

function setLenis() {
  lenis?.destroy();
  lenis = !reduced.matches && window.Lenis ? new window.Lenis({
    lerp: .085, wheelMultiplier: .9, smoothWheel: true, autoRaf: false,
  }) : null;
  autoplayButton.hidden = reduced.matches;
}

function resize() {
  width = doc.clientWidth;
  height = window.innerHeight;
  portrait = width < 820 || width / height <= .9;
  canLength = portrait ? Math.min(width * .83, height * .44) : Math.min(width * .518, height * .84);
  doc.style.setProperty('--frame-height', `${height}px`);
  doc.style.setProperty('--can-length', `${canLength}px`);
  doc.style.setProperty('--grid-step', `${Math.max(44, width / 16)}px`);
  const scroll = window.scrollY;
  panelLayout = sections.map((section) => {
    const rect = section.getBoundingClientRect();
    return { top: rect.top + scroll, height: rect.height };
  });
  wipePositions = wipeElements.map((el) => {
    const rect = el.getBoundingClientRect();
    const fixed = Boolean(el.closest('.site-header'));
    return { el, fixed, x: (rect.left + rect.width / 2) / width, y: rect.top + rect.height / 2 + (fixed ? 0 : scroll) };
  });
  if (stage) {
    const title = editionWord.getBoundingClientRect();
    const center = title.top + title.height / 2;
    const top = heroIndex.getBoundingClientRect().bottom;
    const bottom = heroInfo.getBoundingClientRect().top;
    stage.resize(width, height, portrait, canLength, panelLayout, {
      center: center + scroll - panelLayout[0].top,
      capLimit: Math.max(24, 2 * Math.min(center - top, bottom - center) - 24),
    });
  }
  lenis?.resize();
  dirty = true;
}

function chapterProgress(scroll) {
  const index = Math.max(0, panelLayout.findLastIndex(panel => panel.top <= scroll));
  if (index === panelLayout.length - 1) return index;
  const start = panelLayout[index].top;
  return index + clamp((scroll - start) / (panelLayout[index + 1].top - start));
}

function setText(index, announce = false) {
  const edition = editions[index];
  const red = index === 1;
  doc.classList.toggle('red-edition', red);
  themeColor.content = red ? '#270e1b' : '#0e1b31';
  editionWord.textContent = edition.word;
  editionButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  if (announce) announcement.textContent = `${edition.name} selected.`;
}

function setWipe(progress, from, to, scroll) {
  const gate = smooth(0, .15, progress) * (1 - smooth(.85, 1, progress));
  for (const { el, fixed, x, y } of wipePositions) {
    const uvY = 1 - (y + (fixed ? scroll : 0)) / panelLayout[0].height;
    const wave = .045 * Math.sin(uvY * 7 + progress * Math.PI * 2) + .025 * Math.sin(uvY * 15 - progress * 9);
    const edge = 1.12 - 1.24 * progress + wave * gate;
    const next = x >= edge ? to : from;
    el.classList.toggle('wipe-red', next === 1);
    if (el.dataset.editionLabel && el.dataset.shownEdition !== String(next)) {
      const edition = editions[next];
      if (el.dataset.editionLabel === 'badge') badge.textContent = edition.name;
      else {
        description.textContent = edition.copy;
        editionDetail.textContent = edition.detail;
      }
      el.dataset.shownEdition = String(next);
    }
  }
}

function resetTimer(now = performance.now()) {
  timer = now + 4000;
}

function setEdition(index, manual = false, now = performance.now()) {
  if (activeSwitch || index === current) {
    if (manual) resetTimer(now);
    return;
  }
  if (reduced.matches || !stage) {
    current = index;
    stage?.setEdition(index);
    setText(index, manual);
    setWipe(0, index, index, window.scrollY);
    resetTimer(now);
    dirty = true;
    return;
  }
  activeSwitch = { from: current, to: index, start: now, swapped: false, textChanged: false, manual };
  dirty = true;
}

function goto(section, updateURL = true) {
  if (updateURL && location.hash !== '#' + section.id) history.pushState(null, '', '#' + section.id);
  if (lenis) lenis.scrollTo(section);
  else section.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth' });
}

function choose(index) {
  setAutoplayPaused(true);
  if (activeSwitch) {
    queued = index === activeSwitch.to ? null : index;
    return;
  }
  if (window.scrollY > height * .22) {
    queued = index;
    goto(sections[0]);
    return;
  }
  setEdition(index, true);
}

document.querySelector('[data-switch]').addEventListener('click', () => choose(1 - (activeSwitch?.to ?? current)));
editionButtons.forEach((button) => button.addEventListener('click', () => choose(Number(button.dataset.edition))));
function setAutoplayPaused(value) {
  paused = value;
  const label = paused ? 'Resume edition autoplay' : 'Pause edition autoplay';
  autoplayButton.setAttribute('aria-label', label);
  autoplayButton.title = label;
  autoplayButton.toggleAttribute('data-paused', paused);
  resetTimer();
}
autoplayButton.addEventListener('click', () => setAutoplayPaused(!paused));

for (const link of document.querySelectorAll('a[href^="#"]')) {
  const target = document.getElementById(link.hash.slice(1));
  if (!target) continue;
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    goto(target);
  });
}
window.addEventListener('popstate', () => {
  goto(document.getElementById(location.hash.slice(1)) || sections[0], false);
});
window.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') return;
  pointer.x = event.clientX / width * 2 - 1;
  pointer.y = 1 - event.clientY / height * 2;
}, { passive: true });
document.addEventListener('pointerleave', () => { pointer.x = 0; pointer.y = 0; });
document.addEventListener('visibilitychange', () => resetTimer());
window.addEventListener('resize', resize, { passive: true });
const panelObserver = new ResizeObserver(entries => {
  if (entries.some(({ target }) =>
    Math.abs(panelLayout[sections.indexOf(target)].height - target.getBoundingClientRect().height) > .5)) resize();
});
sections.forEach(section => panelObserver.observe(section, { box: 'border-box' }));
reduced.addEventListener('change', () => {
  setLenis();
  if (reduced.matches && activeSwitch) {
    current = activeSwitch.to;
    stage?.setEdition(current);
    setText(current, activeSwitch.manual);
    activeSwitch = null;
  }
  resetTimer();
  dirty = true;
});
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  doc.classList.remove('webgl');
  stage = null;
  if (activeSwitch) {
    current = activeSwitch.to;
    setText(current);
    activeSwitch = null;
  }
});
canvas.addEventListener('webglcontextrestored', initStage);

function updatePanel(sc) {
  const index = clamp(Math.round(sc), 0, sections.length - 1);
  if (index === activePanel) return;
  activePanel = index;
  const id = '#' + sections[index].id;
  navLinks.forEach((link) => {
    if (link.hash === id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

function frame(now) {
  lenis?.raf(now);
  const scroll = lenis?.animatedScroll ?? window.scrollY;
  const sc = chapterProgress(scroll);
  const inHero = scroll < height * .25;
  const motion = Number(!reduced.matches);
  if (!inHero || document.hidden || paused || picker.contains(document.activeElement)) resetTimer(now);

  if (!activeSwitch && queued !== null && scroll < height * .12) {
    const next = queued;
    queued = null;
    setEdition(next, true, now);
  } else if (!activeSwitch && motion && inHero && now >= timer) {
    setEdition(1 - current, false, now);
  }

  let from = current, to = current, progress = 0, offset = 0, visible = true;
  if (activeSwitch) {
    ({ from, to } = activeSwitch);
    const elapsed = (now - activeSwitch.start) / 1000;
    const push = width * .5 + canLength * .8;
    progress = easeInOut(clamp((elapsed - .23) / .84));
    visible = elapsed < .43 || elapsed >= .90;
    if (elapsed < .43) offset = -push * clamp(elapsed / .43) ** 3;
    if (elapsed >= .90) offset = push * (1 - clamp((elapsed - .9) / .45)) ** 3;
    if (elapsed >= .43 && !activeSwitch.swapped) {
      stage?.setEdition(to);
      activeSwitch.swapped = true;
    }
    if (progress >= .59 && !activeSwitch.textChanged) {
      setText(to, activeSwitch.manual);
      activeSwitch.textChanged = true;
    }
    if (elapsed >= 1.35) {
      current = to;
      from = to;
      progress = 0;
      activeSwitch = null;
      resetTimer(now);
      dirty = true;
    }
  }

  const moved = scroll !== lastScroll;
  if (dirty || moved || activeSwitch) {
    doc.classList.toggle('past-hero-top', scroll > height * .075);
    updatePanel(sc);
    setWipe(progress, from, to, scroll);
    if (!stage) {
      doc.style.setProperty('--fallback-rotation', `${76 + 11 * smooth(0, .95, sc) - 10 * smooth(2.1, 3, sc)}deg`);
      doc.style.setProperty('--fallback-scale', 1 - .15 * smooth(2.1, 3, sc));
    }
  }
  if (stage && !document.hidden && (motion || dirty || moved || activeSwitch)) {
    mouse.x += (pointer.x * motion - mouse.x) * .075;
    mouse.y += (pointer.y * motion - mouse.y) * .075;
    stage.draw({ time: now / 1000, scroll, sc, from, to, progress, offset, visible, motion, mouse });
  }
  lastScroll = scroll;
  dirty = false;
  requestAnimationFrame(frame);
}

function asset(src) {
  const image = new Image();
  image.src = src;
  return image.decode().then(() => image);
}

let assetPromise;
async function initStage() {
  try {
    assetPromise ??= Promise.all([
      asset('./assets/brand.webp'),
      asset('./assets/bulls.webp'),
      document.fonts.load('100px Anton'),
      document.fonts.load('400 24px Plex'),
      document.fonts.load('600 24px Inter'),
    ]);
    const [brand, bulls] = await assetPromise;
    stage = createStage(canvas, { brand, bulls });
    if (!stage) return;
    stage.setEdition(current);
    resize();
    doc.classList.add('webgl');
    resetTimer();
  } catch (error) {
    stage = null;
    console.warn('The static edition artwork is active.', error);
  }
}

setLenis();
setText(current);
setAutoplayPaused(paused);
resize();
requestAnimationFrame(frame);
initStage();
