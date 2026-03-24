# Frontend Integration Guide for Shrutigya

Everything you need to build the frontend. Backend is live at `https://hackathon-six-lyart.vercel.app`. All API routes are in `/app/api/`.

**Supabase Project:** `https://qcyquiuuflnozzflkwwr.supabase.co`
**Anon Key:** `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFjeXF1aXV1Zmxub3p6Zmxrd3dyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM1NzIzNjQsImV4cCI6MjA4OTE0ODM2NH0.FR3vyE9F9nBZWFrTbtreW8cRs1dHx25efT100Kl9BIo`

You can query Supabase directly from the frontend using `@supabase/supabase-js`, or use the REST API endpoints below.

---

## Database Schema (15 tables)

### Core Tables

#### `users` — SNAP recipients
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | auto-generated |
| phone | text (unique) | +1XXXXXXXXXX format |
| name | text | set during registration |
| last_4_case | text | last 4 digits of SNAP case number |
| language | text | 'en' or 'es', auto-detected by bot |
| registered | boolean | true after completing registration |
| registration_step | text | 'new', 'awaiting_name', 'awaiting_case', 'done' |
| created_at | timestamptz | |

#### `orgs` — county-approved organizations
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| name | text | e.g. "CUMAC Food Pantry" |
| address | text | full street address |
| type | text | 'paid', 'volunteer', or 'training' |
| supervisor_name | text | county-registered supervisor |
| supervisor_phone | text | for SMS fallback |
| supervisor_email | text | for email magic link verification (primary method) |
| languages | text[] | e.g. ['en', 'es'] |
| bus_route | text | NJ Transit routes nearby |
| requirements | text | e.g. "Must be 18+", "None" |
| active | boolean | soft delete |
| created_at | timestamptz | |

#### `shifts` — recurring weekly shifts per org
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| org_id | uuid (FK → orgs) | |
| day_of_week | int | 0=Sunday, 6=Saturday |
| start_time | time | e.g. '09:00' |
| end_time | time | e.g. '13:00' |
| slots | int | total capacity |
| slots_filled | int | current count, auto-increments on verification |

#### `hour_logs` — tracked hours
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| user_id | uuid (FK → users) | |
| org_id | uuid (FK → orgs) | |
| hours | numeric(4,1) | e.g. 4.0, 6.5 |
| date | date | YYYY-MM-DD |
| status | text | 'pending', 'verified', or 'rejected' |
| created_at | timestamptz | |

**Important:** Only `verified` hours count toward the 80-hour monthly goal. `pending` means waiting for supervisor verification.

#### `verifications` — supervisor verification tracking
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| hour_log_id | uuid (FK → hour_logs) | |
| supervisor_phone | text | |
| token | text (unique) | UUID magic link token — used in `/api/verify/[token]` |
| sent_at | timestamptz | when verification was sent |
| responded_at | timestamptz | when supervisor replied |
| response | text | 'Y', 'N', or 'TIMEOUT' (null = no response yet) |

#### `caseworkers`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| name | text | |
| email | text (unique) | |
| phone | text | |
| created_at | timestamptz | |

#### `caseworker_assignments` — which caseworker manages which recipients
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| caseworker_id | uuid (FK → caseworkers) | |
| user_id | uuid (FK → users) | |
| unique(caseworker_id, user_id) | | |

### Feature Tables

#### `conversations` — WhatsApp chat history
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| user_id | uuid (FK → users) | |
| role | text | 'user' or 'bot' |
| message | text | |
| intent | text | 'log_hours', 'check_progress', 'find_opportunities', 'edit_hours', 'set_availability', 'signup_shift', 'my_shifts', 'unknown' |
| created_at | timestamptz | |

#### `notifications` — caseworker alerts
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| caseworker_id | uuid (FK → caseworkers) | |
| user_id | uuid (FK → users) | nullable |
| type | text | 'rejection', 'at_risk', 'timeout', 'general' |
| title | text | |
| body | text | |
| read | boolean | default false |
| created_at | timestamptz | |

#### `waitlist`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| user_id | uuid (FK → users) | |
| shift_id | uuid (FK → shifts) | |
| status | text | 'waiting', 'notified', 'cancelled' |
| created_at | timestamptz | |
| notified_at | timestamptz | |

#### `audit_log`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| actor_type | text | 'system', 'caseworker', 'recipient', 'supervisor' |
| actor_id | text | |
| action | text | e.g. 'hours_logged', 'hours_verified' |
| entity_type | text | e.g. 'hour_log', 'org' |
| entity_id | text | |
| details | jsonb | extra context |
| created_at | timestamptz | |

