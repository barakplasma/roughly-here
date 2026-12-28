# Contributing

Thanks for helping improve **Roughly Here**!

## Local Setup

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck  # typechecks src/ and functions/
npm test           # Vitest suite
npm run build      # typecheck + production bundle in dist/
```

## Good Ways to Contribute

### 1. Proposing New Anchors

More reliable, non-CDN regional endpoints are the biggest accuracy win (especially outside North America and Europe).

- An anchor must be an HTTPS endpoint fixed to one known city — **never** behind a CDN, anycast VIP, or global proxy.
- `src/anchors/gaps.json` holds at most one server per country that has no cloud anchor. Remove a gap server if a cloud anchor opens there or its operator objects.
- Prefer commercial cloud object-storage or regional ping endpoints with predictable `uncertaintyKm`.
- Avoid high-risk TLDs commonly flagged by browser security filters (see `src/probe/plan.test.ts`).
- Verify candidates from multiple continents before opening a PR:

```bash
npm run verify-anchors -- scripts/anchor-candidates.json
```

### 2. Adding or Refining a Translation

Display strings live under `src/i18n/`:

1. Add the locale code to `Locale` in `src/i18n/types.ts`.
2. Copy `src/i18n/en.ts` to `src/i18n/<code>.ts` and translate every key.
3. Register it in `src/i18n/index.ts` (`DICTS`, `LANG_OPTIONS`, and `normalizeLocale`).
4. Add regional terminology / country alias checks to `src/i18n/i18n.test.ts`.

Never feed the display language into the location estimator.

### 3. Reporting Bugs & Edge Cases

- Include browser/OS, whether you're on a VPN, cellular, satellite, or hardened privacy settings (e.g., Firefox `privacy.resistFingerprinting` timer coarsening), and whether WebGL or the 2D canvas fallback was active.
- Do not commit personal IP addresses, precise GPS coordinates, or home-connection raw run dumps.

## Pull Request Checklist

- `npm run typecheck` passes (both `src/` and `functions/`)
- `npm test` passes
- `npm run build` succeeds
- Keep changes focused and match existing TypeScript / CSS conventions
