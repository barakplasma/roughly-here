// The About box: what the page does with the visitor's data, who made it, and the credits.
import { SITE } from '../site';
import { onUnits, setUnits, units, type Units } from '../units';
import { onSound, playToggleCue, setSoundEnabled, soundEnabled, unlockSound } from '../sound';
import { LANG_OPTIONS, lang, onLang, setLang, suggestedLang, t, type Locale } from '../i18n';

const FOOT_FADE_MS = 5000;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

function link(text: string, href: string): HTMLAnchorElement {
  const a = el('a', undefined, text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}

function section(title: string, ...body: (string | Node)[][]): HTMLElement {
  const s = el('section');
  s.append(el('h3', undefined, title));
  for (const parts of body) {
    const p = el('p');
    p.append(...parts);
    s.append(p);
  }
  return s;
}

/** The km / miles switch. */
function createUnitSwitch(): HTMLElement {
  const wrap = el('div', 'sol-units');
  wrap.setAttribute('role', 'group');
  const options: [Units, string][] = [
    ['km', 'km'],
    ['mi', 'mi'],
  ];
  const buttons = options.map(([value, label]) => {
    const b = el('button', 'sol-units-btn', label);
    b.type = 'button';
    b.addEventListener('click', () => setUnits(value));
    wrap.append(b);
    return [value, b] as const;
  });
  const sync = () => {
    const s = t();
    wrap.setAttribute('aria-label', s.unitsAria);
    for (const [value, b] of buttons) {
      b.title = value === 'km' ? s.kmTitle : s.miTitle;
      b.setAttribute('aria-pressed', String(value === units()));
    }
  };
  onUnits(sync);
  onLang(sync);
  sync();
  return wrap;
}

/** Compact display-language selector. Never auto-switches away from English. */
function createLangSwitch(): HTMLSelectElement {
  const select = document.createElement('select');
  select.className = 'sol-lang';
  for (const opt of LANG_OPTIONS) {
    const o = document.createElement('option');
    o.value = opt.value;
    o.textContent = opt.short;
    o.title = opt.label;
    select.append(o);
  }
  const sync = () => {
    const s = t();
    select.setAttribute('aria-label', s.langAria);
    select.value = lang();
    const hint = suggestedLang();
    select.classList.toggle('is-suggested', hint !== null);
    if (hint) {
      const match = LANG_OPTIONS.find((x) => x.value === hint);
      select.title = match ? `${s.langAria} · ${match.label}` : s.langAria;
    } else {
      select.title = s.langAria;
    }
  };
  select.addEventListener('change', () => {
    setLang(select.value as Locale);
    sync();
  });
  onLang(sync);
  sync();
  return select;
}

function speakerSvg(on: boolean): SVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'sol-sound-icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute(
    'd',
    on
      ? 'M11 5L6 9H2v6h4l5 4V5zM15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14'
      : 'M11 5L6 9H2v6h4l5 4V5zM22 9l-6 6M16 9l6 6',
  );
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.8');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

function githubSvg(): SVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'sol-github-icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute(
    'd',
    'M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z',
  );
  svg.append(path);
  return svg;
}

function createGithubLink(): HTMLAnchorElement | null {
  const href = SITE.repoUrl || SITE.githubUrl;
  if (!href) return null;
  const a = el('a', 'sol-icon-link');
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.append(githubSvg());
  const sync = () => {
    const label = `${t().aboutSourceCode} (GitHub)`;
    a.setAttribute('aria-label', label);
    a.title = label;
  };
  onLang(sync);
  sync();
  return a;
}

/** Mute / unmute toggle for the synthesized ring and completion sounds. */
function createSoundToggle(): HTMLButtonElement {
  const b = el('button', 'sol-sound-btn');
  b.type = 'button';
  b.addEventListener('click', () => {
    const next = !soundEnabled();
    setSoundEnabled(next);
    if (next) {
      unlockSound();
      playToggleCue();
    }
  });
  const sync = () => {
    const s = t();
    const on = soundEnabled();
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? s.soundMute : s.soundUnmute);
    b.title = on ? s.soundTitleOn : s.soundTitleOff;
    b.replaceChildren(speakerSvg(on));
  };
  onSound(sync);
  onLang(sync);
  sync();
  return b;
}

