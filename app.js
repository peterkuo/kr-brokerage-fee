'use strict';

const el = id => document.getElementById(id);
const langStorageKey = 'kr-brokerage-fee.language';
const stateStorageKey = 'kr-brokerage-fee.state';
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
    const lang = document.documentElement.lang;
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
el('reloadSafe').onclick = () => {
  try { localStorage.removeItem(stateStorageKey); } catch {}
  state = { ...DEFAULT_STATE };
  syncControlsFromState();
  translate();
  el('errorFallback').hidden = true;
};

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(langStorageKey)); } catch {}
el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

const DEFAULT_STATE = {
  schemaVersion: 1,
  propertyType: 'house',
  dealType: 'sale',
  amountMan: '',
  monthlyRentMan: '',
  vatMode: 'general',
  quoteMan: ''
};

let state = { ...DEFAULT_STATE };
let lastUndoSnapshot = null;

function isInputDirty() {
  return Boolean(
    String(state.amountMan || '').trim() ||
    String(state.monthlyRentMan || '').trim() ||
    String(state.quoteMan || '').trim()
  );
}

function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_STATE };
  return {
    schemaVersion: 1,
    propertyType: ['house', 'officetel', 'other'].includes(raw.propertyType) ? raw.propertyType : 'house',
    dealType: ['sale', 'jeonse', 'wolse'].includes(raw.dealType) ? raw.dealType : 'sale',
    amountMan: typeof raw.amountMan === 'string' || typeof raw.amountMan === 'number'
      ? String(raw.amountMan).slice(0, 16)
      : '',
    monthlyRentMan: typeof raw.monthlyRentMan === 'string' || typeof raw.monthlyRentMan === 'number'
      ? String(raw.monthlyRentMan).slice(0, 16)
      : '',
    vatMode: raw.vatMode === 'simplified' ? 'simplified' : 'general',
    quoteMan: typeof raw.quoteMan === 'string' || typeof raw.quoteMan === 'number'
      ? String(raw.quoteMan).slice(0, 16)
      : ''
  };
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
  if (fromHash) return fromHash;
  try {
    const saved = localStorage.getItem(stateStorageKey);
    if (saved) return sanitizeState(JSON.parse(saved));
  } catch {}
  return { ...DEFAULT_STATE };
}

function saveState() {
  try {
    localStorage.setItem(stateStorageKey, JSON.stringify(state));
  } catch {}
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

function renderCalculation() {
  const lang = currentLang();
  const t = messages[lang] || messages.en;
  const res = calculateBrokerageFee(state);

  // Live unit hints
  el('amountHint').textContent = state.amountMan !== '' && Number(state.amountMan) > 0
    ? formatKoreanUnits(res.amountWon, lang)
    : '';
  el('rentHint').textContent = state.dealType === 'wolse' && state.monthlyRentMan !== '' && Number(state.monthlyRentMan) > 0
    ? formatKoreanUnits(res.monthlyRentWon, lang)
    : '';
  el('quoteHint').textContent = state.quoteMan !== '' && Number(state.quoteMan) > 0
    ? formatKoreanUnits(res.quoteWon, lang)
    : '';

  // Main result
  const hasBase = res.baseWon > 0;
  el('totalCeiling').textContent = formatWon(res.maxTotalWon, lang);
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
  state = { ...state, ...patch };
  syncControlsFromState();
  translate();
  if (persist) saveState();
}

function buildSummaryText() {
  const lang = currentLang();
  const t = messages[lang] || messages.en;
  const res = calculateBrokerageFee(state);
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

el('copySummary').onclick = () => copyText(buildSummaryText());

el('shareLink').onclick = async () => {
  const t = messages[currentLang()] || messages.en;
  const text = buildSummaryText();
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
  const hadData = isInputDirty();
  lastUndoSnapshot = hadData ? prev : null;
  updateState({ ...DEFAULT_STATE });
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
