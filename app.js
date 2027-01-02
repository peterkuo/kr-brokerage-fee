'use strict';

const el = id => document.getElementById(id);
const langStorageKey = STORAGE_KEYS.lang;
const legacyStateKey = STORAGE_KEYS.legacyState;
const stateV2Key = STORAGE_KEYS.stateV2;
const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
let toastTimer = 0;

function hideToast() {
  clearTimeout(toastTimer);
  toast.classList.remove('show');
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
}

function showToast(message, durationMs = 1800, undoAction = null) {
  if (!toast) return;
  clearTimeout(toastTimer);
  toast.replaceChildren();
  const msgNode = document.createElement('span');
  msgNode.textContent = String(message ?? '');
  toast.append(msgNode);
  if (typeof undoAction === 'function') {
    const lang = currentLang();
    const dict = messages[lang] || messages.en;
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'toast-undo';
    undoBtn.textContent = dict.undo;
    undoBtn.onclick = () => {
      hideToast();
      undoAction();
    };
    toast.append(undoBtn);
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(hideToast, durationMs);
}

function reportRuntimeError(err) {
  const box = el('errorFallback');
  const msg = el('errorFallbackMsg');
  if (!box || !msg) return;
  msg.textContent = err?.message ? String(err.message) : 'Unexpected error';
  box.hidden = false;
}
window.addEventListener('error', e => reportRuntimeError(e.error || e));
window.addEventListener('unhandledrejection', e => reportRuntimeError(e.reason));

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(langStorageKey)); } catch {}
el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

// First-visit sample shows an immediately meaningful Korean residential sale breakdown (8.5 eok KRW).
const DEFAULT_STATE = Object.freeze({
  schemaVersion: 2,
  propertyType: 'house',
  dealType: 'sale',
  amountMan: '85000',
  monthlyRentMan: '',
  vatMode: 'general',
  quoteMan: ''
});

const EMPTY_STATE = Object.freeze({
  schemaVersion: 2,
  propertyType: 'house',
  dealType: 'sale',
  amountMan: '',
  monthlyRentMan: '',
  vatMode: 'general',
  quoteMan: ''
});

let state = { ...DEFAULT_STATE };
let userModified = false;
let lastUndoSnapshot = null;

el('reloadSafe').onclick = () => {
  try { localStorage.removeItem(stateV2Key); } catch {}
  try { localStorage.removeItem(legacyStateKey); } catch {}
  userModified = false;
  state = { ...DEFAULT_STATE };
  syncControlsFromState();
  translate();
  el('errorFallback').hidden = true;
};

function isInputDirty() {
  return userModified && Boolean(
    String(state.amountMan || '').trim() ||
    String(state.monthlyRentMan || '').trim() ||
    String(state.quoteMan || '').trim()
  );
}

function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_STATE };
  return transformV1ToV2(raw);
}

function loadFromHash() {
  if (!location.hash || location.hash.length < 2) return null;
  const params = new URLSearchParams(location.hash.slice(1));
  if (!params.has('prop') && !params.has('deal') && !params.has('amt')) return null;
  return sanitizeState({
    propertyType: params.get('prop'),
    dealType: params.get('deal'),
    amountMan: params.get('amt') ?? '',
    monthlyRentMan: params.get('rent') ?? '',
    vatMode: params.get('vat'),
    quoteMan: params.get('quote') ?? ''
  });
}

function loadState() {
  const fromHash = loadFromHash();
  if (fromHash) {
    userModified = true;
    return fromHash;
  }
  let existingV2 = null;
  try { existingV2 = localStorage.getItem(stateV2Key); } catch {}
  if (existingV2 !== null) {
    try {
      const parsedV2 = JSON.parse(existingV2);
      if (isValidStateV2(parsedV2)) {
        userModified = true;
        return parsedV2;
      }
      // Preserve corrupt or future-schema v2 key untouched and show safe default in memory.
      return { ...DEFAULT_STATE };
    } catch {
      return { ...DEFAULT_STATE };
    }
  }
  try {
    const savedV1 = localStorage.getItem(legacyStateKey);
    if (savedV1) {
      const migrated = transformV1ToV2(JSON.parse(savedV1));
      if (isValidStateV2(migrated)) {
        const serialized = JSON.stringify(migrated);
        try {
          localStorage.setItem(stateV2Key, serialized);
          if (localStorage.getItem(stateV2Key) === serialized) {
            userModified = true;
            return migrated;
          }
        } catch {
          userModified = true;
          return migrated;
        }
      }
    }
  } catch {}
  return { ...DEFAULT_STATE };
}

