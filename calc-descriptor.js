'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "kr-brokerage-fee",
  "revision": "1.0.0",
  "mode": "production",
  "templates": [
    "A",
    "D"
  ],
  "crossPeriodPolicy": "eventDate",
  "LAW_META": {
    "region": "KR",
    "jurisdiction": "KR-National",
    "taxYear": 2026,
    "effectiveFrom": "2021-10-19",
    "effectiveTo": "2026-12-31",
    "reviewDue": "2027-01-01",
    "authority": "Ministry of Land, Infrastructure and Transport (국토교통부 / MOLIT)",
    "officialUrl": "https://www.molit.go.kr/",
    "checkedAt": "2026-12-31",
    "timeZone": "Asia/Seoul",
    "sources": [
      "Licensed Real Estate Agents Act Enforcement Rule (공인중개사법 시행규칙) 제20조 별표 1 (2021-10-19)",
      "Seoul Metropolitan Government Real Estate Brokerage Fee Schedule (https://land.seoul.go.kr/)"
    ],
    "exclusions": [
      "Actual fees are negotiable within the statutory ceiling; local municipal ordinances may be consulted for edge cases",
      "Simplified-taxpayer separate VAT exception interpretation is shown conservatively as 0% extra above the statutory fee"
    ],
    "assumptions": [
      "Sub-won decimals are truncated down (TRUNC) to whole KRW so the ceiling never exceeds the statutory maximum by 1 won",
      "Residential officetel applies to exclusive area <= 85 m2 with kitchen, flush toilet, and bath facilities"
    ]
  },
  "ruleSets": [
    {
      "id": "kr-annex1-2021-2026",
      "from": "2021-10-19",
      "toExclusive": "2027-01-01",
      "paramsRef": "kr2026"
    }
  ],
  "format": {
    "currency": "KRW",
    "moneyDigits": 0,
    "decimal": ".",
    "group": ",",
    "date": "YYYY-MM-DD",
    "rounding": "TRUNC"
  },
  "inputs": [
    {
      "id": "propertyType",
      "type": "enum",
      "options": [
        "house",
        "officetel",
        "other"
      ],
      "default": "house",
      "privacy": "public",
      "required": true
    },
    {
      "id": "dealType",
      "type": "enum",
      "options": [
        "sale",
        "jeonse",
        "wolse"
      ],
      "default": "sale",
      "privacy": "public",
      "required": true
    },
    {
      "id": "depositOrPriceKrw",
      "type": "money",
      "min": "0",
      "max": "1000000000000",
      "default": "850000000",
      "privacy": "private",
      "required": true
    },
    {
      "id": "monthlyRentKrw",
      "type": "money",
      "min": "0",
      "max": "1000000000000",
      "default": "0",
      "emptyValue": "0",
      "privacy": "private",
      "required": false
    },
    {
      "id": "vatMode",
      "type": "enum",
      "options": [
        "general",
        "simplified"
      ],
      "default": "general",
      "privacy": "public",
      "required": true
    },
    {
      "id": "quoteKrw",
      "type": "money",
      "min": "0",
      "max": "1000000000000",
      "default": "0",
      "emptyValue": "0",
      "privacy": "private",
      "required": false
    }
  ],
  "presets": [
    {
      "id": "house-sale-850m",
      "kind": "synthetic",
      "values": {
        "propertyType": "house",
        "dealType": "sale",
        "depositOrPriceKrw": "850000000",
        "monthlyRentKrw": "0",
        "vatMode": "general",
        "quoteKrw": "0"
      }
    },
    {
      "id": "house-jeonse-300m",
      "kind": "synthetic",
      "values": {
        "propertyType": "house",
        "dealType": "jeonse",
        "depositOrPriceKrw": "300000000",
        "monthlyRentKrw": "0",
        "vatMode": "general",
        "quoteKrw": "0"
      }
    },
    {
      "id": "house-wolse-10m-350k",
      "kind": "synthetic",
      "values": {
        "propertyType": "house",
        "dealType": "wolse",
        "depositOrPriceKrw": "10000000",
        "monthlyRentKrw": "350000",
        "vatMode": "general",
        "quoteKrw": "0"
      }
    }
  ],
  "params": {
    "kr2026": {
      "maxAmountKrw": "1000000000000",
      "wolseThresholdWon": "50000000",
      "houseSaleTiers": [
        {
          "upTo": "50000000",
          "upperInclusive": false,
          "rateNum": "6"
        },
        {
          "upTo": "200000000",
          "upperInclusive": false,
          "rateNum": "5"
        },
        {
          "upTo": "900000000",
          "upperInclusive": false,
          "rateNum": "4"
        },
        {
          "upTo": "1200000000",
          "upperInclusive": false,
          "rateNum": "5"
        },
        {
          "upTo": "1500000000",
          "upperInclusive": false,
          "rateNum": "6"
        },
        {
          "upTo": null,
          "rateNum": "7"
        }
      ],
      "houseSaleMeta": [
        {
          "min": "0",
          "minInclusive": true,
          "max": "50000000",
          "maxInclusive": false,
          "limitWon": "250000",
          "bracketId": "house_sale_1"
        },
        {
          "min": "50000000",
          "minInclusive": true,
          "max": "200000000",
          "maxInclusive": false,
          "limitWon": "800000",
          "bracketId": "house_sale_2"
        },
        {
          "min": "200000000",
          "minInclusive": true,
          "max": "900000000",
          "maxInclusive": false,
          "limitWon": "-1",
          "bracketId": "house_sale_3"
        },
        {
          "min": "900000000",
          "minInclusive": true,
          "max": "1200000000",
          "maxInclusive": false,
          "limitWon": "-1",
          "bracketId": "house_sale_4"
        },
        {
          "min": "1200000000",
          "minInclusive": true,
          "max": "1500000000",
          "maxInclusive": false,
          "limitWon": "-1",
          "bracketId": "house_sale_5"
        },
        {
          "min": "1500000000",
          "minInclusive": true,
          "max": null,
          "limitWon": "-1",
          "bracketId": "house_sale_6"
        }
      ],
      "houseLeaseTiers": [
        {
          "upTo": "50000000",
          "upperInclusive": false,
          "rateNum": "5"
        },
        {
          "upTo": "100000000",
          "upperInclusive": false,
          "rateNum": "4"
        },
        {
          "upTo": "600000000",
          "upperInclusive": false,
          "rateNum": "3"
        },
        {
          "upTo": "1200000000",
          "upperInclusive": false,
          "rateNum": "4"
        },
        {
          "upTo": "1500000000",
          "upperInclusive": false,
          "rateNum": "5"
        },
        {
          "upTo": null,
          "rateNum": "6"
        }
      ],
      "houseLeaseMeta": [
        {
          "min": "0",
          "minInclusive": true,
          "max": "50000000",
          "maxInclusive": false,
          "limitWon": "200000",
          "bracketId": "house_lease_1"
        },
        {
          "min": "50000000",
          "minInclusive": true,
          "max": "100000000",
          "maxInclusive": false,
          "limitWon": "300000",
          "bracketId": "house_lease_2"
        },
        {
          "min": "100000000",
          "minInclusive": true,
          "max": "600000000",
          "maxInclusive": false,
          "limitWon": "-1",
          "bracketId": "house_lease_3"
        },
        {
          "min": "600000000",
          "minInclusive": true,
          "max": "1200000000",
          "maxInclusive": false,
          "limitWon": "-1",
          "bracketId": "house_lease_4"
        },
        {
          "min": "1200000000",
          "minInclusive": true,
          "max": "1500000000",
          "maxInclusive": false,
          "limitWon": "-1",
          "bracketId": "house_lease_5"
        },
        {
          "min": "1500000000",
          "minInclusive": true,
          "max": null,
          "limitWon": "-1",
          "bracketId": "house_lease_6"
        }
      ]
    }
  },
  "nodes": [
    {
      "id": "checkedDeposit",
      "op": "round.clamp",
      "args": [
        "$in.depositOrPriceKrw"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": "$p.maxAmountKrw",
      "errorField": "depositOrPriceKrw"
    },
    {
      "id": "checkedRent",
      "op": "round.clamp",
      "args": [
        "$in.monthlyRentKrw"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": "$p.maxAmountKrw",
      "errorField": "monthlyRentKrw"
    },
    {
      "id": "checkedQuote",
      "op": "round.clamp",
      "args": [
        "$in.quoteKrw"
      ],
      "hardMin": {
        "int": "0"
      },
      "hardMax": "$p.maxAmountKrw",
      "errorField": "quoteKrw"
    },
    {
      "id": "isSale",
      "op": "logic.eq",
      "args": [
        "$in.dealType",
        {
          "literal": "sale"
        }
      ]
    },
    {
      "id": "isWolse",
      "op": "logic.eq",
      "args": [
        "$in.dealType",
        {
          "literal": "wolse"
        }
      ]
    },
    {
      "id": "isHouse",
      "op": "logic.eq",
      "args": [
        "$in.propertyType",
        {
          "literal": "house"
        }
      ]
    },
    {
      "id": "isOfficetel",
      "op": "logic.eq",
      "args": [
        "$in.propertyType",
        {
          "literal": "officetel"
        }
      ]
    },
    {
      "id": "isVatGeneral",
      "op": "logic.eq",
      "args": [
        "$in.vatMode",
        {
          "literal": "general"
        }
      ]
    },
    {
      "id": "effectiveRentWon",
      "op": "logic.if",
      "args": [
        "$n.isWolse",
        "$n.checkedRent",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "hasWolseRent",
      "op": "logic.gt",
      "args": [
        "$n.effectiveRentWon",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "rentTimes100",
      "op": "math.mul",
      "args": [
        "$n.effectiveRentWon",
        {
          "int": "100"
        }
      ]
    },
    {
      "id": "rentTimes70",
      "op": "math.mul",
      "args": [
        "$n.effectiveRentWon",
        {
          "int": "70"
        }
      ]
    },
    {
      "id": "wolseRawConverted",
      "op": "math.add",
      "args": [
        "$n.checkedDeposit",
        "$n.rentTimes100"
      ]
    },
    {
      "id": "wolseConverted70",
      "op": "math.add",
      "args": [
        "$n.checkedDeposit",
        "$n.rentTimes70"
      ]
    },
    {
      "id": "rawBelow50m",
      "op": "logic.lt",
      "args": [
        "$n.wolseRawConverted",
        "$p.wolseThresholdWon"
      ]
    },
    {
      "id": "isWolseUnder50m",
      "op": "logic.and",
      "args": [
        "$n.hasWolseRent",
        "$n.rawBelow50m"
      ]
    },
    {
      "id": "baseWon",
      "op": "logic.if",
      "args": [
        "$n.isWolseUnder50m",
        "$n.wolseConverted70",
        "$n.wolseRawConverted"
      ]
    },
    {
      "id": "wolseMultIfWolse",
      "op": "logic.if",
      "args": [
        "$n.isWolseUnder50m",
        {
          "int": "70"
        },
        {
          "int": "100"
        }
      ]
    },
    {
      "id": "wolseMultiplier",
      "op": "logic.if",
      "args": [
        "$n.isWolse",
        "$n.wolseMultIfWolse",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "wolseRuleWhenRent",
      "op": "logic.if",
      "args": [
        "$n.isWolseUnder50m",
        {
          "literal": "under50m_x70"
        },
        {
          "literal": "standard_x100"
        }
      ]
    },
    {
      "id": "wolseRuleWhenWolse",
      "op": "logic.if",
      "args": [
        "$n.hasWolseRent",
        "$n.wolseRuleWhenRent",
        {
          "literal": "zero_rent"
        }
      ]
    },
    {
      "id": "wolseRule",
      "op": "logic.if",
      "args": [
        "$n.isWolse",
        "$n.wolseRuleWhenWolse",
        {
          "literal": "none"
        }
      ]
    },
    {
      "id": "houseSaleTier",
      "op": "tier.whole",
      "args": [
        "$n.baseWon",
        "$p.houseSaleTiers"
      ],
      "rateDenominator": 1000,
      "rounding": "TRUNC"
    },
    {
      "id": "houseLeaseTier",
      "op": "tier.whole",
      "args": [
        "$n.baseWon",
        "$p.houseLeaseTiers"
      ],
      "rateDenominator": 1000,
      "rounding": "TRUNC"
    },
    {
      "id": "houseSaleLimitRaw",
      "op": "lookup.range",
      "args": [
        "$p.houseSaleMeta",
        "$n.baseWon"
      ],
      "field": "limitWon"
    },
    {
      "id": "houseSaleLimit",
      "op": "math.add",
      "args": [
        "$n.houseSaleLimitRaw",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "houseSaleBracketId",
      "op": "lookup.range",
      "args": [
        "$p.houseSaleMeta",
        "$n.baseWon"
      ],
      "field": "bracketId"
    },
    {
      "id": "houseLeaseLimitRaw",
      "op": "lookup.range",
      "args": [
        "$p.houseLeaseMeta",
        "$n.baseWon"
      ],
      "field": "limitWon"
    },
    {
      "id": "houseLeaseLimit",
      "op": "math.add",
      "args": [
        "$n.houseLeaseLimitRaw",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "houseLeaseBracketId",
      "op": "lookup.range",
      "args": [
        "$p.houseLeaseMeta",
        "$n.baseWon"
      ],
      "field": "bracketId"
    },
    {
      "id": "houseRawFee",
      "op": "logic.if",
      "args": [
        "$n.isSale",
        "$n.houseSaleTier",
        "$n.houseLeaseTier"
      ]
    },
    {
      "id": "houseRatePerMille",
      "op": "logic.if",
      "args": [
        "$n.isSale",
        "$n.houseSaleTier.marginalRateNum",
        "$n.houseLeaseTier.marginalRateNum"
      ]
    },
    {
      "id": "houseLimitWon",
      "op": "logic.if",
      "args": [
        "$n.isSale",
        "$n.houseSaleLimit",
        "$n.houseLeaseLimit"
      ]
    },
    {
      "id": "houseBracketId",
      "op": "logic.if",
      "args": [
        "$n.isSale",
        "$n.houseSaleBracketId",
        "$n.houseLeaseBracketId"
      ]
    },
    {
      "id": "officetelRatePerMille",
      "op": "logic.if",
      "args": [
        "$n.isSale",
        {
          "int": "5"
        },
        {
          "int": "4"
        }
      ]
    },
    {
      "id": "officetelBracketId",
      "op": "logic.if",
      "args": [
        "$n.isSale",
        {
          "literal": "officetel_sale"
        },
        {
          "literal": "officetel_lease"
        }
      ]
    },
    {
      "id": "nonHouseRatePerMille",
      "op": "logic.if",
      "args": [
        "$n.isOfficetel",
        "$n.officetelRatePerMille",
        {
          "int": "9"
        }
      ]
    },
    {
      "id": "nonHouseBracketId",
      "op": "logic.if",
      "args": [
        "$n.isOfficetel",
        "$n.officetelBracketId",
        {
          "literal": "other_all"
        }
      ]
    },
    {
      "id": "nonHouseRawFee",
      "op": "math.mulDivRound",
      "args": [
        "$n.baseWon",
        "$n.nonHouseRatePerMille",
        {
          "int": "1000"
        }
      ],
      "rounding": "TRUNC"
    },
    {
      "id": "ratePerMille",
      "op": "logic.if",
      "args": [
        "$n.isHouse",
        "$n.houseRatePerMille",
        "$n.nonHouseRatePerMille"
      ]
    },
    {
      "id": "limitWon",
      "op": "logic.if",
      "args": [
        "$n.isHouse",
        "$n.houseLimitWon",
        {
          "int": "-1"
        }
      ]
    },
    {
      "id": "bracketId",
      "op": "logic.if",
      "args": [
        "$n.isHouse",
        "$n.houseBracketId",
        "$n.nonHouseBracketId"
      ]
    },
    {
      "id": "rawFeeWon",
      "op": "logic.if",
      "args": [
        "$n.isHouse",
        "$n.houseRawFee",
        "$n.nonHouseRawFee"
      ]
    },
    {
      "id": "hasLimit",
      "op": "logic.gt",
      "args": [
        "$n.limitWon",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "exceedsLimit",
      "op": "logic.gt",
      "args": [
        "$n.rawFeeWon",
        "$n.limitWon"
      ]
    },
    {
      "id": "capApplied",
      "op": "logic.and",
      "args": [
        "$n.hasLimit",
        "$n.exceedsLimit"
      ]
    },
    {
      "id": "maxFeeWon",
      "op": "logic.if",
      "args": [
        "$n.capApplied",
        "$n.limitWon",
        "$n.rawFeeWon"
      ]
    },
    {
      "id": "vatRawWon",
      "op": "math.divRound",
      "args": [
        "$n.maxFeeWon",
        {
          "int": "10"
        }
      ],
      "rounding": "TRUNC"
    },
    {
      "id": "vatWon",
      "op": "logic.if",
      "args": [
        "$n.isVatGeneral",
        "$n.vatRawWon",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "maxTotalWon",
      "op": "math.add",
      "args": [
        "$n.maxFeeWon",
        "$n.vatWon"
      ]
    },
    {
      "id": "hasQuote",
      "op": "logic.gt",
      "args": [
        "$n.checkedQuote",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "quoteDiffRaw",
      "op": "math.sub",
      "args": [
        "$n.checkedQuote",
        "$n.maxTotalWon"
      ]
    },
    {
      "id": "quoteDiffWon",
      "op": "logic.if",
      "args": [
        "$n.hasQuote",
        "$n.quoteDiffRaw",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "quoteIsOver",
      "op": "logic.gt",
      "args": [
        "$n.quoteDiffWon",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "quoteStatusIfPresent",
      "op": "logic.if",
      "args": [
        "$n.quoteIsOver",
        {
          "literal": "over"
        },
        {
          "literal": "ok"
        }
      ]
    },
    {
      "id": "quoteStatus",
      "op": "logic.if",
      "args": [
        "$n.hasQuote",
        "$n.quoteStatusIfPresent",
        {
          "literal": "none"
        }
      ]
    }
  ],
  "outputs": [
    {
      "id": "depositWon",
      "ref": "$n.checkedDeposit",
      "type": "money"
    },
    {
      "id": "monthlyRentWon",
      "ref": "$n.effectiveRentWon",
      "type": "money"
    },
    {
      "id": "baseWon",
      "ref": "$n.baseWon",
      "type": "money"
    },
    {
      "id": "wolseRule",
      "ref": "$n.wolseRule",
      "type": "text"
    },
    {
      "id": "wolseMultiplier",
      "ref": "$n.wolseMultiplier",
      "type": "integer"
    },
    {
      "id": "bracketId",
      "ref": "$n.bracketId",
      "type": "text"
    },
    {
      "id": "ratePerMille",
      "ref": "$n.ratePerMille",
      "type": "integer"
    },
    {
      "id": "limitWon",
      "ref": "$n.limitWon",
      "type": "money"
    },
    {
      "id": "rawFeeWon",
      "ref": "$n.rawFeeWon",
      "type": "money"
    },
    {
      "id": "capApplied",
      "ref": "$n.capApplied",
      "type": "boolean"
    },
    {
      "id": "maxFeeWon",
      "ref": "$n.maxFeeWon",
      "type": "money"
    },
    {
      "id": "vatWon",
      "ref": "$n.vatWon",
      "type": "money"
    },
    {
      "id": "maxTotalWon",
      "ref": "$n.maxTotalWon",
      "type": "money"
    },
    {
      "id": "quoteDiffWon",
      "ref": "$n.quoteDiffWon",
      "type": "money"
    },
    {
      "id": "quoteStatus",
      "ref": "$n.quoteStatus",
      "type": "text"
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "kpi",
        "refs": [
          "maxTotalWon",
          "maxFeeWon",
          "vatWon"
        ]
      },
      {
        "type": "breakdown"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ],
    "mobileTabs": [
      "input",
      "result",
      "detail"
    ]
  },
  "privacy": {
    "storage": "optIn",
    "share": "none",
    "shareFields": [],
    "allowSensitiveShare": false
  },
  "oracles": {
    "manifest": "tools/oracles/index.json",
    "required": [
      "KR-LAW-01-SALE-500M",
      "KR-LAW-02-SALE-1000M",
      "KR-LAW-03-SALE-180M-CAP",
      "KR-LAW-04-JEONSE-300M",
      "KR-LAW-05-WOLSE-UNDER50M-X70",
      "KR-SALE-45M-CAP",
      "KR-WOLSE-50M-X100-BOUNDARY",
      "KR-OFFICETEL-SALE-400M",
      "KR-OTHER-COMMERCIAL-OVERQUOTE"
    ]
  },
  "acceptance": {
    "capabilities": [
      "amount",
      "boundary",
      "field"
    ],
    "print": false,
    "offline": true
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
