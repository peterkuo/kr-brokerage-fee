'use strict';

const MAN_WON = 10_000;
const EOK_WON = 100_000_000;

const HOUSE_SALE_BRACKETS = [
  { maxExclusive: 50_000_000, ratePerMille: 6, limitWon: 250_000, id: 'house_sale_1' },
  { maxExclusive: 200_000_000, ratePerMille: 5, limitWon: 800_000, id: 'house_sale_2' },
  { maxExclusive: 900_000_000, ratePerMille: 4, limitWon: null, id: 'house_sale_3' },
  { maxExclusive: 1_200_000_000, ratePerMille: 5, limitWon: null, id: 'house_sale_4' },
  { maxExclusive: 1_500_000_000, ratePerMille: 6, limitWon: null, id: 'house_sale_5' },
  { maxExclusive: Infinity, ratePerMille: 7, limitWon: null, id: 'house_sale_6' }
];

const HOUSE_LEASE_BRACKETS = [
  { maxExclusive: 50_000_000, ratePerMille: 5, limitWon: 200_000, id: 'house_lease_1' },
  { maxExclusive: 100_000_000, ratePerMille: 4, limitWon: 300_000, id: 'house_lease_2' },
  { maxExclusive: 600_000_000, ratePerMille: 3, limitWon: null, id: 'house_lease_3' },
  { maxExclusive: 1_200_000_000, ratePerMille: 4, limitWon: null, id: 'house_lease_4' },
  { maxExclusive: 1_500_000_000, ratePerMille: 5, limitWon: null, id: 'house_lease_5' },
  { maxExclusive: Infinity, ratePerMille: 6, limitWon: null, id: 'house_lease_6' }
];

function sanitizeNonNeg(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function manToWon(manValue) {
  return Math.round(sanitizeNonNeg(manValue) * MAN_WON);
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

function calculateBrokerageFee(input) {
  const propertyType = ['house', 'officetel', 'other'].includes(input?.propertyType)
    ? input.propertyType
    : 'house';
  const dealType = ['sale', 'jeonse', 'wolse'].includes(input?.dealType)
    ? input.dealType
    : 'sale';
  const vatMode = input?.vatMode === 'simplified' ? 'simplified' : 'general';

  const amountWon = manToWon(input?.amountMan);
  const monthlyRentWon = dealType === 'wolse' ? manToWon(input?.monthlyRentMan) : 0;

  let baseWon = amountWon;
  let wolseRule = 'none';
  let wolseMultiplier = 0;

  if (dealType === 'wolse') {
    const rawConverted = amountWon + monthlyRentWon * 100;
    if (monthlyRentWon > 0 && rawConverted < 50_000_000) {
      baseWon = amountWon + monthlyRentWon * 70;
      wolseRule = 'under50m_x70';
      wolseMultiplier = 70;
    } else if (monthlyRentWon > 0) {
      baseWon = rawConverted;
      wolseRule = 'standard_x100';
      wolseMultiplier = 100;
    } else {
      baseWon = amountWon;
      wolseRule = 'zero_rent';
      wolseMultiplier = 100;
    }
  }

  const bracket = lookupBracket(propertyType, dealType, baseWon);
  const rawFeeWon = Math.floor((baseWon * bracket.ratePerMille) / 1000);
  const capApplied = bracket.limitWon !== null && rawFeeWon > bracket.limitWon;
  const maxFeeWon = capApplied ? bracket.limitWon : rawFeeWon;
  const vatWon = vatMode === 'general' ? Math.floor(maxFeeWon / 10) : 0;
  const maxTotalWon = maxFeeWon + vatWon;

  const hasQuote = input?.quoteMan !== undefined && input?.quoteMan !== null &&
    String(input.quoteMan).trim() !== '' && Number(input.quoteMan) > 0;
  const quoteWon = hasQuote ? manToWon(input.quoteMan) : null;

  let quoteStatus = 'none';
  let quoteDiffWon = 0;
  if (quoteWon !== null && baseWon > 0) {
    quoteDiffWon = quoteWon - maxTotalWon;
    quoteStatus = quoteDiffWon > 0 ? 'over' : 'ok';
  } else if (quoteWon !== null && baseWon === 0) {
    quoteDiffWon = quoteWon;
    quoteStatus = quoteWon > 0 ? 'over' : 'ok';
  }

  return {
    propertyType,
    dealType,
    vatMode,
    amountWon,
    monthlyRentWon,
    baseWon,
    wolseRule,
    wolseMultiplier,
    bracketId: bracket.id,
    ratePerMille: bracket.ratePerMille,
    ratePercent: bracket.ratePerMille / 10,
    limitWon: bracket.limitWon,
    rawFeeWon,
    capApplied,
    maxFeeWon,
    vatWon,
    maxTotalWon,
    quoteWon,
    quoteStatus,
    quoteDiffWon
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

if (typeof module !== 'undefined') {
  module.exports = {
    MAN_WON,
    EOK_WON,
    HOUSE_SALE_BRACKETS,
    HOUSE_LEASE_BRACKETS,
    manToWon,
    lookupBracket,
    calculateBrokerageFee,
    formatWon,
    formatKoreanUnits
  };
}