function saveState() {
  if (!isValidStateV2(state)) return;
  try {
    localStorage.setItem(stateV2Key, JSON.stringify(state));
  } catch {}
  const projected = projectV2ToV1(state);
  if (projected.lossless && projected.v1State) {
    try {
      localStorage.setItem(legacyStateKey, JSON.stringify(projected.v1State));
    } catch {}
  }
}

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function buildShareHash() {
  const params = new URLSearchParams();
  params.set('prop', state.propertyType);
  params.set('deal', state.dealType);
  if (String(state.amountMan).trim()) params.set('amt', String(state.amountMan).trim());
  if (state.dealType === 'wolse' && String(state.monthlyRentMan).trim()) {
    params.set('rent', String(state.monthlyRentMan).trim());
  }
  params.set('vat', state.vatMode);
  if (String(state.quoteMan).trim()) params.set('quote', String(state.quoteMan).trim());
  return '#' + params.toString();
}

function buildShareUrl() {
  const hash = buildShareHash();
  if (location.protocol === 'file:') return hash;
  const url = new URL(location.href);
  url.hash = hash;
  return url.toString();
}

function syncControlsFromState() {
  for (const btn of document.querySelectorAll('[data-prop]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.prop === state.propertyType));
  }
  for (const btn of document.querySelectorAll('[data-deal]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.deal === state.dealType));
  }
  for (const btn of document.querySelectorAll('[data-vat]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.vat === state.vatMode));
  }
  el('amountInput').value = state.amountMan;
  el('rentInput').value = state.monthlyRentMan;
  el('quoteInput').value = state.quoteMan;
  el('rentField').hidden = state.dealType !== 'wolse';
}

function clearFieldErrors() {
  for (const [inputId, errId] of [
    ['amountInput', 'amountError'],
    ['rentInput', 'rentError'],
    ['quoteInput', 'quoteError']
  ]) {
    el(inputId).removeAttribute('aria-invalid');
    const errNode = el(errId);
    errNode.hidden = true;
    errNode.textContent = '';
  }
}

function showFieldError(errorField, message) {
  const map = {
    amountMan: ['amountInput', 'amountError'],
    depositOrPriceKrw: ['amountInput', 'amountError'],
    monthlyRentMan: ['rentInput', 'rentError'],
    monthlyRentKrw: ['rentInput', 'rentError'],
    quoteMan: ['quoteInput', 'quoteError'],
    quoteKrw: ['quoteInput', 'quoteError']
  };
  const pair = map[errorField] || map.amountMan;
  el(pair[0]).setAttribute('aria-invalid', 'true');
  const errNode = el(pair[1]);
  errNode.textContent = message;
  errNode.hidden = false;
}

function setResultRetracted(retracted, t, lang, isMissingOnly) {
  el('totalCeiling').textContent = '—';
  el('mobileResultAmount').textContent = '—';
  el('totalSub').textContent = t.resultPrompt;
  el('bdBase').textContent = '—';
  el('bdRuleRow').hidden = true;
  el('bdRuleNote').textContent = '';
  el('bdRate').textContent = '—';
  el('bdLimit').textContent = '—';
  el('bdMaxFee').textContent = '—';
  el('bdVat').textContent = '—';
  const banner = el('quoteBanner');
  banner.dataset.state = 'empty';
  el('quoteBannerText').textContent = isMissingOnly ? t.quoteEmpty : t.resultPrompt;
  el('copySummary').disabled = retracted;
  el('shareLink').disabled = retracted;
  const vatPct = state.vatMode === 'general' ? 10 : 0;
  el('bdVatLabel').textContent = t.rowVat.replace('{pct}', String(vatPct));
  el('amountHint').textContent = '';
  el('rentHint').textContent = '';
  el('quoteHint').textContent = '';
  void lang;
}

function updateReviewBanner(t) {
  const reviewNode = el('lawReviewBanner');
  if (!reviewNode) return;
  const status = checkReviewDueStatus(new Date());
  if (status.isOnOrAfterReviewDue) {
    reviewNode.textContent = t.reviewNotice.replace('{due}', status.reviewDue);
    reviewNode.hidden = false;
  } else {
    reviewNode.textContent = '';
    reviewNode.hidden = true;
  }
}

function renderCalculation() {
  const lang = currentLang();
  const t = messages[lang] || messages.en;
  clearFieldErrors();
  updateReviewBanner(t);

  const res = calculateBrokerageFee(state);

  if (!res.ok) {
    const isMissingOnly = res.status === 'missing' && res.errorField === 'amountMan';
    setResultRetracted(true, t, lang, isMissingOnly);
    if (!isMissingOnly) {
      const msgKey = (res.errorField === 'monthlyRentMan' || res.errorField === 'monthlyRentKrw')
        ? 'invalidRent'
        : (res.errorField === 'quoteMan' || res.errorField === 'quoteKrw')
          ? 'invalidQuote'
          : 'invalidAmount';
      showFieldError(res.errorField, t[msgKey]);
    }
    return;
  }

  el('copySummary').disabled = false;
  el('shareLink').disabled = false;

  // Live unit hints
  el('amountHint').textContent = state.amountMan !== ''
    ? formatKoreanUnits(res.amountWon, lang)
    : '';
  el('rentHint').textContent = state.dealType === 'wolse' && String(state.monthlyRentMan).trim() !== ''
    ? formatKoreanUnits(res.monthlyRentWon, lang)
    : '';
  el('quoteHint').textContent = String(state.quoteMan).trim() !== '' && res.quoteWon !== null
    ? formatKoreanUnits(res.quoteWon, lang)
    : '';

  // Main result
  const hasBase = res.baseWon > 0;
  const totalFormatted = formatWon(res.maxTotalWon, lang);
  el('totalCeiling').textContent = totalFormatted;
  el('mobileResultAmount').textContent = totalFormatted;
  el('totalSub').textContent = hasBase
    ? t.resultSub.replace('{fee}', formatWon(res.maxFeeWon, lang)).replace('{vat}', formatWon(res.vatWon, lang))
    : t.resultPrompt;

  // Breakdown
  el('bdBase').textContent = hasBase ? formatKoreanUnits(res.baseWon, lang) : '—';
  const ruleRow = el('bdRuleRow');
  if (state.dealType === 'wolse' && res.monthlyRentWon > 0) {
    ruleRow.hidden = false;
    el('bdRuleNote').textContent = res.wolseRule === 'under50m_x70' ? t.wolseRule70 : t.wolseRule100;
  } else {
    ruleRow.hidden = true;
    el('bdRuleNote').textContent = '';
  }

  const bracketLabel = t['bracket_' + res.bracketId] || '';
  el('bdRate').textContent = hasBase ? `${res.ratePercent}% (${bracketLabel})` : '—';
  el('bdLimit').textContent = !hasBase
    ? '—'
    : res.limitWon === null
      ? t.noLimit
      : res.capApplied
        ? t.capAppliedText.replace('{limit}', formatWon(res.limitWon, lang)).replace('{raw}', formatWon(res.rawFeeWon, lang))
        : formatWon(res.limitWon, lang);
  el('bdMaxFee').textContent = hasBase ? formatWon(res.maxFeeWon, lang) : '—';
  const vatPct = res.vatMode === 'general' ? 10 : 0;
  el('bdVatLabel').textContent = t.rowVat.replace('{pct}', String(vatPct));
  el('bdVat').textContent = hasBase ? formatWon(res.vatWon, lang) : '—';

  // Quote check banner
  const banner = el('quoteBanner');
  const bannerText = el('quoteBannerText');
  if (res.quoteStatus === 'none') {
    banner.dataset.state = 'empty';
    bannerText.textContent = t.quoteEmpty;
  } else if (res.quoteStatus === 'over') {
    banner.dataset.state = 'over';
    const baseMsg = t.quoteOver.replace('{diff}', formatWon(res.quoteDiffWon, lang));
    bannerText.textContent = res.vatMode === 'simplified' ? `${baseMsg} · ${t.quoteSimplifiedHint}` : baseMsg;
  } else {
    banner.dataset.state = 'ok';
    bannerText.textContent = res.quoteDiffWon === 0
      ? t.quoteExact
      : t.quoteOk.replace('{diff}', formatWon(Math.abs(res.quoteDiffWon), lang));
  }
}

function translate() {
  const code = currentLang();
  const t = messages[code] || messages.en;
  document.documentElement.lang = code;
  document.documentElement.dir = 'ltr';
  document.title = t.appTitle;
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', t[id]);
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (Object.hasOwn(t, key)) node.textContent = t[key];
  }
  const amountLabelKey = state.dealType === 'sale'
    ? 'amountLabelSale'
    : state.dealType === 'jeonse'
      ? 'amountLabelJeonse'
      : 'amountLabelWolse';
  el('amountLabel').textContent = t[amountLabelKey];
  el('amountInput').placeholder = state.dealType === 'sale' ? t.amountPlaceholder : t.depositPlaceholder;
  el('rentInput').placeholder = t.rentPlaceholder;
  el('quoteInput').placeholder = t.quotePlaceholder;

  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'kr-brokerage-fee', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  renderCalculation();
}

function updateState(patch, persist = true) {
  state = { ...state, ...patch, schemaVersion: 2 };
  if (persist) userModified = true;
  syncControlsFromState();
  translate();
  if (persist) saveState();
}

function buildSummaryText() {
  const lang = currentLang();
  const t = messages[lang] || messages.en;
  const res = calculateBrokerageFee(state);
  if (!res.ok) return '';
  const propMap = { house: t.propHouse, officetel: t.propOfficetel, other: t.propOther };
  const dealMap = { sale: t.dealSale, jeonse: t.dealJeonse, wolse: t.dealWolse };
  const vatMap = { general: t.vatGeneral, simplified: t.vatSimplified };
  const lines = [
    `[${t.appTitle}]`,
    `${propMap[res.propertyType]} · ${dealMap[res.dealType]} · ${vatMap[res.vatMode]}`,
    `${t.rowBase}: ${formatKoreanUnits(res.baseWon, lang)}`,
    `${t.rowRate}: ${res.ratePercent}%`,
    `${t.rowMaxFee}: ${formatWon(res.maxFeeWon, lang)}`,
    `${t.resultTitle}: ${formatWon(res.maxTotalWon, lang)}`
  ];
  if (res.quoteWon !== null) {
    lines.push(`${t.quoteLabel}: ${formatWon(res.quoteWon, lang)} (${el('quoteBannerText').textContent})`);
  }
  if (location.protocol !== 'file:') lines.push(buildShareUrl());
  return lines.join('\n');
}

async function copyText(text) {
  const t = messages[currentLang()] || messages.en;
  if (!text) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showToast(t.copiedToast);
      return;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    showToast(ok ? t.copiedToast : t.copyFailedToast);
  } catch {
    showToast(t.copyFailedToast);
  }
}

for (const btn of document.querySelectorAll('[data-prop]')) {
  btn.onclick = () => updateState({ propertyType: btn.dataset.prop });
}
for (const btn of document.querySelectorAll('[data-deal]')) {
  btn.onclick = () => updateState({ dealType: btn.dataset.deal });
}
for (const btn of document.querySelectorAll('[data-vat]')) {
  btn.onclick = () => updateState({ vatMode: btn.dataset.vat });
}

el('amountInput').oninput = e => updateState({ amountMan: e.target.value });
el('rentInput').oninput = e => updateState({ monthlyRentMan: e.target.value });
el('quoteInput').oninput = e => updateState({ quoteMan: e.target.value });

el('presetSale').onclick = () => {
  updateState({ propertyType: 'house', dealType: 'sale', amountMan: '85000', monthlyRentMan: '', vatMode: 'general', quoteMan: '' });
  showToast((messages[currentLang()] || messages.en).presetToast);
};
el('presetJeonse').onclick = () => {
  updateState({ propertyType: 'house', dealType: 'jeonse', amountMan: '30000', monthlyRentMan: '', vatMode: 'general', quoteMan: '' });
  showToast((messages[currentLang()] || messages.en).presetToast);
};
el('presetWolse').onclick = () => {
  updateState({ propertyType: 'house', dealType: 'wolse', amountMan: '1000', monthlyRentMan: '35', vatMode: 'general', quoteMan: '' });
  showToast((messages[currentLang()] || messages.en).presetToast);
};

el('mobileJumpResult').onclick = () => {
  const card = el('resultCard');
  if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

el('copySummary').onclick = () => {
  const text = buildSummaryText();
  if (text) copyText(text);
};

el('shareLink').onclick = async () => {
  const text = buildSummaryText();
  if (!text) return;
  const t = messages[currentLang()] || messages.en;
  const shareUrl = location.protocol !== 'file:' ? buildShareUrl() : undefined;
  if (navigator.share) {
    try {
      await navigator.share({ title: t.appTitle, text, url: shareUrl });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }
  await copyText(text);
};

el('resetBtn').onclick = () => {
  const prev = { ...state };
  const hadData = Boolean(
    String(prev.amountMan || '').trim() ||
    String(prev.monthlyRentMan || '').trim() ||
    String(prev.quoteMan || '').trim()
  );
  lastUndoSnapshot = hadData ? prev : null;
  updateState({ ...EMPTY_STATE });
  const t = messages[currentLang()] || messages.en;
  if (lastUndoSnapshot) {
    const restore = lastUndoSnapshot;
    showToast(t.resetToast, 4000, () => {
      updateState(restore);
    });
  } else {
    showToast(t.resetToast);
  }
};

language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(langStorageKey, choice);
    else localStorage.removeItem(langStorageKey);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => { if (!choice) translate(); });
el('help').onclick = () => dialog.showModal();
document.addEventListener('keydown', e => {
  if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    const tag = document.activeElement?.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !dialog.open) {
      e.preventDefault();
      dialog.showModal();
    }
  }
});

