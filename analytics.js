// Visitor counting with Google Analytics. In Europe only after the visitor says yes; elsewhere from the start. The same file is on the releases site and on
// the games site (prj-x-games: site/analytics.js); both live on one domain, so one answer covers both.
(() => {
  // The Measurement ID of the property (G-…). While it is empty nothing is asked and nothing is sent.
  const ID = window.PRJX_ANALYTICS_ID ?? '';
  const PRIVACY = 'https://tanmaysaxena.github.io/prjx-releases/privacy/analytics/';
  const KEY = 'prjx.analytics';
  if (!ID) return;

  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const keep = (answer) => { try { localStorage.setItem(KEY, answer); } catch {} };
  let on = false;
  function gtag() { window.dataLayer.push(arguments); }
  const send = (name, facts) => { if (on) gtag('event', name, facts); };

  function start() {
    on = true;
    window.dataLayer = window.dataLayer || [];
    gtag('js', new Date());
    gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ID)}`;
    document.head.append(script);
  }

  /** What a press was for, as [event, facts], or null. */
  function meant(target) {
    const log = target.closest?.('[data-log]');
    if (log) return ['changelog_open', { item: log.dataset.log }];
    if (target.closest?.('[data-feedback]')) return ['feedback_open', { item: location.pathname.split('/').filter(Boolean).at(-1) ?? 'home' }];
    const link = target.closest?.('a[href]');
    if (!link) return null;
    const url = new URL(link.href, location.href);
    // A release file is named by its tag, as in haul-v0.37.0/Haul-0.37.0-win-x64.exe.
    const file = /\/releases\/download\/(.+?)-v([\d.]+)\/([^/]+)$/.exec(url.pathname);
    if (file) {
      const [, item, version, name] = file;
      const system = /\.(exe|msi)$/i.test(name) ? 'windows' : /\.(dmg|pkg)$/i.test(name) ? 'mac' : /\.(appimage|deb|rpm)$/i.test(name) ? 'linux' : null;
      return system ? ['download_click', { item, version, system }] : null;
    }
    const game = url.origin === location.origin && /\/play\/([^/]+)\/$/.exec(url.pathname);
    if (game) return ['play_click', { item: game[1] }];
    if (url.origin !== location.origin && /^https?:$/.test(url.protocol)) return ['outbound_click', { item: url.hostname + url.pathname.replace(/\/$/, '') }];
    return null;
  }
  addEventListener('click', (e) => { const found = meant(e.target); if (found) send(...found); }, true);

  // On a game's own page: that it was played at all, and how long people stay with it.
  const playing = /\/play\/([^/]+)\//.exec(location.pathname)?.[1];
  if (playing) {
    let began = false;
    let seconds = 0;
    const begin = () => {
      if (began || !on) return;
      began = true;
      send('game_start', { item: playing });
      // Only time with the game in view counts.
      setInterval(() => {
        if (document.visibilityState !== 'visible') return;
        seconds += 5;
        if (seconds === 60 || seconds === 300 || seconds === 900) send('game_time', { item: playing, minutes: seconds / 60 });
      }, 5000);
    };
    const press = (e) => { if (!e.target.closest?.('#prjx-consent')) begin(); };
    addEventListener('pointerdown', press, true);
    addEventListener('keydown', press, true);
  }

  function ask() {
    const box = document.createElement('div');
    box.id = 'prjx-consent';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'Visitor counting');
    box.style.cssText = 'position:fixed;z-index:2147483646;left:12px;right:12px;bottom:12px;max-width:520px;margin:0 auto;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:center;padding:12px 16px;background:#06180a;color:#fff;border:1px solid #2f7036;font:14px/1.4 system-ui,sans-serif;text-align:center';
    const words = document.createElement('span');
    words.innerHTML = `May we count your visit with Google Analytics? It sets cookies. <a href="${PRIVACY}" style="color:#3dff14">What is counted</a>`;
    const button = (label, answer, look) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = `min-height:44px;min-width:96px;font:inherit;font-weight:700;cursor:pointer;border:1px solid #3dff14;${look}`;
      b.addEventListener('click', () => { keep(answer); box.remove(); if (answer === 'yes') start(); });
      return b;
    };
    box.append(words, button('Accept', 'yes', 'background:#3dff14;color:#021300'), button('Decline', 'no', 'background:transparent;color:#3dff14'));
    document.body.append(box);
  }

  // Where a yes is needed first (the EU and its neighbours' cookie rules), told by the computer's time zone: no address
  // is looked up to decide it. A zone that cannot be read is treated as Europe.
  function inEurope() {
    let zone = '';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''; } catch {}
    return !zone || /^(Europe|Arctic)\/|^Atlantic\/(Azores|Canary|Faroe|Faeroe|Madeira|Reykjavik)$|^Asia\/(Nicosia|Famagusta)$|^Africa\/Ceuta$|^America\/(Cayenne|Guadeloupe|Martinique|Marigot)$|^Indian\/(Reunion|Mayotte)$/.test(zone);
  }

  const answer = read();
  // A no that was given stays a no, wherever the visitor is now.
  if (answer === 'yes' || (answer !== 'no' && !inEurope())) start();
  else if (answer !== 'no') ask();
})();
