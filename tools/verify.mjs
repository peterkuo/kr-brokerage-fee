import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { fixedHTML } from './history.mjs';
import { offlineHTML } from './offline.mjs';
import { isAllowedPreviewFile } from './preview.mjs';
import { validateDirectoryNames } from './directory-names.mjs';

const require = createRequire(import.meta.url);
const { messages, detectLanguage } = require('../locales.js');
const {
  LAW_META,
  STORAGE_KEYS,
  checkReviewDueStatus,
  parseManToWonString,
  calculateBrokerageFee,
  isValidStateV2,
  transformV1ToV2,
  projectV2ToV1,
  formatKoreanUnits
} = require('../fee-calc.js');
const descriptor = JSON.parse(readFileSync('tools/calculator-kit/descriptor.json', 'utf8'));
const oracleDoc = JSON.parse(readFileSync('tools/oracles/index.json', 'utf8'));
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

test('statutory housing sale brokerage fee brackets and caps', () => {
  // < 5천만: 0.6%, 25만 cap
  let r = calculateBrokerageFee({ propertyType: 'house', dealType: 'sale', amountMan: 4500, vatMode: 'general' });
  assert.equal(r.baseWon, 45_000_000);
  assert.equal(r.ratePercent, 0.6);
  assert.equal(r.rawFeeWon, 270_000);
  assert.equal(r.capApplied, true);
  assert.equal(r.maxFeeWon, 250_000);
  assert.equal(r.vatWon, 25_000);
  assert.equal(r.maxTotalWon, 275_000);

  // 5천만 ~ < 2억: 0.5%, 80만 cap
  r = calculateBrokerageFee({ propertyType: 'house', dealType: 'sale', amountMan: 18000, vatMode: 'general' });
  assert.equal(r.ratePercent, 0.5);
  assert.equal(r.rawFeeWon, 900_000);
  assert.equal(r.capApplied, true);
  assert.equal(r.maxFeeWon, 800_000);
  assert.equal(r.maxTotalWon, 880_000);

  // 2억 ~ < 9억: 0.4%, no cap
  r = calculateBrokerageFee({ propertyType: 'house', dealType: 'sale', amountMan: 85000, vatMode: 'general' });
  assert.equal(r.ratePercent, 0.4);
  assert.equal(r.capApplied, false);
  assert.equal(r.maxFeeWon, 3_400_000);
  assert.equal(r.vatWon, 340_000);
  assert.equal(r.maxTotalWon, 3_740_000);

  // 9억 ~ < 12억: 0.5%; 12억 ~ < 15억: 0.6%; >= 15억: 0.7%
  assert.equal(calculateBrokerageFee({ propertyType: 'house', dealType: 'sale', amountMan: 90000 }).ratePercent, 0.5);
  assert.equal(calculateBrokerageFee({ propertyType: 'house', dealType: 'sale', amountMan: 120000 }).ratePercent, 0.6);
  assert.equal(calculateBrokerageFee({ propertyType: 'house', dealType: 'sale', amountMan: 150000 }).ratePercent, 0.7);
});

test('statutory housing lease (Jeonse and Wolse x70/x100) and caps', () => {
  // Wolse under 5천만 triggers x70 conversion: 1000 + 35*100 = 4500 (< 5000) -> 1000 + 35*70 = 3450만원
  let r = calculateBrokerageFee({ propertyType: 'house', dealType: 'wolse', amountMan: 1000, monthlyRentMan: 35, vatMode: 'general' });
  assert.equal(r.wolseRule, 'under50m_x70');
  assert.equal(r.baseWon, 34_500_000);
  assert.equal(r.ratePercent, 0.5);
  assert.equal(r.maxFeeWon, 172_500);
  assert.equal(r.vatWon, 17_250);
  assert.equal(r.maxTotalWon, 189_750);

  // Wolse >= 5천만 uses x100: 1000 + 40*100 = 5000만원 (>= 5000) -> 0.4% = 200,000
  r = calculateBrokerageFee({ propertyType: 'house', dealType: 'wolse', amountMan: 1000, monthlyRentMan: 40, vatMode: 'simplified' });
  assert.equal(r.wolseRule, 'standard_x100');
  assert.equal(r.baseWon, 50_000_000);
  assert.equal(r.ratePercent, 0.4);
  assert.equal(r.maxFeeWon, 200_000);
  assert.equal(r.vatWon, 0);
  assert.equal(r.maxTotalWon, 200_000);

  // Jeonse 9천만: 0.4% = 36만 -> capped at 30만
  r = calculateBrokerageFee({ propertyType: 'house', dealType: 'jeonse', amountMan: 9000, vatMode: 'general' });
  assert.equal(r.capApplied, true);
  assert.equal(r.maxFeeWon, 300_000);
  assert.equal(r.maxTotalWon, 330_000);

  // Jeonse 3억: 0.3% = 90만
  r = calculateBrokerageFee({ propertyType: 'house', dealType: 'jeonse', amountMan: 30000, vatMode: 'general' });
  assert.equal(r.ratePercent, 0.3);
  assert.equal(r.maxFeeWon, 900_000);
  assert.equal(r.maxTotalWon, 990_000);
});

