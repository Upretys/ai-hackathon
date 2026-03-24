# Passaic Opportunity Connect Frontend

Spec-locked Next.js frontend for Passaic County SNAP workflows:
- Public Opportunity Browser (`/opportunities`)
- SNAP hours view (`/my-hours`)
- Caseworker Care Command (`/dashboard`)
- County Admin Operations (`/admin`)
- Unified login (`/login`)

`/` redirects to `/opportunities`.

## Run

```bash
npm install
npm run dev:reset
```

Open: [http://127.0.0.1:3001](http://127.0.0.1:3001)

If port 3001 is already busy, `dev:reset` will stop the old process and restart cleanly.

## Environment

Copy `.env.example` to `.env.local` and set values.

Required:
- `NEXT_PUBLIC_API_BASE_URL` (default backend: `https://hackathon-six-lyart.vercel.app`)
- `NEXT_PUBLIC_ADMIN_EMAIL`
- `NEXT_PUBLIC_ADMIN_PASSWORD`

Caseworker login (strong):
- `NEXT_PUBLIC_CASEWORKER_DEFAULT_PASSWORD` (global fallback)
- `NEXT_PUBLIC_CASEWORKER_PASSWORDS` (recommended unique JSON map by email)

Supabase (only used for Admin `shift_signups` read view):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## Architecture Decisions Implemented

- Primary data path: REST `/api/...` for all core frontend flows.
- One exception: direct Supabase read for `shift_signups` in Admin.
- Automatic fallback to provided Passaic demo dataset when API is unavailable.
- Login supports demo credentials for working-model demos.

## Core Features

### Opportunity Browser (`/opportunities`)
- Contract filters (`type`, `language`, `transport`, `day`, `time`, `available`, `search`, pagination)
- Detail panel from `GET /api/opportunities/:id`
- Location access + ZIP fallback sorting
- `View & Apply` + `Track My Hours` flow (no WhatsApp CTA)

### Caseworker Dashboard (`/dashboard`)
- Exception Inbox with urgency priority
- Bulk reminder send/schedule
- Supervisor verification queue with follow-up to recipient + manual override
- Recipient 360: detail, hours, history, notes, conversations
- Notifications panel + mark all read
- Caseworker-friendly “No-Touch” count for compliant recipients

### Admin (`/admin`)
- Org CRUD + analytics
- Caseworker create + assign/unassign
- Recipient search + single register + availability view
- Monthly reports + contextual export actions
- Messaging center (bulk + scheduled)
- Audit query + full export trigger
- Shift signup read-only view via Supabase direct query

## Build Check

```bash
npm run build
```

Current build status: passing.
