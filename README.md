# Korea Brokerage Fee Cap (`kr-brokerage-fee`)

A region-specific (`KR`) static web app that calculates South Korean statutory real estate brokerage commission ceilings (부동산 복비 상한) and VAT for residential housing, residential officetels (≤85㎡), and non-residential/commercial properties across sale, Jeonse, and Wolse transactions.

- **Region scope**: South Korea (`KR`, `data-region="KR"`)
- **UI Languages**: Korean (`ko`) and English (`en`), with automatic browser detection and fallback to `en`.
- **Public directory**: [TaiOne Web Apps](https://peterkuo.github.io/webApps/)
- **Live URL**: https://peterkuo.github.io/kr-brokerage-fee/

## Features

- **Statutory ceiling calculation**: Implements Annex 1 of the Enforcement Rule of the Licensed Real Estate Agents Act (`공인중개사법 시행규칙` 별표 1, effective Oct 19, 2021), including fixed won caps (`₩250,000` / `₩800,000` for lower-tier sales and `₩200,000` / `₩300,000` for lower-tier leases).
- **Wolse ×70 special rule**: Automatically applies `Deposit + (Rent × 70)` instead of `× 100` when the initial converted amount is under `₩50,000,000`.
- **VAT distinction**: Supports both General taxpayers (`+10%` VAT) and Simplified taxpayers (`0%` extra VAT above the statutory cap).
- **Broker quote verification**: Enter an optional agent quote to check whether it falls within the legal cap or exceeds it.
- **100% local & offline-ready**: Zero server uploads, zero external runtime dependencies, standalone `offline.html` via `Ctrl+S` / `⌘S` or **? → Download offline HTML**.
- **Disclaimer**: Calculations are provided for local estimation reference only and do not constitute formal legal or tax advice.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/kr-brokerage-fee/`. It excludes URL parameters, fragments, user input, and local/offline launches.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
