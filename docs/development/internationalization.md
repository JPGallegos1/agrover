# Internationalization and theme adoption

The landing, static 404, dashboard and mission-run view use English and Spanish. This is a
presentation concern: API contracts, query keys, route identifiers, domain records,
proper names (Agrover, T.A.T.U., RoVertito) and server-side analysis stay canonical.
Do not translate or rewrite stored evidence, user content, status codes or IDs.

## Architecture

- `packages/ui-foundation/src/messages.ts` owns the bundled i18next catalogs.
- `packages/ui-foundation/src/index.ts` owns normalization, detection, defensive
  persistence, instance creation and document metadata synchronization.
- The dashboard uses `react-i18next`, one instance created before React renders,
  and an accessible native language select. New routes should render
  `DocumentMetadata` with their surface's message keys when they arrive.
- The landing remains HTML/CSS plus a small browser-only i18next bundle. Its build
  copies the HTML, bundles `src/main.ts` with esbuild and compiles Tailwind CSS into
  `dist/assets`. Wrangler serves only those static assets; there is no React,
  SSR, Node runtime or request-time translation. Source HTML is usable English
  without JavaScript; the language control is revealed after initialization.
- `pnpm --filter @agrover/landing dev --ip 127.0.0.1 --port 4173` builds the assets
  before starting Wrangler. Rebuild assets after editing landing sources.

## Locale behavior

Preference order: a supported `?lang=` navigation preference, a stored
`agrover.locale` choice, the first supported `navigator.languages` entry, then
`navigator.language`, then English. `es-AR`/`es_ES` and `en-US` normalize to `es`
and `en`; unsupported values are ignored. Switching is immediate and explicitly
persists the normalized choice. Storage getter/read/write failures do not prevent
detection or switching. An incoming URL choice is adopted into local storage;
switching updates an existing `lang` parameter without discarding other query
parameters or the hash.

Local storage is origin-scoped: `agrover.ar`, `dash.agrover.ar`, and different
localhost ports do **not** share it. When adding a link between UI origins, use
`withLocale(absoluteFrontendUrl, locale)` and the current normalized locale. The
destination adopts `?lang=en|es`. Do not append locale parameters to API requests,
canonical record links, or asset URLs. The landing's dashboard links carry this
preference while retaining the configured or local dashboard host. The static 404
home link carries its current locale even when storage is unavailable.

## Adding messages

1. Add semantic, surface-scoped keys such as `dashboard.pending`, never English
   sentences as keys. Add matching, nonempty English and Spanish messages in the
   same change. The Spanish catalog is constrained to the English key shape.
2. In React, call `useTranslation()` and `t('surface.key', { variable })`. In static
   HTML, mark text-only elements with `data-i18n="surface.key"` and include readable
   English fallback text. Put embedded identifiers in separate elements or pass
   them through interpolation. Never insert translated strings as HTML.
3. Localize headings, descriptions, labels, loading/errors and route metadata.
   `syncDocument` updates `html[lang]`, title, description and existing Open Graph
   title/description/locale tags. Static HTML metadata stays English for crawlers
   that do not execute JavaScript; locale-specific SEO pages are a future decision.
4. Use `Intl` with the active locale for future dates/numbers. Never use translated
   display strings as enum values, storage keys or query keys.

New source comments, identifiers, documentation and repository prose should be in
English; Spanish belongs in the Spanish catalog (existing domain docs retain
their authority). Keep the two translations faithful to the same product claims.

The mission view localizes exact shipped demo phrases from either English or
legacy Spanish snapshots. Custom/edited scenario text is displayed verbatim.
Locale switching never mutates records or refetches mission data. API errors are
mapped to localized recovery messages instead of displaying raw server prose.

## Palette and components

Both surfaces compile **Tailwind v4** and import
`@agrover/ui-foundation/theme.css`. It defines runtime CSS variables and `@theme
inline` semantic utility mappings. Prefer `bg-background`, `text-foreground`,
`bg-primary text-primary-foreground`, `bg-secondary text-secondary-foreground`,
`border-border` and `ring-ring`, or the corresponding CSS variables.

| Role | Exact primitive |
| --- | --- |
| Primary / forest | `#19382B` |
| Secondary | `#C8D8AA` |
| Background | `#F5F1E7` |
| Destructive / terracotta | `#A84B30` |
| Foreground / text | `#232B26` |

Use the secondary with its forest foreground; use white on destructive fills.
Muted text, borders and inputs have explicit supporting neutral tokens. Forest
owns actions/focus; terracotta is reserved for destructive meaning, not decoration.
The dashboard retains its system body/serif display stacks; the landing retains
Plus Jakarta Sans and its video-led layout. The landing's existing variable names
alias the shared palette. Only a light theme
is composed. New dark mode work needs its own verified role mapping.

`apps/dashboard/components.json` configures shadcn for Tailwind v4, CSS variables,
and `@/` aliases (matched in TypeScript and Vite). Use `@/lib/utils` (`cn`) for
class merging. The initial `NativeSelect` intentionally keeps browser keyboard
and assistive-technology behavior. Add further shadcn components only as features
need them, retaining these semantic tokens rather than generated default colors.

## Verification

Run from the repository root using the pinned package manager:

```sh
corepack pnpm install
corepack pnpm build
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm test
corepack pnpm test:built-ui
corepack pnpm format:check
```

The foundation tests cover key/placeholder parity, regional detection, fallback,
storage failures, persistence and navigation propagation. Dashboard tests exercise
the actual router, mission creation/retrieval, language control, loading/errors, metadata and
404 recovery. Landing tests mount both source HTML pages and exercise detection,
switching, metadata, persistence and blocked storage. The built-UI check executes
the shipped landing bundle against both generated HTML pages, checks the dashboard
bundles include both catalogs, verifies resolved CSS and exact palette primitives,
and checks foreground/control contrast. Include desktop/mobile browser checks in
feature PRs when new layout or content is introduced.