test('officetel, commercial rates, and broker quote verification', () => {
  const offSale = calculateBrokerageFee({ propertyType: 'officetel', dealType: 'sale', amountMan: 40000, vatMode: 'simplified' });
  assert.equal(offSale.ratePercent, 0.5);
  assert.equal(offSale.maxTotalWon, 2_000_000);

  const offLease = calculateBrokerageFee({ propertyType: 'officetel', dealType: 'jeonse', amountMan: 20000, vatMode: 'general' });
  assert.equal(offLease.ratePercent, 0.4);
  assert.equal(offLease.maxFeeWon, 800_000);
  assert.equal(offLease.maxTotalWon, 880_000);

  const otherOver = calculateBrokerageFee({ propertyType: 'other', dealType: 'sale', amountMan: 50000, vatMode: 'general', quoteMan: 520 });
  assert.equal(otherOver.ratePercent, 0.9);
  assert.equal(otherOver.maxFeeWon, 4_500_000);
  assert.equal(otherOver.maxTotalWon, 4_950_000);
  assert.equal(otherOver.quoteStatus, 'over');
  assert.equal(otherOver.quoteDiffWon, 250_000);

  assert.equal(formatKoreanUnits(850_000_000, 'ko'), '8억 5,000만원');
});

test('manual update instructions require a visible update control', () => {
  const page = read('index.html');
  assert.match(page, /id="update"[^>]*hidden[^>]*>[^<]*<\/button>\s*<p data-text="browserUpdates"/);
  assert.match(read('style.css'), /#update\[hidden\]\s*\{\s*display:\s*none/);
  assert.match(page, /id="offline"[\s\S]*?<\/a>\s*<p data-text="downloadHelp"/);
  assert.doesNotMatch(read('offline.html'), /data-text="(?:updates|browserUpdates|downloadHelp)"/);
});

test('KR region-limited exemption: ko + en complete labels and safe fallback to en', () => {
  assert.deepEqual(Object.keys(messages).sort(), ['en', 'ko']);
  for (const [lang, t] of Object.entries(messages)) {
    assert.equal(detectLanguage([lang]), lang);
    for (const field of Object.keys(messages.en)) assert.ok(t[field]?.trim(), lang + ' ' + field);
    for (const [, field] of read('index.html').matchAll(/data-text="([^"]+)"/g)) assert.ok(t[field], field);
  }
  assert.equal(detectLanguage(['ko-KR', 'en-US']), 'ko');
  assert.equal(detectLanguage(['pl-PL', 'ko-KR']), 'en');
  assert.equal(detectLanguage(['zh-TW']), 'en');
  assert.equal(detectLanguage([], 'ko'), 'ko');
  assert.equal(detectLanguage([], 'ja-JP'), 'en');
});

test('one portable file with same version and full license', () => {
  const html = read('offline.html');
  assert.equal(html, offlineHTML(), 'Rebuild with node tools/offline.mjs');
  assert.ok(html.includes(read('LICENSE').trimEnd()));
  assert.match(read('version.js').trim(), /^const RELEASE = 'v(?:\d{3}|[1-9]\d{3,})';$/);
  assert.ok(html.includes(read('version.js').trim()));
  assert.equal(html.split("<a id=\"moreApps\" href=\"https://peterkuo.github.io/webApps/\" target=\"_blank\" rel=\"noopener noreferrer\">Web Apps ↗</a>").length, 2);
  const stripped = html.replace("<a id=\"moreApps\" href=\"https://peterkuo.github.io/webApps/\" target=\"_blank\" rel=\"noopener noreferrer\">Web Apps ↗</a>", '').replace(/<a id="feedback" href="https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?[^"]*" target="_blank" rel="noopener noreferrer" data-text="feedback">[^<]*<\/a>/g, '');
  assert.doesNotMatch(stripped, /(?:href|src)\s*=|goatcounter|google-site-verification/i);
  assert.match(html, /id="feedback" href="https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?app=kr-brokerage-fee&amp;lang=en"/);
  assert.doesNotMatch(read('style.css'), /@import\b|url\(/i);
  assert.match(read('index.html'), /href="\.\/offline\.html" download=/);
});

test('keyboard shortcuts trigger the download link', () => {
  let keydown, calls = 0;
  runInNewContext(read('download.js'), {
    document: {
      addEventListener(type, fn) { if (type === 'keydown') keydown = fn; },
      getElementById(id) { assert.equal(id, 'offline'); return { click() { calls++; } }; }
    }
  });
  for (const [ctrlKey, metaKey] of [[false, true], [true, false], [false, false]]) {
    keydown({ ctrlKey, metaKey, key: 's', cancelable: true, preventDefault() {} });
  }
  assert.equal(calls, 2);
});

test('cache and home screen assets are local', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/project/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const f of files) assert.ok(f.startsWith('./') && existsSync(f), f);
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) assert.ok(files.has(url), url);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  for (const icon of manifest.icons) assert.ok(files.has(icon.src), icon.src);
});