state = loadState();
syncControlsFromState();
translate();

/* taione-share-result-v1 */
;(function () {
  if (typeof document === 'undefined' || typeof window === 'undefined' || typeof document.getElementById !== 'function') return;
  function getFields() {
    var form = (document.querySelector && (document.querySelector('main form') || document.querySelector('form') || document.querySelector('main'))) || document.body;
    if (!form || typeof form.querySelectorAll !== 'function') return [];
    var out = [];
    var nodes = form.querySelectorAll('input, select');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el || !el.id || el.id === 'langSelect' || el.id === 'manualCopyArea' || el.id === 'manualCopyInput') continue;
      if (el.type === 'hidden' || el.type === 'file' || el.type === 'button' || el.type === 'submit' || el.type === 'reset') continue;
      out.push(el);
    }
    return out;
  }
  function encodeState() {
    var fields = getFields();
    var obj = {};
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (el.type === 'checkbox') obj[el.id] = el.checked ? 1 : 0;
      else if (el.type === 'radio') { if (el.checked) obj[el.id] = 1; }
      else if (el.value !== '') obj[el.id] = el.value;
    }
    try { return encodeURIComponent(JSON.stringify(obj)); } catch (_) { return ''; }
  }
  function applyHashState() {
    if (typeof location === 'undefined') return;
    var h = location.hash || '';
    if (h.indexOf('#s=') !== 0) return;
    var raw = h.slice(3);
    if (!raw || raw.length > 4096) return;
    var data;
    try { data = JSON.parse(decodeURIComponent(raw)); } catch (_) { return; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return;
    var fields = getFields();
    var changed = false;
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (!Object.prototype.hasOwnProperty.call(data, el.id)) continue;
      var val = data[el.id];
      if (el.type === 'checkbox') {
        el.checked = Boolean(val);
        if (typeof el.dispatchEvent === 'function' && typeof Event === 'function') el.dispatchEvent(new Event('change', { bubbles: true }));
        changed = true;
      } else if (el.type === 'radio') {
        if (val) { el.checked = true; if (typeof el.dispatchEvent === 'function' && typeof Event === 'function') el.dispatchEvent(new Event('change', { bubbles: true })); changed = true; }
      } else if (typeof val === 'string' || typeof val === 'number') {
        el.value = String(val);
        if (typeof el.dispatchEvent === 'function' && typeof Event === 'function') el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
        changed = true;
      }
    }
    if (changed && typeof window.recalc === 'function') { try { window.recalc(); } catch (_) {} }
  }
  function buildSummary() {
    var lines = [document.title || 'TaiOne'];
    for (var i = 0; i < 4; i++) {
      var v = document.getElementById('kpi' + i + 'Val');
      if (!v) continue;
      var txt = (v.textContent || '').trim();
      if (!txt || txt === '—' || txt === '-') continue;
      var card = typeof v.closest === 'function' ? v.closest('.kpi, .kpi-card, .metric, div') : null;
      var lblEl = card && typeof card.querySelector === 'function' ? card.querySelector('.kpi-label, .label, dt, small, span') : null;
      var lbl = lblEl && lblEl !== v ? (lblEl.textContent || '').trim() : '';
      lines.push(lbl ? (lbl + ': ' + txt) : txt);
    }
    if (lines.length === 1 && typeof document.querySelectorAll === 'function') {
      var dts = document.querySelectorAll('main dt');
      for (var j = 0; j < Math.min(4, dts.length); j++) {
        var dd = dts[j].nextElementSibling;
        if (dd && dd.tagName === 'DD' && (dd.textContent || '').trim() && (dd.textContent || '').trim() !== '—') {
          lines.push((dts[j].textContent || '').trim() + ': ' + (dd.textContent || '').trim());
        }
      }
    }
    var isHttp = typeof location !== 'undefined' && /^https?:$/.test(location.protocol || '');
    var url = '';
    if (isHttp) {
      var enc = encodeState();
      url = location.origin + location.pathname + (location.search || '') + (enc ? '#s=' + enc : '');
      lines.push(url);
    }
    return { title: document.title || 'TaiOne', text: lines.join('\n'), url: url };
  }
  function getMsg(key, fallback) {
    var lang = (document.documentElement && document.documentElement.lang) || 'en';
    var M = (typeof messages === 'object' && messages) ? messages : (window.messages || null);
    if (M) {
      var d = M[lang] || M[lang.split('-')[0]] || M.en;
      if (d && d[key]) return d[key];
    }
    return fallback;
  }
  function initShareResult() {
    applyHashState();
    var btn = document.getElementById('shareResultBtn');
    if (!btn || typeof btn.addEventListener !== 'function') return;
    var copyBtn = document.getElementById('copyBtn');
    if (copyBtn && typeof MutationObserver !== 'undefined') {
      try {
        btn.disabled = !!copyBtn.disabled;
        new MutationObserver(function () { btn.disabled = !!copyBtn.disabled; })
          .observe(copyBtn, { attributes: true, attributeFilter: ['disabled'] });
      } catch (_) {}
    }
    btn.addEventListener('click', function () {
      var payload = buildSummary();
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        var shareData = payload.url ? { title: payload.title, text: payload.text, url: payload.url } : { title: payload.title, text: payload.text };
        navigator.share(shareData).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          fallbackCopy(payload.text, btn);
        });
        return;
      }
      fallbackCopy(payload.text, btn);
    });
  }
  function fallbackCopy(text, btn) {
    var orig = btn.textContent;
    var okMsg = getMsg('shareCopied', 'Copied');
    var showOk = function () {
      btn.textContent = okMsg;
      setTimeout(function () { btn.textContent = getMsg('shareResult', orig); }, 1800);
    };
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(showOk).catch(function () { showManual(text); });
    } else {
      showManual(text);
    }
  }
  function showManual(text) {
    var box = document.getElementById('manualCopyBox');
    var area = document.getElementById('manualCopyArea') || document.getElementById('manualCopyInput');
    if (box && area) {
      area.value = text;
      box.hidden = false;
      if (typeof area.focus === 'function') area.focus();
      if (typeof area.select === 'function') area.select();
    }
  }
  try {
    if (document.readyState === 'loading' && typeof document.addEventListener === 'function') {
      document.addEventListener('DOMContentLoaded', initShareResult);
    } else {
      initShareResult();
    }
  } catch (_) {}
})();
