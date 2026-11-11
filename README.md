<div align="center">

# NIAT Campuswise Calendar

**Every campus. Every day.**

One live activity calendar for every NIAT campus: what's on today, this week and the months ahead.

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Postgres](https://img.shields.io/badge/Neon-Postgres-00E599?logo=postgresql&logoColor=white)
![Drizzle](https://img.shields.io/badge/Drizzle-ORM-C5F74F?logo=drizzle&logoColor=black)

**Author:** Rajveer Sharma · **Built:** 7–10 November 2026 · **ⓒ NIAT Campuswise Calendar by NxtWave**

</div>

---

## What it does

NIAT runs academic and campus activities at 45 partner universities. NIAT Campuswise Calendar brings every campus's plan into one calendar, so leadership, programme managers and campus teams see the same picture, and students see their own campus.

| For | What they get |
|---|---|
| **Students and visitors** | The site itself, no sign-in: today, the week, the month and all events. Students pick their campus once and get their own home with exams, holidays and a countdown. |
| **Campus teams** | Add and update events, mark what happened, add dates when they're fixed, and undo any status later. |
| **Leadership and ops** | University-wise planning health, Needs attention (late, didn't happen, not planned), analytics and Excel export. |
| **Admins** | People and roles, universities and batches, category words, the public calendar on/off switch, Excel import with undo, the audit log, and a "Sundays are holidays" switch. |

## Screens

- **Today's snapshot** · what's on now, starting soon and needing attention, across all campuses
- **Day-wise** · one day at a time, grouped by campus or type
- **Month view** · a busy-day grid, the selected day, and what the month is made of
- **Events** · the full list with filters, bulk "Mark done" and Excel export
- **University-wise** · academic, activity and holiday counts per batch, for a month or the next 3 months
- **Needs attention** · late confirmations, didn't-happen items and gaps in planning
- **Admin panel** · people, universities, categories, import, public calendar, analytics and audit log

Light and dark themes, phone-first layouts, and built for keyboard and screen-reader use.

## Built with

| Layer | Choice |
|---|---|
| App | Next.js 16 (App Router, Cache Components), React 19, TypeScript |
| UI | Tailwind CSS v4, shadcn/ui on Base UI, Motion, lucide icons |
| Data | Neon Postgres, Drizzle ORM, row-level security per role |
| Sign-in | Email and password (admins set and reset them), private sign-in link |

## Getting started

Requires **Node 22 or newer** and a **Neon Postgres** database.

```bash
npm install
# create .env.local with the variables below
npm run db:check        # both database connections should say OK
npm run db:migrate      # create the tables
npm run db:seed         # reference data: categories, holidays, settings
npm run dev             # http://localhost:3000
```

### Environment variables (`.env.local`, never committed)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Pooled connection as the restricted `app_user` role (set up by `npm run db:setup-app-role`) |
| `DATABASE_URL_UNPOOLED` | Direct owner connection, for migrations, seeds and imports |
| `AUTH_SECRET` | 32+ random characters for signing sessions |
| `SIGNIN_PATH` | Private team sign-in link: the page lives at `/s/<SIGNIN_PATH>` (a word of 6+ letters, digits, `-` or `_`) |

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` · `npm start` | Production build and serve |
| `npm run check` | Lint, typecheck and format check |
| `npm run db:generate` · `npm run db:migrate` | Write a migration from schema changes · apply migrations |
| `npm run db:import -- --file plan.xlsx [--apply]` | Preview or import a planning sheet (also in Admin › Import from Excel) |
| `npm run db:import -- --undo-last` | Undo the last import |
| `npm run people -- list \| add \| deactivate` | Manage who can sign in |
| `NEW_PASSWORD=… npm run people -- set-password --email …` | Set someone's password from the command line (normally done in Admin › People) |
| `npm run public-link` | Print where the public calendar is |
| `npm run db:verify-rls` | Prove the database permission rules for every role |

## Project layout

```
src/
  app/                  routes: campus chooser (/), each campus (/<campus>, /day, /month, /events), team app (/app), admin, sign-in
  components/calendar/  screens, banners, cards, drawer, editors
  components/admin/     admin panel sections
  domain/               business rules as pure functions (dates, status, health, permissions)
  features/             screen logic and form validation
  server/               database schema, queries, actions, auth, Excel import
drizzle/                SQL migrations
scripts/                setup, seeding, import and maintenance
```

## Security in short

- The public calendar only ever receives public data for the chosen campus: no other campus, remarks, reasons or contact details.
- Search engines may list the public calendar; the team app and sign-in are never listed.
- Every change is checked on the server and runs under the person's own database role.
- The team sign-in page is private; team pages show "not found" to everyone else.
- Every change is kept in an append-only audit log.

---

<div align="center">

**NIAT Campuswise Calendar** · Author: **Rajveer Sharma** · 7–10 November 2026

ⓒ NIAT Campuswise Calendar by NxtWave. All rights reserved.

</div>
