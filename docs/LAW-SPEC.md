# LAW-SPEC: South Korea Real Estate Brokerage Fee Cap (`kr-brokerage-fee`)

## 1. Metadata & Effective Window
- **App Slug**: `kr-brokerage-fee`
- **Jurisdiction**: South Korea (KR)
- **Statute / Scheme**: Licensed Real Estate Agents Act Enforcement Rule (*공인중개사법 시행규칙*) — Nationwide Residential Sale & Lease Brokerage Fee Ceilings (0.4%–0.7% Sale / 0.3%–0.6% Lease) & Wolse Conversion (×100 / ×70)
- **Active Law Window**: `2021-10-19` to `2026-12-31`
- **Review Due (`reviewDue`)**: `2027-01-01`
- **Currency & Rounding**: KRW (₩); exact integer won (VAT 10% separate for general-taxpayer brokers).
- **R0 Status**: `R0-VERIFIED`

## 2. Official Primary Sources
| ID | Authority | Document / Page | Official URL |
|---|---|---|---|
| S1 | Ministry of Land, Infrastructure and Transport (국토교통부 / MOLIT) | 주택 중개보수 상한요율표 (매매 0.4–0.7%, 임대차 0.3–0.6%, 오피스텔 0.5/0.4%, 월세 환산보증금 ×100/×70) | https://www.molit.go.kr/ |
| S2 | Seoul Metropolitan Government (서울특별시) | 부동산 중개보수 요율표 안내 | https://land.seoul.go.kr/ |

## 3. Statutory Parameters, Rules & Exact Formula

### 3.1 Input Fields & Cross-Field Guards
| Field | Type | Range / Enum | Default | Guard / Validation Rule |
|---|---|---|---|---|
| `dealType` | enum | `sale` \| `lease` | `sale` | `sale` = residential purchase/exchange; `lease` = jeonse or wolse rental. |
| `depositOrPriceKrw` | integer | `>= 0` | `500000000` | Sale price or lease deposit in KRW. |
| `monthlyRentKrw` | integer | `>= 0` | `0` | Monthly rent (*월세*, used when `dealType == 'lease'`). Converted via `deposit + rent * 100`; if `< 50,000,000`, recalculated as `deposit + rent * 70`. |

### 3.2 Core Statutory Constants (Residential Upper-Limit Rates, S1, S2)
1. **Residential Sale (*매매*)**:
   - `< 50M`: `0.6%` (cap `₩250,000`); `50M–<200M`: `0.5%` (cap `₩800,000`); `200M–<900M`: **`0.4%`**; `900M–<1.2B`: **`0.5%`**; `1.2B–<1.5B`: **`0.6%`**; `>= 1.5B`: **`0.7%`**.
2. **Residential Lease (*임대차*)**:
   - `< 50M`: `0.5%` (cap `₩200,000`); `50M–<100M`: `0.4%` (cap `₩300,000`); `100M–<600M`: **`0.3%`**; `600M–<1.2B`: **`0.4%`**; `1.2B–<1.5B`: **`0.5%`**; `>= 1.5B`: **`0.6%`**.
3. **Wolse Conversion Rule**: `base = deposit + rent * 100`; if `base < 50,000,000` then `base = deposit + rent * 70` (S1).

### 3.3 Exact Calculation Algorithm
```text
if dealType == 'sale':
  amount = depositOrPriceKrw
  if amount < 50e6: fee = min(250000, round0(amount * 0.006))
  elif amount < 200e6: fee = min(800000, round0(amount * 0.005))
  elif amount < 900e6: fee = round0(amount * 0.004)
  elif amount < 1200e6: fee = round0(amount * 0.005)
  elif amount < 1500e6: fee = round0(amount * 0.006)
  else: fee = round0(amount * 0.007)
else:
  amount = depositOrPriceKrw + monthlyRentKrw * 100
  if amount < 50e6: amount = depositOrPriceKrw + monthlyRentKrw * 70
  if amount < 50e6: fee = min(200000, round0(amount * 0.005))
  elif amount < 100e6: fee = min(300000, round0(amount * 0.004))
  elif amount < 600e6: fee = round0(amount * 0.003)
  elif amount < 1200e6: fee = round0(amount * 0.004)
  elif amount < 1500e6: fee = round0(amount * 0.005)
  else: fee = round0(amount * 0.006)
```

## 4. Independent Ground-Truth Spot Checks (5 Cases)
1. **Case 1 (Sale ₩500M -> 0.4% = ₩2,000,000)**: `dealType=sale, depositOrPriceKrw=500000000, monthlyRentKrw=0, fee=2000000` (S1).
2. **Case 2 (Sale ₩1.0B -> 0.5% = ₩5,000,000)**: `dealType=sale, depositOrPriceKrw=1000000000, monthlyRentKrw=0, fee=5000000` (S1).
3. **Case 3 (Sale ₩180M -> 0.5% = ₩900k capped at ₩800,000)**: `dealType=sale, depositOrPriceKrw=180000000, monthlyRentKrw=0, fee=800000` (S1).
4. **Case 4 (Jeonse ₩300M -> 0.3% = ₩900,000)**: `dealType=lease, depositOrPriceKrw=300000000, monthlyRentKrw=0, fee=900000` (S1).
5. **Case 5 (Wolse deposit ₩10M + rent ₩300k -> 10M+30M=40M < 50M -> recalc 10M+21M=31M × 0.5% = ₩155,000)**: `dealType=lease, depositOrPriceKrw=10000000, monthlyRentKrw=300000, amount=31000000, fee=155000` (S1).

## 5. Uncertainties & Open Questions
- None.

## 6. Change Verification Gate Log
| Date | Verified By | Status | Summary | Sources Checked |
|---|---|---|---|---|
| 2026-12-31 | codex-law-backfill | `verified-enacted-in-force` | Verified Korean nationwide residential sale/lease brokerage fee ceiling tables and wolse ×100/×70 conversion across 5 independent spot checks before runtime audit. | S1, S2 |
| 2026-12-31 | r0-auditor-p2t1b5 | `verified-enacted-in-force` | Independent read-only audit vs `fee-calc.js`: all 6 sale & 6 lease ceiling brackets, wolse ×100/×70 conversion, and all 5 spot checks match. | S1, S2 |
