---
name: tailwind-css
description: Styles UI in this repo with Tailwind CSS v4 and the shadcn/ui token system — adding or adjusting components, layouts, theme colors, dark mode, animations and responsive behavior. Use it when asked to "estiliza", "agrega un componente", "cambia el tema", fix spacing/colors, or make a screen responsive. Do not use it to install or reconfigure Tailwind (v4 is already wired) or for non-visual logic.
---

# Tailwind CSS in SGN Control

This project runs Tailwind CSS v4 through the Vite plugin. There is no `tailwind.config.js` and no PostCSS config on purpose — v4 is configured in CSS. Do not create them.

## Current setup

| Piece | Location |
|---|---|
| Tailwind v4 plugin | `vite.config.ts` → `tailwindcss()` |
| Entry stylesheet | `src/index.css` → `@import "tailwindcss"; @import "tw-animate-css";` |
| Theme tokens | `src/index.css` → `@theme inline { … }`, then `:root` and `.dark` |
| Component variants | `class-variance-authority` (`cva`) inside `src/components/ui/*` |
| Class merging | `cn()` from `src/lib/utils.ts` (`clsx` + `tailwind-merge`) |
| shadcn config | `components.json` — style `new-york`, base `slate`, CSS vars on, icons `lucide` |

`README` of the stack: utility-first classes in JSX; no separate CSS files for component styling.

## Non-negotiable rules

1. **Use semantic tokens, not palette colors.** `bg-background`, `text-foreground`, `bg-card`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-primary-foreground`, `bg-destructive`, `bg-accent`, `ring-ring`, `bg-sidebar`. Raw `bg-slate-100` or hex values break dark mode and theming.
2. **Merge classes with `cn()`** whenever a component accepts `className`, so callers can override: `cn("px-4 py-2", className)`.
3. **No `tailwind.config.js`, no PostCSS config, no `@tailwind base/components/utilities`.** In v4 those directives are replaced by `@import "tailwindcss";`.
4. **No inline `style` for what a utility covers.** Reserve `style` for values that are truly dynamic at runtime (chart sizes, CSS variables computed from data).
5. **Prefer existing `src/components/ui/*` primitives** over new markup. Add a shadcn component with `npx shadcn@latest add <name>`; it lands in `src/components/ui` using the aliases in `components.json`.

## Tokens and theming

- `@theme inline` maps CSS variables to utilities, so `--color-primary` becomes `bg-primary` / `text-primary` / `border-primary`.
- Light and dark values live in `:root` and `.dark` in `src/index.css`. `next-themes` toggles the `dark` class on the root; the `@custom-variant dark (&:is(.dark *))` line makes `dark:` work.
- Add a new color by defining `--color-<name>` in `@theme inline` **and** `--<name>` in both `:root` and `.dark`. Do not add a one-off palette class.
- Charts read `--chart-1` … `--chart-5`; sidebar reads `--sidebar-*`. Change those variables, not the components, when adjusting those areas.
- Radii derive from `--radius` (`0.625rem`): `rounded-sm|md|lg|xl|2xl|3xl|4xl` follow it.
- The base layer already applies `border-border` to all elements and `bg-background text-foreground` to `body`; do not repeat those on wrappers.

## Writing utilities

- **Order for readability:** layout/display → flex/grid → spacing → sizing → typography → color/border → state/responsive. There is no `prettier-plugin-tailwindcss`, so nothing enforces sorting; be consistent instead.
- **Responsive is mobile-first.** Start with the base layout, then `sm:` `md:` `lg:` `xl:` `2xl:`. Keep table and dashboard layouts usable at `md` before adding wide-screen polish.
- **Variants:** `hover:`, `focus-visible:`, `disabled:`, `data-[state=open]:`, `aria-expanded:`, `group-*`, `peer-*`, `has-*`, `*:` (direct children), `not-*`.
- **Sizing shorthand:** `size-4` instead of `h-4 w-4` when both match.
- **Arbitrary values** (`w-[calc(100%-2rem)]`, `bg-(--brand)`) are a last resort; use a token or a spacing step first.
- **Animations** come from `tw-animate-css`: `animate-in`, `fade-in-0`, `zoom-in-95`, `slide-in-from-top-2`. Copy the pattern already used in dialogs, dropdowns and popovers instead of inventing keyframes.
- **Focus and a11y:** interactive elements need a visible focus ring (`focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`), icon-only buttons need `aria-label` plus `sr-only` text, and never use `outline-none` without a replacement indicator.
- **Truncation and overflow:** prefer `truncate`/`line-clamp-*` over fixed heights in tables and cards.

## Common v4 pitfalls

| Wrong | Right |
|---|---|
| `bg-opacity-50`, `text-opacity-*` | `bg-black/50`, `text-white/70` |
| `flex-shrink-0`, `flex-grow` | `shrink-0`, `grow` |
| `overflow-ellipsis` | `text-ellipsis` or `truncate` |
| `decoration-slice` | `box-decoration-slice` |
| `@apply` for whole new components | Put classes in JSX; `@apply` only inside `@layer base` like the existing base rules |
| `dark:bg-*` on every surface | Tokens already flip; use `dark:` only for genuinely dark-specific tweaks |

## Verify

- `npm run build` — the only full TypeScript check; catches broken imports and `cva` variant types.
- `npm run lint` — ESLint; pre-existing legacy errors exist, so compare against the baseline instead of fixing unrelated files.
- Visually check both themes and the `md` breakpoint in `npm run dev` when touching tokens or layout.
