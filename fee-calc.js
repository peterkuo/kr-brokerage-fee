/* Single-engine compatibility adapter backed by calculator-kit (calc-kit.js + calc-descriptor.js).
 * Source of truth: tools/calculator-kit/descriptor.json -> calc-descriptor.js + calc-kit.js.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.KrBrokerageCalc = api;
    for (const [key, val] of Object.entries(api)) {
      root[key] = val;
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  const CK = (typeof module === 'object' && module.exports)
    ? require('./calc-kit.js')
    : root.CalculatorKit;
  const DESC = (typeof module === 'object' && module.exports)
    ? require('./calc-descriptor.js')
    : root.CalculatorDescriptor;

  if (!CK || !DESC) {
    throw new Error('kr-brokerage-fee: calc-kit.js and calc-descriptor.js must load before fee-calc.js');
  }

  const MAN_WON = 10_000;
  const EOK_WON = 100_000_000;
  const DEFAULT_EVAL_DATE = '2026-06-01';

  // Mirrors tools/calculator-kit/descriptor.json LAW_META (verified equal in tools/verify.mjs).
  // Kept as an explicit literal object for static R130/R196 compliance checks.
  const LAW_META = Object.freeze({
    region: 'KR',
    taxYear: 2026,
    effectiveFrom: '2021-10-19',
    effectiveTo: '2026-12-31',
    reviewDue: '2027-01-01',
    authority: 'Ministry of Land, Infrastructure and Transport (국토교통부 / MOLIT)',
    officialUrl: 'https://www.molit.go.kr/',
    timeZone: 'Asia/Seoul'
  });

  const STORAGE_KEYS = Object.freeze({
    lang: 'kr-brokerage-fee.language',
    legacyState: 'kr-brokerage-fee.state',
    stateV2: 'kr-brokerage-fee.state.v2'
  });

  const VALID_PROPS = Object.freeze(['house', 'officetel', 'other']);
  const VALID_DEALS = Object.freeze(['sale', 'jeonse', 'wolse']);
  const VALID_VATS = Object.freeze(['general', 'simplified']);

  const engine = CK.createCalculatorEngine(DESC);
  const krParams = DESC.params.kr2026;
  const MAX_AMOUNT_KRW = BigInt(krParams.maxAmountKrw);

  function buildLegacyBrackets(tierList, metaList) {
    return Object.freeze(tierList.map((tier, idx) => {
      const meta = metaList[idx];
      const limitVal = Number(meta.limitWon);
      return Object.freeze({
        maxExclusive: tier.upTo === null ? Infinity : Number(tier.upTo),
        ratePerMille: Number(tier.rateNum),
        limitWon: limitVal > 0 ? limitVal : null,
        id: meta.bracketId
      });
    }));
  }

  const HOUSE_SALE_BRACKETS = buildLegacyBrackets(krParams.houseSaleTiers, krParams.houseSaleMeta);
  const HOUSE_LEASE_BRACKETS = buildLegacyBrackets(krParams.houseLeaseTiers, krParams.houseLeaseMeta);

  function checkReviewDueStatus(now = new Date()) {
    const info = CK.checkLawReviewDue(LAW_META, now);
    const reviewDue = LAW_META.reviewDue;
    return {
      due: Boolean(info.due),
      isOnOrAfterReviewDue: Boolean(info.localDate && info.localDate >= reviewDue),
      localDate: info.localDate,
      reviewDue
    };
  }

  // Exact decimal-shift parser from "만원" (10,000 KRW units, up to 4 decimals = 1 KRW) to BigInt KRW string.
  function parseManToWonString(raw, { required = false } = {}) {
    if (raw === undefined || raw === null || String(raw).trim() === '') {
      return required
        ? { status: 'missing', value: null, wonString: null, reason: 'empty' }
        : { status: 'ok', value: 0n, wonString: '0', reason: 'empty-optional' };
    }
    const str = typeof raw === 'number' && !Number.isFinite(raw) ? 'NaN' : String(raw);
    const parsed = CK.parseStrictInputNumber(str, {
      digits: 4,
      decimal: '.',
      group: ',',
      allowGrouping: true,
      allowSpaceGrouping: false,
      signed: false,
      min: 0n,
      max: MAX_AMOUNT_KRW
    });
    if (parsed.status !== 'ok') {
      return { status: parsed.status, value: null, wonString: null, reason: parsed.reason };
    }
    return { status: 'ok', value: parsed.value, wonString: parsed.value.toString(), reason: null };
  }

  function manToWon(manValue) {
    const p = parseManToWonString(manValue, { required: false });
    if (p.status !== 'ok' || p.value === null) return 0;
    return CK.toSafeIntegerOrThrow(p.value);
  }

  function lookupBracket(propertyType, dealType, baseWon) {
    if (propertyType === 'officetel') {
      return dealType === 'sale'
        ? { ratePerMille: 5, limitWon: null, id: 'officetel_sale' }
        : { ratePerMille: 4, limitWon: null, id: 'officetel_lease' };
    }
    if (propertyType === 'other') {
      return { ratePerMille: 9, limitWon: null, id: 'other_all' };
    }
    const table = dealType === 'sale' ? HOUSE_SALE_BRACKETS : HOUSE_LEASE_BRACKETS;
    return table.find(row => baseWon < row.maxExclusive) || table[table.length - 1];
  }

  function makeInvalidResult(base, errorField, status, reason) {
    return {
      ok: false,
      status,
      errorField,
      reason,
      propertyType: base.propertyType,
      dealType: base.dealType,
      vatMode: base.vatMode,
      amountWon: null,
      monthlyRentWon: null,
      baseWon: null,
      wolseRule: 'none',
      wolseMultiplier: 0,
      bracketId: null,
      ratePerMille: null,
      ratePercent: null,
      limitWon: null,
      rawFeeWon: null,
      capApplied: false,
      maxFeeWon: null,
      vatWon: null,
      maxTotalWon: null,
      quoteWon: null,
      quoteStatus: 'none',
      quoteDiffWon: 0
    };
  }

  function toNum(v) {
    if (typeof v === 'bigint') return CK.toSafeIntegerOrThrow(v);
    return Number(v);
  }

  function calculateBrokerageFee(input, options) {
    const propertyType = VALID_PROPS.includes(input?.propertyType) ? input.propertyType : 'house';
    const dealType = VALID_DEALS.includes(input?.dealType) ? input.dealType : 'sale';
    const vatMode = input?.vatMode === 'simplified' ? 'simplified' : 'general';
    const meta = { propertyType, dealType, vatMode };

    const amountParsed = parseManToWonString(input?.amountMan, { required: true });
    if (amountParsed.status !== 'ok') {
      return makeInvalidResult(meta, 'amountMan', amountParsed.status, amountParsed.reason);
    }

    const rentParsed = dealType === 'wolse'
      ? parseManToWonString(input?.monthlyRentMan, { required: false })
      : { status: 'ok', value: 0n, wonString: '0', reason: null };
    if (rentParsed.status !== 'ok') {
      return makeInvalidResult(meta, 'monthlyRentMan', rentParsed.status, rentParsed.reason);
    }

    const quoteRawPresent = input?.quoteMan !== undefined && input?.quoteMan !== null &&
      String(input.quoteMan).trim() !== '';
    const quoteParsed = quoteRawPresent
      ? parseManToWonString(input.quoteMan, { required: false })
      : { status: 'ok', value: 0n, wonString: '0', reason: null };
    if (quoteParsed.status !== 'ok') {
      return makeInvalidResult(meta, 'quoteMan', quoteParsed.status, quoteParsed.reason);
    }

    const evalDate = options && Object.prototype.hasOwnProperty.call(options, 'evaluationDate') && options.evaluationDate !== undefined
      ? options.evaluationDate
      : DEFAULT_EVAL_DATE;

    const res = engine.evaluate({
      propertyType,
      dealType,
      depositOrPriceKrw: amountParsed.wonString,
      monthlyRentKrw: rentParsed.wonString,
      vatMode,
      quoteKrw: quoteParsed.wonString
    }, { evaluationDate: evalDate });

    if (!res.actionsAllowed || !res.snapshot) {
      return makeInvalidResult(meta, res.errorField || 'amountMan', res.status || 'invalid', res.reason || 'invalid-calculation');
    }

    const out = res.snapshot.outputs;
    const ratePerMille = toNum(out.ratePerMille);
    const limitRaw = toNum(out.limitWon);
    const quoteVal = toNum(quoteParsed.value);

    return {
      ok: true,
      status: 'ok',
      errorField: null,
      reason: null,
      ruleSetId: res.snapshot.ruleSetId,
      evaluationDate: res.snapshot.evaluationDate,
      reviewNotice: res.snapshot.reviewNotice,
      propertyType,
      dealType,
      vatMode,
      amountWon: toNum(out.depositWon),
      monthlyRentWon: toNum(out.monthlyRentWon),
      baseWon: toNum(out.baseWon),
      wolseRule: out.wolseRule,
      wolseMultiplier: toNum(out.wolseMultiplier),
      bracketId: out.bracketId,
      ratePerMille,
      ratePercent: ratePerMille / 10,
      limitWon: limitRaw > 0 ? limitRaw : null,
      rawFeeWon: toNum(out.rawFeeWon),
      capApplied: Boolean(out.capApplied),
      maxFeeWon: toNum(out.maxFeeWon),
      vatWon: toNum(out.vatWon),
      maxTotalWon: toNum(out.maxTotalWon),
      quoteWon: quoteVal > 0 ? quoteVal : null,
      quoteStatus: out.quoteStatus,
      quoteDiffWon: toNum(out.quoteDiffWon)
    };
  }

  function sanitizePlainField(raw) {
    if (typeof raw === 'string' || typeof raw === 'number') {
      return String(raw).slice(0, 24);
    }
    return '';
  }

  function isValidStateV2(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
    if (raw.schemaVersion !== 2) return false;
    if (!VALID_PROPS.includes(raw.propertyType)) return false;
    if (!VALID_DEALS.includes(raw.dealType)) return false;
    if (!VALID_VATS.includes(raw.vatMode)) return false;
    if (typeof raw.amountMan !== 'string') return false;
    if (typeof raw.monthlyRentMan !== 'string') return false;
    if (typeof raw.quoteMan !== 'string') return false;
    return true;
  }

  function transformV1ToV2(v1) {
    if (!v1 || typeof v1 !== 'object' || Array.isArray(v1)) {
      throw new Error('Invalid v1 state object');
    }
    return {
      schemaVersion: 2,
      propertyType: VALID_PROPS.includes(v1.propertyType) ? v1.propertyType : 'house',
      dealType: VALID_DEALS.includes(v1.dealType) ? v1.dealType : 'sale',
      amountMan: sanitizePlainField(v1.amountMan),
      monthlyRentMan: sanitizePlainField(v1.monthlyRentMan),
      vatMode: v1.vatMode === 'simplified' ? 'simplified' : 'general',
      quoteMan: sanitizePlainField(v1.quoteMan)
    };
  }

  function projectV2ToV1(v2) {
    if (!isValidStateV2(v2)) return { lossless: false, v1State: null };
    return {
      lossless: true,
      v1State: {
        schemaVersion: 1,
        propertyType: v2.propertyType,
        dealType: v2.dealType,
        amountMan: v2.amountMan,
        monthlyRentMan: v2.monthlyRentMan,
        vatMode: v2.vatMode,
        quoteMan: v2.quoteMan
      }
    };
  }

  function formatWon(won, lang = 'ko') {
    const n = Math.round(Number(won) || 0);
    const formatted = n.toLocaleString('en-US');
    return lang === 'ko' ? `${formatted}원` : `₩${formatted}`;
  }

  function formatKoreanUnits(won, lang = 'ko') {
    const n = Math.round(Number(won) || 0);
    if (n === 0) return lang === 'ko' ? '0원' : '₩0';
    const eok = Math.floor(n / EOK_WON);
    const remAfterEok = n % EOK_WON;
    const man = Math.floor(remAfterEok / MAN_WON);
    const restWon = remAfterEok % MAN_WON;
    if (lang === 'ko') {
      const parts = [];
      if (eok > 0) parts.push(`${eok.toLocaleString('en-US')}억`);
      if (man > 0) parts.push(`${man.toLocaleString('en-US')}만`);
      if (restWon > 0) parts.push(`${restWon.toLocaleString('en-US')}`);
      return parts.join(' ') + '원';
    }
    const parts = [];
    if (eok > 0) parts.push(`${eok.toLocaleString('en-US')} eok`);
    if (man > 0) parts.push(`${man.toLocaleString('en-US')} man`);
    if (restWon > 0) parts.push(`${restWon.toLocaleString('en-US')}`);
    return `₩${n.toLocaleString('en-US')} (${parts.join(' ')})`;
  }

  return Object.freeze({
    LAW_META,
    STORAGE_KEYS,
    DEFAULT_EVAL_DATE,
    MAN_WON,
    EOK_WON,
    HOUSE_SALE_BRACKETS,
    HOUSE_LEASE_BRACKETS,
    engine,
    checkReviewDueStatus,
    parseManToWonString,
    manToWon,
    lookupBracket,
    calculateBrokerageFee,
    isValidStateV2,
    transformV1ToV2,
    projectV2ToV1,
    formatWon,
    formatKoreanUnits
  });
});