test('Help distinguishes browser and installed updates from fixed offline files', () => {
  const page = read('index.html');
  const file = read('offline.html');
  assert.match(page, /id="update".*data-text="checkUpdate"/);
  assert.match(page, /id="update"[\s\S]*?data-text="browserUpdates"[\s\S]*?id="offline"[\s\S]*?data-text="downloadHelp"/);
  assert.match(file, /data-text="fixedVersion"/);
  assert.doesNotMatch(file, /data-text="updates"|serviceWorker|location\.reload|id="offline"|id="update"|\bfetch\(/);
  for (const t of Object.values(messages)) {
    for (const key of ['checking', 'latest', 'updated', 'updateFailed', 'checkUpdate']) assert.ok(t[key]?.trim());
    assert.ok(t.updates.includes(t.checkUpdate) && t.downloadHelp.includes('HTML'));
    assert.ok(t.updates && t.browserUpdates && t.updates !== t.browserUpdates && t.fixedVersion.includes('HTML'));
  }
  assert.match(page, /<dialog\b(?:(?!<\/dialog>)[\s\S])*id="update"/);
});

test('a download keeps the blank HTML for the displayed release', async () => {
  const file = read('offline.html');
  for (const match of [true, false]) {
    const link = { href: './offline.html' };
    const urls = [];
    runInNewContext(read('version.js') + '\n' + read('download.js'), {
      document: { getElementById: () => link, addEventListener() {} },
      installedMode: true, window: { caches: {} }, navigator: { serviceWorker: { ready: Promise.resolve({ scope: 'https://example.org/app/' }) } },
      caches: {
        match: async (url, options) => {
          assert.equal(options.cacheName, 'webapp:https://example.org/app/:manual');
          return new Response(match ? file : file.replace(read('version.js').trim(), "const RELEASE = 'other';"));
        }
      },
      URL: { createObjectURL(blob) { urls.push(blob); return 'blob:snapshot'; } }
    });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(link.href, match ? 'blob:snapshot' : './offline.html');
    if (match) assert.equal(await urls[0].text(), file);
  }
});

test('opening and worker replacement keep the installed release until a manual request', async () => {
  const events = {}, calls = [], replies = [];
  let online = 2, installed = 2;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const cache = {
    match: async () => version(installed),
    addAll: async requests => {
      calls.push('install');
      assert.ok(requests.length > 5);
      if (online === 4) throw Error('incomplete download');
      installed = online;
    }
  };
  const self = {
    registration: { scope: 'https://example.org/app/' },
    addEventListener(type, fn) { events[type] = fn; }, skipWaiting() {}, clients: { claim() {} }
  };
  runInNewContext(read('sw.js'), {
    self, Request: class {},
    caches: { open: async () => cache, keys: async () => ['webapp:https://example.org/other/:manual'] },
    fetch: async url => { calls.push(url); return version(online); }
  });
  let ready;
  const event = { waitUntil(p) { ready = p; }, ports: [{ postMessage: n => replies.push(n) }] };
  for (const stage of ['install', 'activate']) {
    events[stage](event);
    await ready;
  }
  assert.deepEqual(calls, []);
  for (online of [2, 3, 4]) {
    events.message({ ...event, data: 'check-and-update' });
    await ready;
  }
  assert.deepEqual(calls, ['./version.js', './version.js', 'install', './version.js', 'install']);
  assert.deepEqual(replies, [2, 3, null]);
  assert.equal(installed, 3);
});

test('only a click checks for updates and work in progress prevents a reload', async () => {
  for (const busy of [false, true]) {
    let checks = 0, reloads = 0;
    const hint = { dataset: { text: 'browserUpdates' } };
    const elements = { update: {}, updateStatus: { dataset: {} }, language: { addEventListener() {} } };
    const document = {
      documentElement: { lang: 'en' }, visibilityState: 'visible',
      getElementById: id => elements[id],
      querySelector: q => q === '[data-text="browserUpdates"]' ? hint : q === 'dialog' ? { open: true } : null
    };
    const active = {
      postMessage(message, [port]) {
        assert.equal(message, 'check-and-update');
        checks++;
        port.postMessage(10);
      }
    };
    const navigator = { standalone: true, serviceWorker: { controller: active, register: async () => ({}), ready: Promise.resolve({ active }) } };
    runInNewContext(read('site.js'), {
      document, navigator, messages, RELEASE: 'v009', isInputDirty: () => busy,
      matchLanguage: () => null, URLSearchParams, MessageChannel, setTimeout, clearTimeout,
      location: { protocol: 'https:', search: '', reload: () => reloads++ }
    });
    assert.equal(hint.dataset.text, 'updates');
    assert.equal(hint.textContent, messages.en.updates);
    assert.equal(checks, 0);
    await elements.update.onclick();
    assert.equal(checks, 1);
    assert.equal(reloads, busy ? 0 : 1);
    assert.equal(elements.updateStatus.textContent, messages.en.updated);
  }
});

test('reserve extra space below the top inset', () => {
  assert.match(read('index.html'), /viewport-fit=cover/);
  const css = read('style.css');
  assert.match(css, /calc\(env\(safe-area-inset-top,\s*0px\) \+ var\(--top-gap\)\)/);
  assert.match(css, /--top-gap:\s*[1-9]\d*px/);
});

test('localized public directory names (all 18 languages)', () => {
  const names = JSON.parse(read('tools/directory-names.json'));
  assert.deepEqual(Object.keys(names).sort(), ['ar', 'bn', 'de', 'en', 'es', 'fr', 'hi', 'id', 'it', 'ja', 'ko', 'pt', 'ru', 'th', 'tr', 'vi', 'zh-CN', 'zh-TW']);
  validateDirectoryNames(names, 'kr-brokerage-fee');
});

test('browser launches advance independently from installed windows, including offline retries', async () => {
  const scope = 'https://example.org/app/';
  const events = {}, state = { manual: 1, browser: 1 };
  let online = 2, checks = 0, broken = false;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const mode = key => key.split(':').at(-1);
  const caches = {
    open: async key => ({
      match: async () => version(state[mode(key)]),
      addAll: async () => { if (broken) throw Error('offline'); state[mode(key)] = online; }
    }),
    match: async (file, { cacheName }) => new Response('<head></head><script src="./app.js"></script>' + state[mode(cacheName)])
  };
  const self = { registration: { scope }, addEventListener(k, fn) { events[k] = fn; } };
  runInNewContext(read('sw.js'), {
    self, caches, Request: class {}, Response, URL, setTimeout, clearTimeout,
    fetch: async () => { checks++; return version(online); }
  });
  async function open(search) {
    let result;
    events.fetch({ request: { url: scope + search, mode: 'navigate', method: 'GET' }, respondWith(p) { result = p; } });
    return (await result).text();
  }
  assert.match(await open('?lang=ko'), /navigator.standalone/);
  assert.match(await open('?__launch=installed'), /__assets=installed.*1$/);
  assert.equal(checks, 0);
  assert.match(await open('?__launch=browser'), /__assets=browser.*2$/);
  assert.equal(checks, 1);
  online = 3; broken = true;
  assert.match(await open('?__launch=browser'), /__assets=browser.*2$/);
  assert.equal(checks, 2);
  broken = false;
  assert.match(await open('?__launch=installed'), /__assets=installed.*1$/);
  assert.equal(checks, 2);
  assert.match(await open('?__launch=browser'), /__assets=browser.*3$/);
  assert.deepEqual(state, { manual: 1, browser: 3 });
});

test('one public GoatCounter visit, isolated from private URLs and offline use', () => {
  const entry = 'https://peterkuo.github.io/kr-brokerage-fee/';
  const code = read('site.js').split('// Count public page visits only.')[1].split('// End page count.')[0];
  function simulate(url, online = true, frame = false) {
    const hits = [], handlers = new Set();
    const document = {
      visibilityState: 'hidden', title: 'private',
      addEventListener: (_, fn) => handlers.add(fn),
      removeEventListener: (_, fn) => handlers.delete(fn)
    };
    const self = {};
    runInNewContext(code.slice(code.indexOf('\n')), {
      location: new URL(url), navigator: { onLine: online }, window: { self, top: frame ? {} : self },
      document, fetch: (u, options) => { hits.push([new URL(u), options]); return Promise.reject(Error('blocked')); }
    });
    assert.equal(hits.length, 0);
    document.visibilityState = 'visible';
    for (let i = 0; i < 2; i++) for (const fn of handlers) fn();
    return hits;
  }
  for (const suffix of ['?lang=ko&room=private#private', 'index.html']) {
    const hits = simulate(entry + suffix);
    assert.equal(hits.length, 1);
    const [[u, options]] = hits;
    assert.equal(u.origin + u.pathname, 'https://taione.goatcounter.com/count');
    assert.deepEqual([...u.searchParams.keys()], ['p', 't', 'rnd']);
    assert.equal(u.searchParams.get('p'), '/kr-brokerage-fee/');
    assert.equal(u.searchParams.get('t'), 'kr-brokerage-fee');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'origin');
  }
  for (const addr of ['file:///kr-brokerage-fee/index.html', 'http://localhost/kr-brokerage-fee/',
    'https://example.org/kr-brokerage-fee/', entry + 'other.html', entry + 'offline.html', entry + 'nested/']) {
    assert.equal(simulate(addr).length, 0);
  }
  assert.equal(simulate(entry, false).length, 0);
  assert.equal(simulate(entry, true, true).length, 0);
});