#### `scheduled_messages`
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| user_id | uuid (FK → users) | |
| channel | text | 'whatsapp' or 'sms' |
| message | text | |
| send_at | timestamptz | |
| sent | boolean | |
| sent_at | timestamptz | |

#### `recipient_notes` — caseworker notes
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| user_id | uuid (FK → users) | |
| caseworker_id | uuid (FK → caseworkers) | |
| note | text | |
| created_at | timestamptz | |

#### `user_availability` — recipient availability schedule
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| user_id | uuid (FK → users) | |
| day_of_week | int | 0=Sunday, 6=Saturday |
| time_preference | text | 'morning', 'afternoon', 'evening', or 'any' |
| created_at | timestamptz | |
| unique(user_id, day_of_week) | | one entry per user per day |

Recipients set their availability via WhatsApp (e.g. "I'm available Monday and Wednesday mornings"). The system auto-matches them to open shifts.

#### `shift_signups` — active shift signups
| Column | Type | Notes |
|--------|------|-------|
| id | uuid (PK) | |
| user_id | uuid (FK → users) | |
| shift_id | uuid (FK → shifts) | |
| org_id | uuid (FK → orgs) | |
| status | text | 'active' or 'cancelled' |
| created_at | timestamptz | |

Recipients can sign up for specific recurring shifts via WhatsApp ("sign me up for CUMAC Monday") or through the API. They get daily reminders the evening before their shifts.

---

## API Endpoints (~50 routes)

Base URL: `https://hackathon-six-lyart.vercel.app`

**Auth:** In development, all routes are open (no auth needed). In production, protected routes need a Supabase JWT in `Authorization: Bearer <token>` header.

### Public (no auth needed)

#### `GET /api/opportunities`
List/filter approved organizations with open shifts.
**Query params:** `type` (paid/volunteer/training), `language`, `transport` (bus route), `day` (0-6), `time`, `available` (true = has open slots), `search` (text search)
**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "CUMAC Food Pantry",
      "address": "223 Ellison St, Paterson, NJ 07505",
      "type": "volunteer",
      "languages": ["en", "es"],
      "bus_route": "Route 171",
      "requirements": "None",
      "shifts": [
        { "id": "uuid", "day_of_week": 1, "start_time": "09:00", "end_time": "13:00", "slots": 5, "slots_filled": 3 }
      ]
    }
  ]
}
```

#### `GET /api/opportunities/:id`
Single opportunity with all shifts and availability.

#### `GET /api/shifts`
Query shifts directly. **Params:** `org_id`, `day` (0-6), `available` (true/false)

#### `GET /api/health`
Health check. Returns `{"status": "healthy", "checks": {"server": "ok", "supabase": "ok"}}`

### Supervisor Verification

#### `GET /api/verify/:token`
Email magic link verification page. When a recipient logs hours, the supervisor gets an email with Confirm/Deny buttons that link here.
- No query params → shows verification details page with Confirm/Deny buttons
- `?action=confirm` → confirms the hours, notifies recipient via WhatsApp
- `?action=deny` → denies the hours, notifies recipient + caseworker
- Returns HTML pages (not JSON) — this is a standalone page supervisors see in their browser

**Verification flow:** Recipient logs hours via WhatsApp → supervisor gets email → clicks Confirm/Deny → hours verified/rejected → recipient notified

### Bot (you probably won't need these)

- `POST /api/webhook/whatsapp` — Twilio hits this when WhatsApp messages come in
- `POST /api/webhook/sms` — Twilio hits this when supervisor replies to SMS (fallback)
- `POST /api/chat` — web-based chat endpoint for testing bot without Twilio. Send `{"message": "worked 4 hours at cumac", "phone": "+1234567890"}` and get a bot response back. **Useful for building a web chat UI!**

### Recipients

#### `GET /api/recipients`
List all recipients with their hour progress.
**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Maria Rodriguez",
      "phone": "+1...",
      "language": "es",
      "total_hours": 45,
      "verified_hours": 32,
      "pending_hours": 13,
      "status": "on_track"
    }
  ]
}
```

#### `GET /api/recipients/:id`
Single recipient with full stats, pace info, monthly breakdown.

#### `GET /api/recipients/:id/hours`
Hour log for a specific recipient. Returns array of hour_logs with org name, date, hours, status.

