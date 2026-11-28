# Joanna Mariya James — portfolio

A soft, playful portfolio with a public site and a private content dashboard at `/admin`, backed by Supabase.

## 1. Overview

| Page | What it shows |
| --- | --- |
| Home `/` | Name, intro, contact links (clicking the email copies it), about text and skills, over a pastel map of drifting flights |
| Journey `/journey` | Milestones as colourful cards with a detail drawer; category filters and date sorting appear once there is something to filter or sort |
| Interests `/interests` | A card for each hobby, with photos |
| Contact `/contact` | Work email (click to copy), LinkedIn, X and Instagram |
| `/admin` | Sign in, overview, add/edit/delete/publish/reorder content, image uploads |

**The flights** are a nod to a love of aviation. They are decorative and simulated, appear on the home page only, and can be paused (they start paused under `prefers-reduced-motion`). Routes are in `src/features/radar/flights.ts`; outlines come from Natural Earth via `world-atlas`. Lines between India, Pakistan and China are disputed and not drawn.

**Design.** Pastel pink, lilac, butter, mint and sky with plum ink; *Bricolage Grotesque* and *Instrument Serif*, self-hosted. The sidebar collapses on desktop and becomes a drawer on phones.

**Placeholders.** Missing photos are drawn and labelled; missing details are hidden or marked "coming soon".


## 2. Tech stack

React 19, TypeScript, Vite, React Router, TanStack Query, Motion, React Hook Form + Zod, Lucide icons, d3-geo + TopoJSON, plain CSS with design tokens, Supabase (Auth, Postgres, Storage). Tests use Vitest, PGlite and Playwright.

```
src/
  components/      shared UI (header, dialog, media, placeholders)
  features/        shell, radar, home, journey, interests, contact
  features/admin/  dashboard, forms, auth, content API (loaded only on /admin)
  pages/           routes
  data/            public data access and starter content
  hooks/ lib/ types/ styles/
supabase/          migrations, seed, create-admin script
tests/             unit, database security and browser tests
```

## 3. Installation

Requires Node 20.19 or newer.

```bash
npm install
```

## 4. Run locally

```bash
npm run dev
```