test('history stays on demand, separate from offline files and automatic upgrades', () => {
  const page = read('index.html'), worker = read('sw.js');
  assert.match(page, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="versions"[\s\S]*?<\/dialog>/);
  assert.match(page, /src="\.\/versions\.js"/);
  assert.ok(worker.includes("'./versions.js'"));
  assert.doesNotMatch(worker, /\.\/history\//);
  assert.doesNotMatch(read('offline.html'), /id="versions"|\.\/history\/|src="\.\/versions\.js"/);
});

test('archive index is complete, newest first, with isolated, fixed, licensed copies', () => {
  const rows = JSON.parse(read('history/index.json'));
  const blocked = JSON.parse(read('tools/blocked-versions.json'));
  assert.ok(Array.isArray(rows) && Array.isArray(blocked));
  const files = ['index.json'];
  let previous = Infinity;
  for (const version of blocked) assert.match(version, /^v\d{3,}$/);
  for (const { version, date, commit } of rows) {
    assert.match(version, /^v\d{3,}$/);
    assert.ok(!blocked.includes(version), version + ' is blocked');
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(commit, /^[0-9a-f]{40}$/);
    const number = Number(version.slice(1));
    assert.ok(number > 0 && number < previous);
    previous = number;
    const file = version + '.html';
    files.push(file);
    const html = read('history/' + file);
    assert.ok(html.includes("const RELEASE = '" + version + "';"));
    assert.match(html, /Content-Security-Policy.*default-src 'none'/);
    assert.match(html, /MIT License/);
    assert.doesNotMatch(html, /serviceWorker|goatcounter|indexedDB|sessionStorage|\bfetch\s*\(/i);
    for (const call of html.matchAll(/localStorage\.\w+\((.*)/g)) {
      assert.ok(call[1].startsWith("'archive:kr-brokerage-fee:" + version + ":' + "), file);
    }
  }
  assert.deepEqual(readdirSync('history').sort(), files.sort());
});

test('archive builder refuses networked, unlicensed or unsupported storage copies', () => {
  const html = read('offline.html'), license = read('LICENSE');
  const version = html.match(/const RELEASE = '(v\d+)';/)[1];
  assert.match(fixedHTML(html, version, license), /Content-Security-Policy/);
  assert.throws(() => fixedHTML(html + 'fetch(url)', version, license));
  assert.throws(() => fixedHTML(html, version, ''));
  assert.throws(() => fixedHTML(html + 'localStorage.clear()', version, license));
});

test('preview server allows every local asset referenced by index.html and sw.js', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/project/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) files.add(url);
  for (const f of files) {
    if (f === './') continue;
    const rel = f.replace(/^\.\//, '');
    assert.ok(isAllowedPreviewFile(rel), 'preview.mjs must allow ' + rel);
  }
});

test('interactive controls with ids in index.html are wired in scripts', () => {
  const html = read('index.html');
  const scripts = readdirSync('.').filter(f => f.endsWith('.js') && f !== 'sw.js').map(read).join('\n');
  const dialogFormCloseIds = new Set(
    [...html.matchAll(/<form[^>]*method="dialog"[^>]*>[\s\S]*?<\/form>/gi)]
      .flatMap(m => [...m[0].matchAll(/<button\b[^>]*\bid="([^"]+)"/gi)].map(b => b[1]))
  );
  for (const [, tag, id] of html.matchAll(/<(button|select|input)\b[^>]*\bid="([^"]+)"/gi)) {
    if (dialogFormCloseIds.has(id)) continue;
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wired = new RegExp(`(['"\`#])${escaped}\\b`).test(scripts);
    assert.ok(wired, `Orphan <${tag} id="${id}"> in index.html is never referenced by any script`);
  }
});

test('LAW_META mirrors descriptor.json and exposes reviewDue check without auto-extending date', () => {
  for (const key of ['region', 'taxYear', 'effectiveFrom', 'effectiveTo', 'reviewDue', 'authority', 'officialUrl', 'timeZone']) {
    assert.equal(LAW_META[key], descriptor.LAW_META[key], `LAW_META.${key} drift`);
  }
  assert.equal(LAW_META.reviewDue, '2027-01-01');
  assert.equal(checkReviewDueStatus(new Date('2026-12-31T12:00:00Z')).isOnOrAfterReviewDue, false);
  assert.equal(checkReviewDueStatus(new Date('2027-01-01T00:00:00+09:00')).isOnOrAfterReviewDue, true);
  assert.equal(checkReviewDueStatus(new Date('2027-01-02T00:00:00+09:00')).due, true);
});

test('KR-BROKERAGE-FEE-P1-001: invalid/negative/empty/excess-precision inputs retract results', () => {
  for (const badAmt of ['', '   ', '-100', -1, '12x3', '1e5', '1,23', '12.34567', '100000001']) {
    const r = calculateBrokerageFee({ propertyType: 'house', dealType: 'sale', amountMan: badAmt, quoteMan: '50' });
    assert.equal(r.ok, false, `Expected rejection for amountMan=${JSON.stringify(badAmt)}`);
    assert.equal(r.errorField, 'amountMan');
    assert.equal(r.maxTotalWon, null);
    assert.equal(r.quoteStatus, 'none');
  }
  for (const badRent of ['-10', 'abc', '1.23456']) {
    const r = calculateBrokerageFee({ propertyType: 'house', dealType: 'wolse', amountMan: '1000', monthlyRentMan: badRent });
    assert.equal(r.ok, false, `Expected rejection for monthlyRentMan=${JSON.stringify(badRent)}`);
    assert.equal(r.errorField, 'monthlyRentMan');
    assert.equal(r.maxTotalWon, null);
  }
  for (const badQuote of ['-1', '12x', '0.12345']) {
    const r = calculateBrokerageFee({ propertyType: 'house', dealType: 'sale', amountMan: '85000', quoteMan: badQuote });
    assert.equal(r.ok, false, `Expected rejection for quoteMan=${JSON.stringify(badQuote)}`);
    assert.equal(r.errorField, 'quoteMan');
    assert.equal(r.maxTotalWon, null);
  }
  // Exact 4-decimal manwon = 1 KRW precision (zero float drift)
  assert.equal(parseManToWonString('137.5').wonString, '1375000');
  assert.equal(parseManToWonString('85,000').wonString, '850000000');
  assert.equal(parseManToWonString('８５０００').wonString, '850000000');
  assert.equal(parseManToWonString('0.0001').wonString, '1');
});

test('all independent oracle cases match fee-calc adapter and property/metamorphic invariants', () => {
  for (const oc of oracleDoc.cases) {
    const r = calculateBrokerageFee({
      propertyType: oc.input.propertyType,
      dealType: oc.input.dealType,
      amountMan: String(Number(oc.input.depositOrPriceKrw) / 10000),
      monthlyRentMan: String(Number(oc.input.monthlyRentKrw) / 10000),
      vatMode: oc.input.vatMode,
      quoteMan: oc.input.quoteKrw === '0' ? '' : String(Number(oc.input.quoteKrw) / 10000)
    });
    assert.equal(r.ok, true, oc.id);
    for (const [k, exp] of Object.entries(oc.expected)) {
      const got = r[k];
      assert.equal(typeof got === 'boolean' ? got : String(got), typeof exp === 'boolean' ? exp : String(exp), `${oc.id}.${k}`);
    }
    // Conservation invariants
    assert.equal(r.maxTotalWon, r.maxFeeWon + r.vatWon);
    assert.ok(r.maxFeeWon <= r.rawFeeWon);
    if (r.capApplied) assert.equal(r.maxFeeWon, r.limitWon);
    if (r.vatMode === 'simplified') assert.equal(r.vatWon, 0);
  }

  // Metamorphic invariants: grouped/full-width formatting, VAT independence from pre-VAT fee, stale rent ignored in jeonse
  const base = calculateBrokerageFee({ propertyType: 'house', dealType: 'sale', amountMan: '85000', vatMode: 'general' });
  const grouped = calculateBrokerageFee({ propertyType: 'house', dealType: 'sale', amountMan: '85,000', vatMode: 'general' });
  const fullwidth = calculateBrokerageFee({ propertyType: 'house', dealType: 'sale', amountMan: '８５０００', vatMode: 'general' });
  const simp = calculateBrokerageFee({ propertyType: 'house', dealType: 'sale', amountMan: '85000', vatMode: 'simplified' });
  assert.equal(grouped.maxTotalWon, base.maxTotalWon);
  assert.equal(fullwidth.maxTotalWon, base.maxTotalWon);
  assert.equal(simp.maxFeeWon, base.maxFeeWon);
  assert.equal(simp.vatWon, 0);

  const jeonseClean = calculateBrokerageFee({ propertyType: 'house', dealType: 'jeonse', amountMan: '30000', monthlyRentMan: '' });
  const jeonseStaleRent = calculateBrokerageFee({ propertyType: 'house', dealType: 'jeonse', amountMan: '30000', monthlyRentMan: '999' });
  assert.deepEqual(jeonseStaleRent, jeonseClean);
});

test('non-destructive storage migration v1 -> v2 and lossless bidirectional rollback drill', () => {
  assert.equal(STORAGE_KEYS.legacyState, 'kr-brokerage-fee.state');
  assert.equal(STORAGE_KEYS.stateV2, 'kr-brokerage-fee.state.v2');

  const v1Initial = {
    schemaVersion: 1,
    propertyType: 'house',
    dealType: 'wolse',
    amountMan: '1000',
    monthlyRentMan: '35',
    vatMode: 'general',
    quoteMan: '20'
  };
  const v2 = transformV1ToV2(v1Initial);
  assert.equal(isValidStateV2(v2), true);
  assert.equal(v2.schemaVersion, 2);

  // Simulate user editing in v2, rolling back losslessly to v1, editing in v1, and re-upgrading to v2
  const editedV2 = { ...v2, amountMan: '2000', quoteMan: '25.5' };
  const proj = projectV2ToV1(editedV2);
  assert.equal(proj.lossless, true);
  assert.deepEqual(proj.v1State, { ...v1Initial, amountMan: '2000', quoteMan: '25.5' });

  const postRollbackV1 = { ...proj.v1State, dealType: 'jeonse', amountMan: '30000', monthlyRentMan: '' };
  const reupgraded = transformV1ToV2(postRollbackV1);
  assert.equal(isValidStateV2(reupgraded), true);
  assert.equal(reupgraded.dealType, 'jeonse');
  assert.equal(reupgraded.amountMan, '30000');

  // Corrupt / future schema v2 values must be rejected by isValidStateV2
  assert.equal(isValidStateV2({ ...v2, schemaVersion: 99 }), false);
  assert.equal(isValidStateV2({ ...v2, propertyType: 'unknown' }), false);
  assert.equal(isValidStateV2(null), false);
});

test('1,500-case deterministic invariant sweep across all brackets, wolse x70/x100, VAT, and quote states', () => {
  let seed = 20270101;
  const next = () => {
    seed = (seed + 0x6D2B79F5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
  const props = ['house', 'officetel', 'other'];
  const deals = ['sale', 'jeonse', 'wolse'];
  const vats = ['general', 'simplified'];
  const boundaryAmounts = [0, 4166.6, 4166.7, 4999.9999, 5000, 7500, 9999.9999, 10000, 16000, 19999.9999, 20000, 59999.9999, 60000, 89999.9999, 90000, 119999.9999, 120000, 149999.9999, 150000, 500000];

  for (let i = 0; i < 1500; i++) {
    const propertyType = props[next() % props.length];
    const dealType = deals[next() % deals.length];
    const vatMode = vats[next() % vats.length];
    const amountMan = i < boundaryAmounts.length * 6
      ? String(boundaryAmounts[i % boundaryAmounts.length])
      : String((next() % 250000) + ((next() % 10) / 10));
    const monthlyRentMan = dealType === 'wolse'
      ? String(i % 5 === 0 ? 0 : (next() % 500) + ((next() % 10) / 10))
      : '';
    const quoteMan = i % 3 === 0 ? '' : String(((next() % 1500) + 1) / 2);

    const r = calculateBrokerageFee({ propertyType, dealType, amountMan, monthlyRentMan, vatMode, quoteMan });
    assert.equal(r.ok, true, `case #${i} failed`);
    assert.equal(r.maxTotalWon, r.maxFeeWon + r.vatWon, `total conservation #${i}`);
    assert.ok(r.maxFeeWon <= r.rawFeeWon, `cap never inflates #${i}`);
    assert.equal(r.vatWon, vatMode === 'general' ? Math.floor(r.maxFeeWon / 10) : 0, `VAT check #${i}`);
    if (r.quoteWon === null) assert.equal(r.quoteStatus, 'none');
    else assert.equal(r.quoteStatus, r.quoteWon > r.maxTotalWon ? 'over' : 'ok');
    if (dealType === 'wolse' && r.monthlyRentWon > 0) {
      const raw = r.amountWon + r.monthlyRentWon * 100;
      assert.equal(r.wolseRule, raw < 50_000_000 ? 'under50m_x70' : 'standard_x100');
    }
  }
});