/** The top-right controls (sound, units, language, About) and the credit line (bottom right). */
export function createAbout(): { button: HTMLElement; foot: HTMLElement; dismissFoot(): void } {
  const dialog = el('dialog', 'sol-about');
  dialog.setAttribute('aria-labelledby', 'sol-about-title');
  const close = el('button', 'sol-btn sol-btn-minimal sol-about-close');
  close.type = 'button';
  close.addEventListener('click', () => dialog.close());
  // close only if the press started on the dimmed backdrop itself (prevents drag-out closes)
  let backdropDown = false;
  dialog.addEventListener('pointerdown', (e) => {
    backdropDown = e.target === dialog;
  });
  dialog.addEventListener('click', (e) => {
    const closeDialog = backdropDown && e.target === dialog;
    backdropDown = false;
    if (closeDialog) dialog.close();
  });

  const body = el('div', 'sol-about-body');
  const head = el('div', 'sol-about-head');
  const heading = el('h2');
  heading.id = 'sol-about-title';
  head.append(heading, close);
  const content = el('div');
  body.append(head, content);
  dialog.append(body);
  document.body.append(dialog);

  const aboutBtn = el('button', 'sol-btn');
  aboutBtn.type = 'button';
  aboutBtn.addEventListener('click', () => {
    if (!dialog.open) dialog.showModal();
  });
  const button = el('div', 'sol-about-btn');
  const githubLink = createGithubLink();
  button.append(createSoundToggle(), createUnitSwitch(), createLangSwitch(), aboutBtn);
  if (githubLink) button.append(githubLink);

  const foot = el('p', 'sol-foot');
  const byline = el('span', 'sol-foot-by');
  const osm = el('span', 'sol-foot-osm');
  foot.append(byline, osm);

  const renderCopy = () => {
    const s = t();
    heading.textContent = s.aboutTitle;
    close.textContent = s.closeBtn;
    aboutBtn.textContent = s.about;

    const followLine: (string | Node)[] =
      SITE.x && SITE.xUrl
        ? (() => {
            const parts = s.followOnX(SITE.x);
            return [parts.before, link(`@${SITE.x}`, SITE.xUrl), parts.sep, link('GitHub', SITE.githubUrl), parts.after];
          })()
        : [s.findMoreOn.before, link('GitHub', SITE.githubUrl), s.findMoreOn.after];

    const bylineCard = el('div', 'sol-about-byline');
    const builtP = el('p');
    builtP.append(
      s.aboutBuiltAt.before,
      link(SITE.author, SITE.githubUrl),
      s.aboutBuiltAt.mid,
      link(SITE.company, SITE.companyUrl),
      s.aboutBuiltAt.after,
    );
    const linksP = el('p', 'sol-about-byline-links');
    linksP.append(...followLine);
    bylineCard.append(builtP, linksP);
    if (SITE.repoUrl) {
      const repoP = el('p');
      repoP.append(link(s.aboutSourceCode, SITE.repoUrl), s.aboutMitLicense);
      bylineCard.append(repoP);
    }

    content.replaceChildren(
      bylineCard,
      section(s.aboutWhatTitle, [s.aboutWhatP1], [s.aboutWhatP2]),
      section(s.aboutReadingTitle, [s.aboutReadingP1], [s.aboutReadingP2], [s.aboutReadingP3]),
      section(s.aboutPrivacyTitle, [s.aboutPrivacyP1], [s.aboutPrivacyP2], [s.aboutPrivacyP3, ' (', link('M-Lab', 'https://www.measurementlab.net/privacy/'), ')'], [s.aboutPrivacyP4]),
      section(
        s.aboutCreditsTitle,
        [s.aboutCablesPrefix, link('OpenStreetMap', 'https://www.openstreetmap.org/copyright'), s.aboutCablesSuffix],
        [s.aboutCreditsData],
        [link(s.aboutLicenses, `${import.meta.env.BASE_URL}notices.txt`)],
        ...(SITE.inspiredBy.label && SITE.inspiredBy.url
          ? [[s.aboutInspiredBy.before, link(SITE.inspiredBy.label, SITE.inspiredBy.url), s.aboutInspiredBy.after]]
          : []),
        [el('span', 'sol-about-copy', `© ${new Date().getFullYear()} ${SITE.author}.`)],
      ),
    );

    byline.replaceChildren(s.builtByPrefix + SITE.author);
    if (SITE.x && SITE.xUrl) {
      byline.append(' · ', link(`@${SITE.x}`, SITE.xUrl));
    }
    byline.append(' · ', link('GitHub', SITE.repoUrl || SITE.githubUrl));
    osm.replaceChildren(s.footCablesPrefix, link('OpenStreetMap', 'https://www.openstreetmap.org/copyright'));
  };

  onLang(renderCopy);
  renderCopy();

  let osmDismissed = false;
  let wantFade = false;
  const dismissFoot = () => {
    if (osmDismissed) return;
    if (osm.matches(':hover, :focus-within')) {
      wantFade = true;
      return;
    }
    osmDismissed = true;
    clearTimeout(fadeTimer);
    osm.classList.add('is-faded');
  };
  const fadeTimer = window.setTimeout(dismissFoot, FOOT_FADE_MS);
  osm.addEventListener('pointerleave', () => {
    if (wantFade) dismissFoot();
  });
  osm.addEventListener('focusout', (e) => {
    if (wantFade && !osm.contains(e.relatedTarget as Node | null)) dismissFoot();
  });

  return { button, foot, dismissFoot };
}
