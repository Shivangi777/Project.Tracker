# GTeams Migration Tracker v2 (Next.js + Supabase)

A private project tracker for moving **gteams.ai** to **gteams-v2.vercel.app**. It has a dashboard, a kanban board, a list view, a people view and an activity log. Nothing is visible until you sign in.

```
app/            Next.js 16 App Router (login, dashboard, board, list, people, activity)
components/     UI, card panel, drag-and-drop board, charts
lib/            Supabase clients, types, helpers
proxy.ts        Runs on every request: checks the session, redirects to /login, adds security headers
supabase/       schema.sql + seed.sql
```

## 1. Set up the database (once)

1. In Supabase, open **SQL Editor → New query**. Paste `supabase/schema.sql` and run it.
2. Paste `supabase/seed.sql` and run it. This adds the 4 team members and 63 migration cards.
3. Go to **Authentication → Sign In / Providers**. Turn **"Allow new users to sign up"** OFF.

## 2. Create the logins (you control usernames and passwords)

Go to **Authentication → Users → Add user → Create new user**. Tick **Auto Confirm User** for each person.

| Person   | Email to enter            | They sign in with |
|----------|---------------------------|-------------------|
| Susan    | `susan@team.gteams.ai`    | `susan` + password |
| Suchit   | `suchit@team.gteams.ai`   | `suchit` + password |
| Prajwal  | `prajwal@team.gteams.ai`  | `prajwal` + password |
| Shivangi | `shivangi@team.gteams.ai` | `shivangi` + password |

These don't need to be real inboxes. The part before `@` is the username.

- **Change a password:** Authentication → Users → click the user → *Reset password* / *Update user*. Supabase's own password rules apply: Authentication → Providers → Email → minimum length / required characters.
- **Add a person:** run `insert into public.team_members (username, email, display_name, color) values ('alex','alex@team.gteams.ai','Alex','#0ea5e9');`. Then create their login as above.
- **Remove access instantly:** `update public.team_members set active = false where username = 'alex';`. You can also delete the user in Authentication.

## 3. Run it

```bash
npm install
cp .env.example .env.local   # already filled in if you got the zip
npm run dev                  # http://localhost:3000
```

**Deploy to Vercel:** push the folder to a private GitHub repo, then import it in Vercel. Under *Settings → Environment Variables*, add:

```
NEXT_PUBLIC_SUPABASE_URL=https://nubmztwfhqiygkajxtpc.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
NEXT_PUBLIC_LOGIN_EMAIL_DOMAIN=team.gteams.ai
```

Then in Supabase → **Authentication → URL Configuration**, set the Site URL to your Vercel URL.

> ⚠️ **Never** put the `sb_secret_…` key in this app, in Vercel or in Git. The app doesn't need it. If it was ever shared, rotate it in Supabase → Settings → API Keys.

## Security

- **Login wall:** `proxy.ts` checks the signed session on every request. A second check on the server confirms the user is on the team list before any page renders. A login that isn't on the list is signed out straight away.
- **Database:** RLS is on for every table. Logged-out requests are refused (permission denied, not just zero rows). A signed-in user who isn't an active team member gets no rows and can't write anything.
- **Audit fields can't be faked:** created by, assigned by, edited by, completed at and the activity log are all written by database triggers from the user's session. The activity log is read-only from the app.
- **Passwords** are handled by Supabase Auth (bcrypt, rate limiting, JWTs). The app never sees or stores them.
- **Headers:**
  - a strict Content-Security-Policy with a nonce for each request, so injected scripts can't run
  - HSTS
  - `X-Frame-Options: DENY` (blocks clickjacking)
  - nosniff
  - a strict Referrer-Policy
  - a locked-down Permissions-Policy
  - `noindex`, plus a `robots.txt` that blocks all crawlers
- **Other protections:**
  - Sign-out is CSRF-checked.
  - Redirects after login only go to pages inside the app (no open redirect).
  - CSV export is protected against formula injection.
  - The database enforces length limits on every field.

## Features

- **Dashboard:** % complete, progress over time, status donut, progress by landing-page section, team workload, priority and change-type breakdowns, deadlines, recently shipped (with what changed) and live activity. You can switch between this board and all boards.
- **Board:** drag and drop between columns. You can quick-add a card in any column, and set a colour, WIP limit and "counts as done" for each column. Columns can be added, edited, reordered and deleted. Boards can be created, renamed, recoloured and deleted (you type the name to confirm a delete).
- **Card panel:** every field saves automatically. It includes a checklist (add, tick, edit, delete), comments (you can edit and delete your own), full history, and who created / assigned / last edited the card. You can duplicate a card, delete it or copy a link to it.
- **New card:** set all fields and **build its checklist before creating it**.
- **List:** sort by any column, group by status, section, assignee, priority or category, change status and assignee inline, and export to CSV.
- **People:** a profile card per member with open, active, done and late counts, and their cards, including who assigned each one.
- **Activity:** a timeline grouped by day. Filter by person, by type of change, or to this board only.
- **Search and filters:** press ⌘K to search, and filter by person, status, priority, section, category, change type and label. There's also a "My cards" filter.
- **Live updates:** everyone's changes appear without a refresh (Supabase Realtime).