Open the address Vite prints (usually http://localhost:5173). **Without environment variables the public site shows the built-in starter content** and `/admin` explains how to connect a backend.

Production build and local preview:

```bash
npm run build
```

```bash
npm run preview
```

## 5. Environment variables

Copy `.env.example` to `.env.local` and fill in:

| Variable | Where to find it |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `VITE_SUPABASE_ANON_KEY` | Same page → publishable (or legacy `anon`) key |

Both are designed to be public; Row Level Security is what protects data. **Never** put a `service_role` or secret key in a `VITE_` variable, or anywhere in this project. `.env*` files are git-ignored (except the example).

Restart the dev server after changing them. If they are missing in production, the site silently falls back to starter content, so check them if your edits don't appear.

## 6. Supabase project setup

1. Create a project at supabase.com.
2. Open **SQL Editor** and run these files, in order, each as its own query:
   1. `supabase/migrations/20260101000001_schema.sql`
   2. `supabase/migrations/20260101000002_rls.sql`
   3. `supabase/migrations/20260101000003_storage.sql`
   4. `supabase/seed.sql` (starter content; safe to re-run)
3. Under **Authentication → Sign In / Providers**, turn **off** "Allow new users to sign up".
4. Create your admin account (section 11).
5. Run **Advisors → Security** and review anything it reports.

## 7. Database schema

| Table | Purpose | Notable columns |
| --- | --- | --- |
| `profiles` | One row: your intro, about text and contact details | `headline`, `about_body`, `statements[]`, `details` (JSON), `portrait_path`, `gallery`, `email` |
| `projects` | Unused: kept in the schema from the earlier design, not shown or editable | |
| `timeline_entries` | Milestones | `title`, `category`, `description`, `month`, `year`, `image_path`, `technologies[]`, `links` (JSON), `published`, `sort_order` |
| `skills` | Toolbox | `name`, `group_name`, `status`, `note`, `published`, `sort_order` |
| `hobbies` | Beyond the screen | `title`, `kicker`, `description`, `topics[]`, `photos`, `published`, `sort_order` |
| `social_links` | Contact links | `label`, `url`, `published`, `sort_order` |
| `admin_users` | Who may manage content | `user_id` |

Check constraints validate lengths, dates (month and year together or neither), slugs, link schemes (no `javascript:` or `data:`) and JSON shapes, so bad data is refused even if it bypasses the forms.

## 8. SQL migrations

They live in `supabase/migrations/`. With the Supabase CLI you can apply them instead of pasting:

```bash
npx supabase init
```

```bash
npx supabase link --project-ref YOUR-PROJECT-REF
```

```bash
npx supabase db push
```

Then run `supabase/seed.sql` in the SQL editor. For later changes add a new migration file; don't edit ones already applied.

Starter content is defined once in `scripts/starter-content.mjs`; `npm run content:seed` regenerates the preview JSON and `seed.sql`.

## 9. Row Level Security

Defined in `20260101000002_rls.sql`.

| Caller | Content tables | `profiles` | `admin_users` |
| --- | --- | --- | --- |
| Anonymous | read published rows | read | no access |
| Signed in, not admin | read published rows | read | no access |
| Admin | full read and write | read, create, update | no access through the API |

"Admin" means the user's id is in `admin_users`, checked by `public.is_admin()`. Nobody can add themselves: the table has no grants or policies. The `/admin` route guard is only for the interface; the database enforces permissions.

## 10. Storage

One **private** bucket, `media`, created by the third migration: 8 MB limit; JPEG, PNG, WebP and AVIF only (no SVG).

- Visitors can load a file only while published content (or your profile) references it.
- Only admins can upload, replace or delete, and uploads must use generated names inside `timeline/`, `hobbies/` or `profile/`.
- The browser resizes images to at most 2400 px and re-encodes them before upload, which also strips camera metadata such as GPS.
- The site uses signed URLs valid for 6 hours. A link already handed to a visitor keeps working until it expires, even if you unpublish in the meantime. To revoke at once, delete the image.
- Replaced and removed images are deleted after you save. Closing a browser tab mid-edit can leave an unused file behind; it stays private.

## 11. First admin account

1. **Authentication → Users → Add user → Create new user.** Use your email and a long, unique password, with auto-confirm on.
2. Open `supabase/create-admin.sql`, paste it into the SQL editor, replace `you@example.com` with that email, and run it. It should return one row. Don't commit your edited copy.
3. Go to `/admin` and sign in.

Forgotten password: reset it from the Supabase dashboard (the site has no reset screen). To remove an admin, delete their row from `admin_users`. Enable MFA on your Supabase account itself.

## 12. Deploy to Vercel

1. Push this folder to a Git repository (`.gitignore` already excludes secrets and build output).
2. In Vercel, **Add New → Project** and import it. The Vite preset is detected; `vercel.json` adds the route rewrite and security headers.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under Environment Variables.
4. Deploy. Environment variables are baked in at build time, so redeploy after changing them.
5. In Supabase → Authentication → URL Configuration, set the Site URL to your domain.

Link previews and the initial page title come from `index.html`; edit the title and meta tags there once your name is set.

## 13. Managing content

Sign in at `/admin`. **Overview** shows published and draft counts, recent changes, and a "Still to fill in" list.

**Add a milestone:** Timeline → Add milestone → title, category, month and year, description, optional image and links → **Publish**. It appears on the site on the next page load. **Save draft** keeps it private.

| To… | Do this |
| --- | --- |
| Change your name, headline, about text, photo, email | About and contact → Save changes |
| Add LinkedIn, GitHub or other links | Social links → Add link → Publish |
| Change the X or Instagram link | Social links → add one for the same site; it replaces the built-in one in `src/features/contact/links.ts` |
| Say how well you know a skill | Skills → use the status menu on each row |
| Create a new timeline filter | Type a new category on any milestone |
| Reorder | Arrow buttons on each list (clear search and filters first) |
| Hide something | Unpublish |
| Italic headline words | Wrap them in `*asterisks*` |

Dated entries sort by date; undated ones follow in your manual order.

**Do these first:** add your name, email and social links; date the milestones; set skill statuses (they start as "Have worked with"); upload photos. The starter text on the site is written in your voice from the details supplied, so read it and correct anything that doesn't sound like you.

## Testing

```bash
npm run typecheck
```

```bash
npm test
```

```bash
npm run test:e2e
```

- `npm test` runs the real migrations and seed in an in-process Postgres (PGlite) and attacks the policies as an anonymous visitor, a non-admin and an admin.
- `npm run test:e2e` drives the built app in your installed Google Chrome: routes, the sidebar, the map, filters, dialogs, the dashboard create, edit, publish and delete flows, uploads, layouts from 320 px to 1440 px and automated accessibility scans.
- **Limit:** the browser tests talk to `tests/support/fake-supabase.mjs`, a local stand-in for Supabase's HTTP APIs that runs queries under the same database policies. It is not Supabase itself. After connecting your project, walk through: sign in, publish a milestone with an image, view it signed out, unpublish, delete.

Ports 4310, 4311 and 54399 must be free.
