# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

SiteKanakku is a mobile-first, bilingual (English / Tamil) cash ledger for small building contractors in Tamil Nadu. It tracks money received from clients, bills from contractors and suppliers, payments made, GST, and client payment stages across several construction sites. It is being turned from a single-file demo into a commercial Android/iOS app (Capacitor + React + Supabase).

## Layout

- `SiteKanakku (2).html`: the original single-file demo. **Reference only, don't edit it.** Tests read it to check the port's numbers. Line 1 is the skeleton the artifact host added when publishing; the authored page starts at `<title>`.
- `app/`: Vite + React 19 + TypeScript.
  - `src/lib/` holds the framework-free domain logic ported from the demo.
  - `src/views/`, `src/sheets/` and `src/components/` are the React screens. They are a 1:1 port of the demo; class names and CSS (`src/index.css`) are copied verbatim from it.
  - `src/state/AppContext.tsx` is the demo / offline data provider. It saves to `localStorage` key `sitekanakku-v3` and imports the old `sitekanakku-v2` data once. Screens only use `useApp()` and its `actions`, so a Supabase-backed provider can replace this one without touching them.
  - Fonts are bundled through `@fontsource` (no Google Fonts CDN), so the app works offline.
- `supabase/`: `config.toml` and SQL `migrations/`. This is where tenancy, roles and business rules are enforced.
- Capacitor isn't added yet. The app ID (e.g. `in.sitekanakku.app`) can never change once it's published, so the user must choose it before `npx cap init`.

## Commands (run in `app/`)

```sh
npm run dev                            # Vite dev server
npm run build                          # tsc -b && vite build
npm run lint
npm test                               # all Vitest suites (unit + DB)
npx vitest run src/lib/money.test.ts   # one file
npx vitest run -t "supervisor"         # tests whose name matches
```

Supabase CLI isn't installed globally; use `npx -y supabase@2.22.12 <cmd>` from the repo root. `supabase start` / `supabase db reset` need Docker.

## Domain logic (`app/src/lib`)

- **Money is integer paise everywhere** (`amountPaise`, `budget_paise bigint`). Convert at the edges with `toPaise`, `parseAmount`, `money` (₹ L / Cr) and `full` (`en-IN` grouping). Amounts include GST; `gstPaise()` backs it out as `amt × rate ÷ (100 + rate)`.
- `txn.kind` is `receipt` (money in from the client, no party), `bill` (adds to what you owe a party) or `payment` (money out). `txn.status` is `approved | pending | rejected`, and only `approved` counts (`ledger.ts`: `projectStats`, `partyStats`, `totals`, `nextDue`).
- `permissions.ts` ports the demo's `PERM` table (owner / supervisor / accountant / client). It **only decides what the UI shows.** The real enforcement is RLS. `APPROVAL_LIMIT_PAISE` must match the DB trigger.
- `i18n.ts` was extracted verbatim from the demo. Add every new key to both `en` and `ta`; `translate()` falls back to English, then to the key.
- `legacy.ts` converts the demo's `localStorage` shape (`sitekanakku-v2`, rupees, "no status" = approved) into domain types. `legacySample.ts` is the demo's `sample()` copied verbatim.
- `legacy.test.ts` pulls `sample`, `pstats`, `qstats` and `totals` out of the reference HTML, runs them, and asserts the ported logic gives the same totals to the rupee. Keep it passing when you touch ledger math.

## Backend (`supabase/migrations`)

- **Multi-tenant:** one `orgs` row per contractor business, and `org_id` on every table. Child tables use composite FKs `(org_id, x_id)`, so rows can't point across orgs.
- **Roles:** a `members` row has `role` and `user_id`. `user_id` is null until the invited phone number logs in and calls `claim_invites()`. Phones are stored as digits with country code (`919840012345`), as `auth.users` stores them (see `normalizePhone`). `member_sites` limits supervisors and clients to their assigned projects. Removing a member sets `removed_at`; never hard-delete members who have entries.
- **RLS helpers** live in schema `private` (`member_id`, `role_in`, `has_role`, `can_see_project`). They are `SECURITY DEFINER` so policies don't recurse into `members`. Use them in new policies.
- **Rules enforced in the DB, not the app:** supervisors can't see receipts or milestones, can't add receipts, and can't edit. A trigger forces their payments over ₹25,000 to `pending`, and the client-sent `status` is never trusted. Supervisors can delete their own entry for 15 minutes after the server `created_at`. Only owners approve. `created_by`, `created_at` and `org_id` are frozen on update. There must always be one active owner. `audit_log` is written only by triggers and app users can't write to it.
- **Sign-up:** `create_org(org_name, my_name)` creates the org and makes the caller its owner.
- `app/db-tests/rls.test.ts` runs every migration in PGlite (in-memory Postgres) with a small stub of Supabase's `auth` schema, then checks the rules as each role. Add a case there for any new policy or trigger. It doesn't cover Supabase Auth or PostgREST.
- Login is phone OTP only. `claim_invites()` and `create_org()` only trust a phone with `phone_confirmed_at` set, so `[auth.sms] enable_confirmations` must stay true. `config.toml` only configures the local stack; make the same auth settings in the hosted project's dashboard. Local login uses fixed test OTPs (`[auth.sms.test_otp]`). Real SMS in India needs TRAI DLT registration.
- Deleting the sole owner's `auth.users` row fails: `ON DELETE SET NULL` trips the keep-an-owner trigger. The future account-deletion path must delete the org, or transfer ownership, first.
- Supervisors and clients can only read their own `members` row, so author names ("by Murugan") will need a narrow `id, name` view or a definer function when the UI is ported.

## Product decisions

- Subscription billing is **deferred**. The ₹299 / founding-member text in the demo is a placeholder. Don't build paywalls, store billing or feature gating unless asked.
- Login is a **demo username login** for now (`views/Login.tsx`, `actions.login`). Any member's `username` signs them in with no password, and the session is `Saved.uid` in `localStorage`. The logged-out home page lists the demo accounts. Phone OTP through Supabase replaces it. The old "Switch user" toggle is gone.
- Before store submission, remove the demo-only features (username-only login, the demo accounts list, "Reset sample data") and add in-app account deletion.