#### `GET /api/recipients/:id/history`
Multi-month progress with trend analysis. **Params:** `months` (default 3, max 12)
```json
{
  "user_id": "uuid",
  "months": [
    { "month": 3, "year": 2026, "month_name": "March 2026", "total_hours": 45, "verified_hours": 32, "status": "on_track", "orgs": ["CUMAC"] }
  ],
  "trend": "improving"
}
```

#### `GET /api/recipients/:id/notes`
Caseworker notes on a recipient.

#### `POST /api/recipients/:id/notes`
Add a note. **Body:** `{"caseworker_id": "uuid", "note": "Called recipient, no answer"}`

#### `GET /api/recipients/search`
Search/filter recipients. **Params:** `q` (name search), `status` (compliant/on_track/at_risk/falling_behind), `language` (en/es), `caseworker_id`

#### `POST /api/recipients/register`
Pre-register a recipient. **Body:** `{"name": "John Doe", "phone": "+1...", "last_4_case": "1234"}`

#### `PUT /api/recipients/register`
Bulk register. **Body:** `{"recipients": [{"name": "...", "phone": "...", "last_4_case": "..."}]}`

### Hours

#### `POST /api/hours`
Manually log hours (caseworker override). **Body:** `{"user_id": "uuid", "org_id": "uuid", "hours": 4, "date": "2026-03-15"}`

#### `PATCH /api/hours/:id/verify`
Update verification status. **Body:** `{"status": "verified"}` or `{"status": "rejected"}`

#### `POST /api/hours/batch-verify`
Batch verify/reject. **Body:** `{"ids": ["uuid1", "uuid2"], "status": "verified"}`
**Response:** `{"success": true, "updated": 2, "status": "verified"}`

#### `GET /api/verifications`
List verifications. **Params:** `status` (pending/responded)

### Organizations

