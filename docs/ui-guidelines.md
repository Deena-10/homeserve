# HomeServe UI Guidelines

Canonical design tokens, shared components, layout patterns, copy standards, and sync workflow for HomeServe web applications.

## 1. Design Tokens

Tokens are defined as CSS custom properties in `frontend/ui-kit/tokens.css` (synced into each enabled app at `src/components/ui/tokens.css`) and mapped in Tailwind (`tailwind.config.js`). Light mode is shipped; `.dark` / `[data-theme="dark"]` variables are pre-declared for future activation.

### Color Palette (WCAG AA Checked)

| Token | Role | Contrast Notes |
|---|---|---|
| `--background` | Page canvas | Off-white `#FCFCFD` |
| `--surface` | Cards, dialogs, inputs | White `#FFFFFF` |
| `--foreground` | Primary body and heading text | Deep navy-slate (`> 15:1` on surface) |
| `--primary` / `--primary-hover` | Primary buttons, active links | Cobalt `#1952CC` with `#FFFFFF` foreground (`> 6.5:1`) |
| `--secondary` | Secondary actions and surfaces | Soft cool slate with `--foreground` text |
| `--accent` | Verified badges and completion highlights | Deep teal `#0F766E` with `#FFFFFF` foreground (`> 5.3:1`) |
| `--muted` / `--muted-foreground` | Subtle backgrounds and secondary text | Neutral tint with `> 7:1` foreground text |
| `--border` / `--input` / `--ring` | Hairlines, input outlines, focus rings | Accessible 2px `:focus-visible` outline |
| `--success`, `--warning`, `--danger`, `--info` | Semantic status and alert states | Dedicated `-subtle` background + `-subtle-foreground` pairs |

### Neutral, Spacing, Radius, Shadow, Typography, and Motion Scales

- Neutral scale: `--neutral-50` through `--neutral-900`.
- Spacing: 8px baseline rhythm (`p-4` 16px, `p-6` 24px, `gap-4` 16px, `gap-6` 24px, `py-8` 32px, `py-12` 48px).
- Radius scale: `--radius-sm` (`6px`), `--radius-md` (`8px`), `--radius-lg` (`12px`), `--radius-xl` (`16px`), `--radius-full`.
- Shadow scale: `--shadow-xs`, `--shadow-sm`, `--shadow-md`, `--shadow-lg` using low-opacity navy-slate tints.
- Typography: `@fontsource-variable/inter` bundled locally (no external CDN), mapped to `--font-sans` (`Inter Variable`, system fallback).
- Motion: `200ms` transitions (`--motion-duration`), globally collapsed to near-zero when `@media (prefers-reduced-motion: reduce)` matches.
- Print: `.no-print` utility class hides chrome elements when printing invoices.

## 2. UI Kit Components (`frontend/ui-kit`)

All 30 canonical components live in `frontend/ui-kit/` and have paired Vitest specs (`*.test.tsx`):

- Form controls: `Button` (variants `primary`, `secondary`, `outline`, `ghost`, `danger`, `link`; sizes `sm`, `md`, `lg`, `icon`; `loading` spinner), `Input`, `Textarea`, `Select` (Radix), `Checkbox` (Radix), `RadioGroup` / `RadioGroupItem` (Radix), `Switch` (Radix), `FormField` (label, required indicator, hint, alert error).
- Containers & data display: `Card` (`CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`), `Badge` (semantic status variants), `Avatar` (Radix image + initials fallback), `Table` (`TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`, `TableCaption`), `StatCard`, `RatingStars` (read-only display and arrow-key interactive `radiogroup` input).
- Navigation & layout: `PageHeader`, `Breadcrumb`, `Tabs` (`TabsList`, `TabsTrigger`, `TabsContent`), `Pagination`, `Stepper`, `Timeline`.
- Overlays & feedback: `Dialog`, `Sheet` (accessible drawer on `left`/`right`/`bottom`), `DropdownMenu`, `Tooltip`, `Toaster` (`sonner` + `toast` helper in `toast.ts`), `Alert` (`AlertTitle`, `AlertDescription`), `Skeleton`, `Spinner`, `EmptyState`, `ErrorState` (with retry action).

## 3. Layout Patterns

- App shell: Sticky top navigation bar (`max-w-6xl`), text wordmark, skip-to-content link (`#main-content`), desktop links, header search shortcut, account dropdown menu (`Avatar` + navigation + Logout), mobile navigation `Sheet`, footer (`no-print`), and clear `<header>`, `<main>`, `<nav>`, `<footer>` landmarks.
- Container widths: `max-w-6xl` (`1152px`) for discovery, catalog, bookings, and settings layouts; narrow `max-w-3xl` centered invoice paper layout.
- Responsive breakpoints: Verified at `360px` (mobile), `768px` (tablet), and `1280px` (desktop) without horizontal overflow.
- Booking & destructive flows: Multi-step `Stepper` for booking creation; `Dialog` confirmation for address deletion and booking cancellation; toast feedback paired with inline validation.

## 4. Tone of Voice and Formatting

- Plain English, direct, reassuring consumer copy. Never display raw database UUIDs, stack traces, or technical HTTP jargon in user-facing messages.
- Zero emoji or decorative unicode symbols anywhere in copy, icons, or documentation. Use `lucide-react` icons only.
- Currency: Format all INR prices with `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`.
- Date and time: Display dates and times in the `Asia/Kolkata` timezone (`Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', ... })`).

## 5. Adding or Updating Components and Syncing

1. Author or edit components and their Vitest tests inside `frontend/ui-kit/`. Keep variant `cva(...)` definitions in `variants.ts` rather than `.tsx` files so `react-refresh` lint checks stay clean.
2. Export new public symbols from `frontend/ui-kit/index.ts`.
3. Format `frontend/ui-kit/` with Prettier (`customer-web/.prettierrc`) before syncing.
4. Sync into enabled apps:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\sync-ui-kit.ps1
   ```

   Pass `-Apps customer-web,provider-web,admin-web` once additional apps adopt the UI kit.
5. Verify parity locally or in CI without modifying files:

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\scripts\sync-ui-kit.ps1 -Check
   ```

   `.github/workflows/ci.yml` runs `scripts/sync-ui-kit.ps1 -Check` on every push and pull request and fails if any synced app directory differs from `frontend/ui-kit/`.