#### `GET /api/orgs`
List all orgs (for admin management). Returns orgs with shifts, supervisor info including `supervisor_email`.
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "CUMAC Food Pantry",
      "address": "223 Ellison St, Paterson, NJ",
      "type": "volunteer",
      "supervisor_name": "John Smith",
      "supervisor_phone": "+1...",
      "supervisor_email": "john@cumac.org",
      "languages": ["en", "es"],
      "bus_route": "Route 171",
      "requirements": "None",
      "active": true,
      "shifts": [{ "id": "uuid", "day_of_week": 1, "start_time": "09:00", "end_time": "13:00", "slots": 5, "slots_filled": 2 }]
    }
  ]
}
```

#### `POST /api/orgs`
Create org with shifts. **Body:**
```json
{
  "name": "New Org",
  "address": "123 Main St",
  "type": "volunteer",
  "supervisor_name": "Jane Doe",
  "supervisor_phone": "+1...",
  "supervisor_email": "supervisor@org.com",
  "languages": ["en", "es"],
  "bus_route": "Route 171",
  "requirements": "None",
  "shifts": [
    { "day_of_week": 1, "start_time": "09:00", "end_time": "13:00", "slots": 5 }
  ]
}
```

#### `PUT /api/orgs/:id`
Edit org (replaces all shifts). Same body as POST.

#### `DELETE /api/orgs/:id`
Remove org (cascades shifts, hour_logs preserved).

#### `GET /api/orgs/:id/analytics`
Per-org stats. **Params:** `month` (1-12), `year`
```json
{
  "org": { "id": "uuid", "name": "CUMAC Food Pantry" },
  "month": 3, "year": 2026,
  "hours": { "total": 120, "verified": 100, "pending": 15, "rejected": 5 },
  "recipients": { "unique_count": 12 },
  "verification": { "rate": 0.87, "avg_response_minutes": 180 },
  "capacity": { "total_slots": 13, "filled": 7, "utilization_percent": 53.8, "waitlist_count": 2 },
  "hours_by_day": { "Monday": 40, "Wednesday": 40, "Friday": 40 }
}
```

#### `POST /api/orgs/import`
Bulk import. **Body:** array of org objects (same format as POST).

### Reports & Stats

#### `GET /api/reports/monthly`
Monthly compliance report. **Params:** `month` (1-12), `year`
Returns all recipients with their hours, status, orgs used.

#### `GET /api/reports/export`
CSV download for Board of Social Services. Returns `text/csv` with headers.

#### `GET /api/stats`
County-wide dashboard numbers. **Params:** `month` (1-12, default current), `year` (default current)
```json
{
  "month": 3,
  "year": 2026,
  "recipients": {
    "total": 45,
    "compliant": 10,
    "on_track": 25,
    "falling_behind": 7,
    "at_risk": 3
  },
  "hours": {
    "total_logged": 2400,
    "verified": 2000,
    "pending": 300,
    "rejected": 100
  },
  "orgs": {
    "total_active": 12,
    "top_by_hours": [
      { "name": "CUMAC Food Pantry", "hours": 400 },
      { "name": "Eva's Village", "hours": 350 }
    ]
  },
  "alerts": {
    "pending_verifications": 15,
    "unread_notifications": 8
  }
}
```

### Notifications

#### `GET /api/notifications`
**Params:** `caseworker_id` (required), `unread` (true/false)

#### `PATCH /api/notifications`
Mark as read. **Body:** `{"ids": ["uuid1", "uuid2"]}`

### Caseworkers

#### `GET /api/caseworkers`
List all caseworkers with recipient counts.

#### `POST /api/caseworkers`
Add caseworker. **Body:** `{"name": "...", "email": "...", "phone": "..."}`

#### `POST /api/caseworkers/:id/assign`
Assign recipients. **Body:** `{"user_ids": ["uuid1", "uuid2"]}`

#### `DELETE /api/caseworkers/:id/assign`
Unassign. **Body:** `{"user_ids": ["uuid1"]}`

### Other

#### `GET /api/conversations`
Chat history for a recipient (caseworker can view what they texted the bot). **Params:** `user_id` (required), `limit` (default 50)
```json
{
  "data": [
    { "id": "uuid", "user_id": "uuid", "role": "user", "message": "worked 4 hours at CUMAC today", "intent": "log_hours", "created_at": "..." },
    { "id": "uuid", "user_id": "uuid", "role": "bot", "message": "Got it! I logged 4 hours...", "intent": "log_hours", "created_at": "..." }
  ]
}
```
Messages returned in chronological order. `role` is `user` or `bot`.

#### `GET /api/waitlist`
**Params:** `shift_id` or `user_id`

#### `POST /api/waitlist`
**Body:** `{"user_id": "uuid", "shift_id": "uuid"}`

#### `DELETE /api/waitlist`
**Body:** `{"user_id": "uuid", "shift_id": "uuid"}`

#### `GET /api/messages/schedule`
**Params:** `sent` (true/false), `user_id`

#### `POST /api/messages/schedule`
**Body:** `{"user_id": "uuid", "message": "...", "send_at": "2026-03-20T08:00:00Z"}`

#### `DELETE /api/messages/schedule`
**Body:** `{"id": "uuid"}`

#### `POST /api/messages/send`
Send direct message. **Body:** `{"user_id": "uuid", "message": "...", "channel": "whatsapp"}`

#### `PUT /api/messages/send`
Bulk message. **Body:** `{"user_ids": ["uuid1"], "message": "...", "channel": "whatsapp"}`

#### `GET /api/audit`
Query audit log. **Params:** `action`, `entity_type`, `entity_id`, `start_date`, `end_date`

#### `GET /api/export`
Full data export with PII masking. Returns JSON with all tables.

### Shift Signups

Shift signups are tracked when recipients sign up for recurring shifts (via WhatsApp or API). This can be useful for a "My Shifts" view or admin shift management.

You can query signups via Supabase directly:
```js
const { data } = await supabase
  .from('shift_signups')
  .select('*, shifts(day_of_week, start_time, end_time, org_id), orgs(name, address)')
  .eq('user_id', userId)
  .eq('status', 'active')
```

### Availability

#### `GET /api/availability`
Get recipient availability schedules. **Params:** `user_id` (optional), `day` (0-6, optional)
```json
[
  {
    "id": "uuid",
    "user_id": "uuid",
    "day_of_week": 1,
    "time_preference": "morning",
    "day_name": "Monday",
    "users": { "name": "Maria Rodriguez", "phone": "+1..." }
  }
]
```

#### `PUT /api/availability`
Set availability for a user (replaces all existing). **Body:**
```json
{
  "user_id": "uuid",
  "slots": [
    { "day_of_week": 1, "time_preference": "morning" },
    { "day_of_week": 3, "time_preference": "morning" },
    { "day_of_week": 5, "time_preference": "any" }
  ]
}
```

#### `DELETE /api/availability`
Clear all availability for a user. **Params:** `user_id` (required)

---

## Seeded Demo Data

The database has pre-seeded data for the demo:

**10 Organizations** (real Passaic County locations):
CUMAC Food Pantry, Eva's Village, Habitat for Humanity, Oasis Haven Shelter, Passaic County Community College, Goodwill Industries, Catholic Charities, NJ Community Development Corp, Paterson Public Library, Salvation Army Paterson

**12 Recipients** at varying progress levels:
- 3 compliant (80+ verified hours)
- 4 on track (40-80 hours)
- 3 falling behind (20-40 hours)
- 2 at risk (<20 hours)

**40+ Shifts** across all orgs with different days/times/capacity

**60+ Hour logs** in various statuses (pending, verified, rejected)

**1 Caseworker:** Jane Doe (jane.doe@passaic.gov)

---

## Pages You Need to Build

### 1. Public Opportunity Browser (`/`)
- List all opportunities from `GET /api/opportunities`
- Filters: type, day, language, bus route, available spots
- Each card shows: org name, address, type, shifts with open spots
- Mobile-friendly

### 2. Caseworker Dashboard (`/dashboard`)
- Overview stats from `GET /api/stats` — use `recipients` object for status breakdown, `hours` for totals, `alerts` for badge counts
- Recipient list from `GET /api/recipients` — color code by status:
  - Green = compliant (80+ verified hours)
  - Blue/Yellow = on_track (60-79 hours)
  - Orange = falling_behind (30-59 hours)
  - Red = at_risk (<30 hours)
- Click recipient → detail view with:
  - `GET /api/recipients/:id` — pace info (hours_per_day_needed, days_left, orgs_worked)
  - `GET /api/recipients/:id/hours` — hour log table
  - `GET /api/recipients/:id/history` — multi-month trend chart (use `trend` field: improving/stable/declining)
  - `GET /api/recipients/:id/notes` — caseworker notes timeline
- Notifications bell from `GET /api/notifications` — types: rejection, at_risk, timeout, general
- Pending verifications from `GET /api/verifications?status=pending`
- Conversations viewer from `GET /api/conversations?user_id=...` — see what recipient texted the bot
- Send direct messages to recipients via `POST /api/messages/send`

### 3. Admin Panel (`/admin`)
- Org management: list all with `GET /api/orgs`, add/edit/remove with `POST/PUT/DELETE /api/orgs`
  - Org detail/analytics page with `GET /api/orgs/:id/analytics` (capacity, verification rate, hours by day)
  - Bulk import with `POST /api/orgs/import`
- Caseworker management: `GET/POST /api/caseworkers`, assign/unassign recipients
- Recipient management:
  - Search/filter with `GET /api/recipients/search`
  - Single registration with `POST /api/recipients/register`
  - Bulk registration with `PUT /api/recipients/register`
  - View availability with `GET /api/availability?user_id=...`
  - View shift signups via Supabase query
- Monthly reports: `GET /api/reports/monthly` and `GET /api/reports/export` (CSV download)
- Audit log: `GET /api/audit` — full action history for compliance
- Data export: `GET /api/export` — full backup with PII masking
- Scheduled messages: `GET/POST/DELETE /api/messages/schedule`
- Bulk messaging: `PUT /api/messages/send`

---

## Quick Tips

- **Supabase client:** You can also query the database directly using `@supabase/supabase-js` with the anon key if the API endpoints don't give you exactly what you need. Use `supabasePublic` (anon key) on the frontend — it respects RLS.
- **No auth in dev:** All protected routes work without auth tokens in development mode
- **Chat testing:** Use `POST /api/chat` to build a web chat UI that simulates the WhatsApp bot. Send `{"phone": "+1...", "message": "..."}` and get `{"response": "..."}` back. The bot handles English and Spanish.
- **Realtime:** Supabase supports realtime subscriptions — you can listen for changes to `hour_logs`, `notifications`, etc. for live dashboard updates
- **Status thresholds:** compliant = 80+ hrs, on_track = 60+, falling_behind = 30-59, at_risk = <30. Calculated server-side based on verified hours only.
- **Day of week:** Always 0-6 where 0=Sunday, 6=Saturday. Use this mapping for display.
- **Verification flow:** Email magic links (not SMS). When hours are logged, supervisor gets an email → clicks Confirm/Deny → hours update. The `GET /api/verify/:token` page handles this (standalone HTML, not part of your React app).
- **Shift signups & availability:** These are newer features. Recipients set availability and sign up for shifts via WhatsApp. The data is queryable for admin views.
- **Bot intents for conversation viewer:** `log_hours`, `check_progress`, `find_opportunities`, `edit_hours`, `set_availability`, `signup_shift`, `my_shifts`, `unknown`
- **Cron:** One daily cron handles: scheduled messages, verification timeouts (48h), mid-month reminders (15th), shift reminders (day before). This is backend-only, no frontend action needed.
