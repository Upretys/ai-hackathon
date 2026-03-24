# API Specification for Frontend

This is the contract between Adarsha (backend) and Shrutigya (frontend). Both sides build against this spec.

**Base URL:** `/api` (same Next.js app, no CORS needed)

**Auth:** Authenticated endpoints will require Supabase auth token in header for production. Currently open in dev.

**Status values used throughout:**
- Recipients: `on_track` (60+ hrs), `falling_behind` (30-59 hrs), `at_risk` (<30 hrs), `compliant` (80+ hrs)
- Hour logs: `pending`, `verified`, `rejected`
- Verifications: `Y`, `N`, `TIMEOUT`, `null` (pending)
- Waitlist: `waiting`, `notified`, `cancelled`
- Shift signups: `active`, `cancelled`
- Notifications: `rejection`, `at_risk`, `timeout`, `general`

---

## Public Endpoints

### GET /api/health
Health check + Supabase connectivity.

**Response:**
```json
{
  "status": "healthy",
  "checks": { "server": "ok", "supabase": "ok" },
  "timestamp": "2026-03-22T..."
}
```

### GET /api/opportunities
Returns list of approved opportunities with optional filters.

**Query params:**
- `type` — paid | volunteer | training
- `language` — en | es
- `transport` — true | false (bus route accessible)
- `search` — text search on org name
- `day` — 0-6 (0=Sun, 6=Sat) — filter orgs that have a shift on this day
- `time` — HH:MM (e.g. "09:00") — filter shifts that overlap this time
- `available` — true | false (only show shifts with open slots, default true)
- `limit` — number (default 20)
- `offset` — number (default 0)

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "CUMAC Food Pantry",
      "address": "223 Ellison St, Paterson, NJ",
      "type": "volunteer",
      "languages": ["en", "es"],
      "bus_route": "Route 171",
      "supervisor_name": "John Smith",
      "requirements": "None",
      "active": true,
      "shifts": [
        {
          "id": "uuid",
          "day_of_week": 1,
          "start_time": "09:00",
          "end_time": "13:00",
          "slots": 5,
          "slots_filled": 2
        }
      ]
    }
  ],
  "count": 18
}
```

### GET /api/opportunities/:id
Single opportunity detail. Same shape as above, plus computed fields:
```json
{
  "data": {
    "...same fields as above...",
    "total_slots": 13,
    "total_filled": 7,
    "availability": "6 slots available"
  }
}
```

### GET /api/shifts
Query shifts directly (useful for shift browsing/signup UI).

**Query params:**
- `org_id` — filter by org
- `day` — 0-6
- `available` — true | false (default true, only shifts with open slots)

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "org_id": "uuid",
      "day_of_week": 1,
      "start_time": "09:00",
      "end_time": "13:00",
      "slots": 5,
      "slots_filled": 2,
      "orgs": {
        "name": "CUMAC Food Pantry",
        "address": "223 Ellison St, Paterson, NJ",
        "type": "volunteer"
      }
    }
  ]
}
```

---

## Chat / Bot Testing

### POST /api/chat
Web-based chat interface for testing the bot without WhatsApp/Twilio. **This is what the frontend chat widget should hit.**

**Request:**
```json
{
  "phone": "+19735551234",
  "message": "worked 4 hours at CUMAC today"
}
```

**Response:**
```json
{
  "response": "Got it! I logged 4 hours at CUMAC Food Pantry for today (March 22). A verification email has been sent to the supervisor."
}
```

The bot understands these intents (English and Spanish):
1. **Log hours** — "worked 4 hours at CUMAC today" / "trabajé 4 horas en CUMAC hoy"
2. **Check progress** — "how many hours do I have?" / "cuántas horas tengo?"
3. **Find opportunities** — "find volunteer work on Mondays" / "buscar trabajo voluntario"
4. **Edit hours** — "delete my last entry" / "borrar mi última entrada"
5. **Set availability** — "I'm free Mondays and Wednesdays mornings"
6. **Sign up for shift** — "sign me up for CUMAC Monday"
7. **Registration** — new users are walked through name → case number steps

---

## Webhook Endpoints (Twilio) — Backend Only

These are hit by Twilio, not the frontend. Listed for completeness.

### POST /api/webhook/whatsapp
Incoming WhatsApp messages. Returns TwiML XML.

### POST /api/webhook/sms
Supervisor verification replies. Returns TwiML XML.

### GET /api/verify/:token
Email-based supervisor verification page. When a supervisor clicks the magic link in their email, this page lets them confirm or deny hours. Query param `action=confirm|deny` processes the response.

---

## Recipients

### GET /api/recipients
List all recipients with hour progress for current month.

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Maria Rodriguez",
      "phone": "+19735551234",
      "language": "es",
      "last_4_case": "1234",
      "registered": true,
      "created_at": "2026-03-01T...",
      "total_hours_this_month": 52,
      "verified_hours_this_month": 44,
      "status": "on_track",
      "caseworker_id": "uuid"
    }
  ]
}
```

### GET /api/recipients/:id
Single recipient with full stats and pace info.

**Response:**
```json
{
  "data": {
    "id": "uuid",
    "name": "Maria Rodriguez",
    "phone": "+19735551234",
    "language": "es",
    "last_4_case": "1234",
    "registered": true,
    "created_at": "2026-03-01T...",
    "month_progress": {
      "total_hours": 52,
      "verified_hours": 44,
      "pending_hours": 8,
      "rejected_hours": 0,
      "remaining": 28,
      "days_left": 9,
      "hours_per_day_needed": 3.1,
      "status": "on_track",
      "orgs_worked": ["CUMAC Food Pantry", "Eva's Village"]
    },
    "caseworker": {
      "id": "uuid",
      "name": "Jane Doe",
      "email": "jane@county.gov"
    }
  }
}
```

### GET /api/recipients/:id/hours
Hour log for a specific recipient.

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "org_name": "CUMAC Food Pantry",
      "hours": 4,
      "date": "2026-03-15",
      "status": "verified",
      "supervisor_name": "John Smith"
    }
  ],
  "total_hours": 52,
  "verified_hours": 44
}
```

### GET /api/recipients/:id/history
Multi-month progress history with trend analysis.

**Query params:**
- `months` — number of months to look back (default 3, max 12)

**Response:**
```json
{
  "user_id": "uuid",
  "months": [
    {
      "month": 3,
      "year": 2026,
      "month_name": "March",
      "total_hours": 52,
      "verified_hours": 44,
      "pending_hours": 8,
      "rejected_hours": 0,
      "status": "on_track",
      "orgs": ["CUMAC Food Pantry"]
    }
  ],
  "trend": "improving"
}
```
Trend values: `stable`, `improving`, `declining`

### GET /api/recipients/:id/notes
Caseworker notes on a recipient.

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "caseworker_id": "uuid",
      "note": "Spoke with Maria about transportation issues",
      "created_at": "2026-03-15T...",
      "caseworkers": {
        "name": "Jane Doe"
      }
    }
  ]
}
```

### POST /api/recipients/:id/notes
Add a caseworker note.

**Request:**
```json
{
  "caseworker_id": "uuid",
  "note": "Spoke with Maria about transportation issues"
}
```

**Response:** `201` with `{ data: Note }`

### GET /api/recipients/search
Search and filter recipients.

**Query params:**
- `q` — search by name or phone
- `status` — on_track | falling_behind | at_risk
- `language` — en | es
- `caseworker_id` — filter by assigned caseworker

**Response:**
```json
{
  "data": [{ "...same shape as GET /api/recipients..." }],
  "count": 5
}
```

### POST /api/recipients/register
Caseworker pre-registers a recipient.

**Request:**
```json
{
  "name": "Maria Rodriguez",
  "phone": "+19735551234",
  "last_4_case": "1234",
  "language": "es",
  "caseworker_id": "uuid"
}
```
Validates: no duplicate phone, no duplicate case+name combo.

**Response:** `201` with `{ data: User }`

### PUT /api/recipients/register
Bulk register multiple recipients.

**Request:**
```json
{
  "recipients": [
    { "name": "Maria Rodriguez", "phone": "+19735551234", "last_4_case": "1234", "language": "es" },
    { "name": "Juan Garcia", "phone": "+19735555678", "last_4_case": "5678" }
  ],
  "caseworker_id": "uuid"
}
```

**Response:**
```json
{
  "summary": { "total": 2, "created": 2, "errors": 0 },
  "results": [
    { "name": "Maria Rodriguez", "phone": "+19735551234", "status": "created" },
    { "name": "Juan Garcia", "phone": "+19735555678", "status": "created" }
  ]
}
```

---

## Hour Logging & Verification

### POST /api/hours
Manual hour logging (caseworker on behalf of recipient).

**Request:**
```json
{
  "user_id": "uuid",
  "org_id": "uuid",
  "hours": 4,
  "date": "2026-03-15"
}
```

**Response:** `{ data: HourLog }`

### PATCH /api/hours/:id/verify
Manual verification override by caseworker.

**Request:**
```json
{
  "status": "verified"
}
```

**Response:** `{ data: HourLog }`

### POST /api/hours/batch-verify
Verify or reject multiple hour logs at once.

**Request:**
```json
{
  "ids": ["uuid1", "uuid2", "uuid3"],
  "status": "verified"
}
```

**Response:**
```json
{
  "success": true,
  "updated": 3,
  "status": "verified"
}
```

### GET /api/verifications
List verifications (for verification management UI).

**Query params:**
- `status` — pending | responded
- `limit` — number (default 50)

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "supervisor_phone": "+19735551234",
      "sent_at": "2026-03-15T...",
      "responded_at": null,
      "response": null,
      "hour_logs": {
        "id": "uuid",
        "hours": 4,
        "date": "2026-03-15",
        "status": "pending",
        "users": { "name": "Maria Rodriguez" },
        "orgs": { "name": "CUMAC Food Pantry" }
      }
    }
  ]
}
```

---

## Organizations

### GET /api/orgs
List all organizations (for admin org management).

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "CUMAC Food Pantry",
      "address": "223 Ellison St, Paterson, NJ",
      "type": "volunteer",
      "supervisor_name": "John Smith",
      "supervisor_phone": "+19735551234",
      "supervisor_email": "john@cumac.org",
      "languages": ["en", "es"],
      "bus_route": "Route 171",
      "requirements": "None",
      "active": true,
      "created_at": "2026-03-01T...",
      "shifts": [
        {
          "id": "uuid",
          "day_of_week": 1,
          "start_time": "09:00",
          "end_time": "13:00",
          "slots": 5,
          "slots_filled": 2
        }
      ]
    }
  ]
}
```

### POST /api/orgs
Add new approved organization with shifts.

**Request:**
```json
{
  "name": "CUMAC Food Pantry",
  "address": "223 Ellison St, Paterson, NJ",
  "type": "volunteer",
  "supervisor_name": "John Smith",
  "supervisor_phone": "+19735551234",
  "supervisor_email": "john@cumac.org",
  "languages": ["en", "es"],
  "bus_route": "Route 171",
  "requirements": "None",
  "shifts": [
    { "day_of_week": 1, "start_time": "09:00", "end_time": "13:00", "slots": 5 },
    { "day_of_week": 3, "start_time": "09:00", "end_time": "13:00", "slots": 5 },
    { "day_of_week": 5, "start_time": "10:00", "end_time": "14:00", "slots": 3 }
  ]
}
```

**Response:** `201` with `{ data: Org }`

### PUT /api/orgs/:id
Update org. Same body as POST. **Replaces all shifts** (deletes old, creates new).

### DELETE /api/orgs/:id
Remove org from approved list. **Cascades** — deletes all associated shifts.

### GET /api/orgs/:id/analytics
Per-org statistics and performance metrics.

**Query params:**
- `month` — 1-12 (default: current month)
- `year` — (default: current year)

**Response:**
```json
{
  "org": { "id": "uuid", "name": "CUMAC Food Pantry" },
  "month": 3,
  "year": 2026,
  "hours": {
    "total": 120,
    "verified": 100,
    "pending": 15,
    "rejected": 5
  },
  "recipients": {
    "unique_count": 12
  },
  "verification": {
    "rate": 0.87,
    "avg_response_minutes": 180
  },
  "capacity": {
    "total_slots": 13,
    "filled": 7,
    "utilization_percent": 53.8,
    "waitlist_count": 2
  },
  "hours_by_day": {
    "Monday": 40,
    "Wednesday": 40,
    "Friday": 40
  }
}
```

### POST /api/orgs/import
Bulk import orgs from JSON array.

**Request:**
```json
{
  "orgs": [
    {
      "name": "CUMAC Food Pantry",
      "address": "223 Ellison St, Paterson, NJ",
      "type": "volunteer",
      "supervisor_name": "John Smith",
      "supervisor_phone": "+19735551234",
      "shifts": [
        { "day_of_week": 1, "start_time": "09:00", "end_time": "13:00", "slots": 5 }
      ]
    }
  ]
}
```

**Response:**
```json
{
  "summary": { "total": 1, "created": 1, "errors": 0 },
  "results": [
    { "name": "CUMAC Food Pantry", "status": "created" }
  ]
}
```

---

## Availability & Shift Signups

### GET /api/availability
View recipient availability slots.

**Query params:**
- `user_id` — filter by user
- `day` — 0-6

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "day_of_week": 1,
      "time_preference": "morning",
      "created_at": "2026-03-15T...",
      "day_name": "Monday",
      "users": { "name": "Maria Rodriguez", "phone": "+19735551234" }
    }
  ]
}
```
Time preference values: `morning`, `afternoon`, `evening`, `any`

### PUT /api/availability
Set/replace availability for a user.

**Request:**
```json
{
  "user_id": "uuid",
  "slots": [
    { "day_of_week": 1, "time_preference": "morning" },
    { "day_of_week": 3, "time_preference": "afternoon" },
    { "day_of_week": 5 }
  ]
}
```

**Response:**
```json
{ "success": true, "slots_saved": 3 }
```

### DELETE /api/availability
Clear all availability for a user.

**Query params:**
- `user_id` — required

**Response:** `{ success: true }`

### GET /api/waitlist
View waitlist entries.

**Query params:**
- `shift_id` — filter by shift
- `user_id` — filter by user

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "shift_id": "uuid",
      "status": "waiting",
      "created_at": "2026-03-15T...",
      "users": { "name": "Maria Rodriguez", "phone": "+19735551234" },
      "shifts": {
        "day_of_week": 1,
        "start_time": "09:00",
        "end_time": "13:00",
        "slots": 5,
        "slots_filled": 5
      },
      "orgs": { "name": "CUMAC Food Pantry" }
    }
  ]
}
```

### POST /api/waitlist
Join waitlist for a full shift.

**Request:**
```json
{
  "user_id": "uuid",
  "shift_id": "uuid"
}
```

**Response:** `201`
```json
{
  "data": { "...waitlist entry..." },
  "position": 3,
  "org_name": "CUMAC Food Pantry"
}
```

### DELETE /api/waitlist
Leave waitlist.

**Request:**
```json
{
  "user_id": "uuid",
  "shift_id": "uuid"
}
```

**Response:** `{ success: true }`

---

## Caseworker Management

### GET /api/caseworkers
List all caseworkers with recipient counts.

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "name": "Jane Doe",
      "email": "jane@county.gov",
      "phone": "+19735559999",
      "created_at": "2026-03-01T...",
      "recipient_count": 15
    }
  ]
}
```

### POST /api/caseworkers
Add a caseworker.

**Request:**
```json
{
  "name": "Jane Doe",
  "email": "jane@county.gov",
  "phone": "+19735559999"
}
```

**Response:** `201` with `{ data: Caseworker }`

### POST /api/caseworkers/:id/assign
Assign recipients to a caseworker.

**Request:**
```json
{
  "user_ids": ["uuid1", "uuid2"]
}
```

**Response:** `{ success: true, assigned: 2 }`

### DELETE /api/caseworkers/:id/assign
Unassign recipients from a caseworker.

**Request:**
```json
{
  "user_ids": ["uuid1", "uuid2"]
}
```

**Response:** `{ success: true }`

---

## Notifications

### GET /api/notifications
Get caseworker notifications (alerts about rejections, at-risk recipients, verification timeouts).

**Query params:**
- `caseworker_id` — **required**
- `unread` — true | false (filter to unread only)

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "caseworker_id": "uuid",
      "user_id": "uuid",
      "type": "rejection",
      "title": "Hour verification rejected",
      "body": "Supervisor denied 4 hours for Maria Rodriguez at CUMAC Food Pantry on March 15",
      "read": false,
      "created_at": "2026-03-15T...",
      "users": {
        "name": "Maria Rodriguez",
        "phone": "+19735551234"
      }
    }
  ]
}
```
Notification types: `rejection`, `at_risk`, `timeout`, `general`

### PATCH /api/notifications
Mark notifications as read.

**Request:**
```json
{
  "ids": ["uuid1", "uuid2"]
}
```

**Response:** `{ success: true }`

---

## Conversations

### GET /api/conversations
View chat history for a recipient (caseworker view of bot conversations).

**Query params:**
- `user_id` — **required**
- `limit` — number (default 50)

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "role": "user",
      "message": "worked 4 hours at CUMAC today",
      "intent": "log_hours",
      "created_at": "2026-03-15T10:00:00Z"
    },
    {
      "id": "uuid",
      "user_id": "uuid",
      "role": "bot",
      "message": "Got it! I logged 4 hours at CUMAC Food Pantry...",
      "intent": "log_hours",
      "created_at": "2026-03-15T10:00:01Z"
    }
  ]
}
```
Messages are returned in chronological order. `role` is `user` or `bot`. `intent` shows what the bot classified the message as.

---

## Messaging (Caseworker → Recipient)

### POST /api/messages/send
Send a direct message to a recipient via WhatsApp or SMS.

**Request:**
```json
{
  "user_id": "uuid",
  "message": "Reminder: you need 28 more hours this month",
  "channel": "whatsapp"
}
```
Channel defaults to `whatsapp`.

**Response:** `{ success: true, sent_to: "+19735551234" }`

### PUT /api/messages/send
Bulk message multiple recipients.

**Request:**
```json
{
  "user_ids": ["uuid1", "uuid2", "uuid3"],
  "message": "County office closed Monday for holiday",
  "channel": "whatsapp"
}
```

**Response:**
```json
{
  "summary": { "total": 3, "sent": 3, "failed": 0 },
  "results": [
    { "name": "Maria Rodriguez", "status": "sent" },
    { "name": "Juan Garcia", "status": "sent" },
    { "name": "Ana Lopez", "status": "sent" }
  ]
}
```

### GET /api/messages/schedule
List scheduled messages.

**Query params:**
- `sent` — true | false (filter by sent status)
- `user_id` — filter by recipient

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "user_id": "uuid",
      "channel": "whatsapp",
      "message": "Weekly reminder: log your hours!",
      "send_at": "2026-03-25T09:00:00Z",
      "sent": false,
      "sent_at": null,
      "created_at": "2026-03-20T...",
      "users": {
        "name": "Maria Rodriguez",
        "phone": "+19735551234",
        "language": "es"
      }
    }
  ]
}
```

### POST /api/messages/schedule
Schedule a future message.

**Request:**
```json
{
  "user_id": "uuid",
  "message": "Weekly reminder: log your hours!",
  "send_at": "2026-03-25T09:00:00Z",
  "channel": "whatsapp"
}
```

**Response:** `201` with `{ data: ScheduledMessage }`

### DELETE /api/messages/schedule
Cancel a scheduled message.

**Request:**
```json
{
  "id": "uuid"
}
```

**Response:** `{ success: true }`

---

## Reports & Analytics

### GET /api/stats
County-wide dashboard stats (main dashboard summary).

**Query params:**
- `month` — 1-12 (default: current)
- `year` — (default: current)

**Response:**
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

### GET /api/reports/monthly
Monthly compliance report.

**Query params:**
- `month` — 1-12
- `year` — 2026

**Response:**
```json
{
  "month": 3,
  "year": 2026,
  "total_recipients": 45,
  "fully_compliant": 38,
  "at_risk": 7,
  "recipients": [
    {
      "name": "Maria Rodriguez",
      "last_4_case": "1234",
      "total_hours": 80,
      "verified_hours": 80,
      "orgs_worked": ["CUMAC Food Pantry", "Eva's Village"],
      "status": "compliant"
    }
  ]
}
```

### GET /api/reports/export
Downloadable report for Board of Social Services.

**Query params:**
- `month` — 1-12 (default: current)
- `year` — (default: current)
- `format` — csv | json (default: csv)

**Response (CSV):** File download with headers:
`Name, Case Number (last 4), Total Hours, Verified Hours, Pending Hours, Organizations, Status`

**Response (JSON):**
```json
{
  "month": 3,
  "year": 2026,
  "generated_at": "2026-03-22T...",
  "total_recipients": 45,
  "summary": {
    "compliant": 38,
    "on_track": 4,
    "falling_behind": 2,
    "at_risk": 1
  },
  "recipients": ["...same shape as monthly report..."]
}
```

---

## Audit Log

### GET /api/audit
Query the audit log for compliance and tracking.

**Query params:**
- `action` — e.g. "hours_logged", "verification_sent", "status_changed"
- `entity_type` — e.g. "hour_log", "user", "org"
- `entity_id` — specific entity UUID
- `actor_type` — system | caseworker | recipient | supervisor
- `from` — ISO date string (start of range)
- `to` — ISO date string (end of range)
- `limit` — number (default 100)
- `offset` — number (default 0)

**Response:**
```json
{
  "data": [
    {
      "id": "uuid",
      "actor_type": "recipient",
      "actor_id": "uuid",
      "action": "hours_logged",
      "entity_type": "hour_log",
      "entity_id": "uuid",
      "details": { "hours": 4, "org": "CUMAC Food Pantry" },
      "created_at": "2026-03-15T..."
    }
  ],
  "count": 234
}
```

---

## Data Export

### GET /api/export
Full data export for county backup. **PII is masked** (phone numbers partially hidden).

**Query params:**
- `tables` — comma-separated list of tables to export (default: all)
  - Available: users, orgs, shifts, hour_logs, verifications, caseworkers, caseworker_assignments, conversations, notifications, waitlist, scheduled_messages, audit_log, user_availability, shift_signups, recipient_notes

**Response:**
```json
{
  "exported_at": "2026-03-22T...",
  "tables": ["users", "orgs", "hour_logs"],
  "data": {
    "users": [{ "...phone masked as +1973***1234..." }],
    "orgs": ["..."],
    "hour_logs": ["..."]
  }
}
```

---

## Cron Jobs (Backend Automated — Not Called by Frontend)

### GET /api/cron/daily
Consolidated daily cron (called by Vercel Cron). Runs:
1. **Send scheduled messages** — sends any messages where `send_at` has passed
2. **Check verification timeouts** — flags verifications with no response after 48 hours as `TIMEOUT`, notifies caseworker
3. **Mid-month reminder** (15th only) — sends progress reminder to recipients falling behind
4. **Shift reminders** — sends reminders for tomorrow's signed-up shifts

Auth: Bearer token via `CRON_SECRET` env var.

---

## Database Tables (Reference)

| Table | Purpose |
|-------|---------|
| **users** | SNAP recipients — phone (unique), name, last_4_case, language, registration_step |
| **orgs** | Approved organizations — name, address, type, supervisor info, supervisor_email |
| **shifts** | Recurring weekly shifts — org_id, day_of_week, start/end time, slots, slots_filled |
| **hour_logs** | Logged hours — user_id, org_id, hours, date, status |
| **verifications** | Supervisor verification records — hour_log_id, token (magic link), response |
| **caseworkers** | Caseworker accounts — name, email (unique), phone |
| **caseworker_assignments** | Which caseworker manages which recipient |
| **user_availability** | Recipient schedule preferences — user_id, day_of_week, time_preference |
| **shift_signups** | Active shift signups — user_id, shift_id, org_id, status |
| **conversations** | Chat history — user_id, role (user/bot), message, intent |
| **notifications** | Caseworker alerts — type, title, body, read status |
| **waitlist** | Waitlist for full shifts — user_id, shift_id, status, position |
| **audit_log** | All actions for compliance — actor, action, entity, details |
| **scheduled_messages** | Future messages — user_id, channel, message, send_at |
| **recipient_notes** | Caseworker notes on recipients — user_id, caseworker_id, note |

---

## Key Things for Frontend

1. **Verification is email-based**, not SMS. Supervisors get magic links via email. The `GET /api/verify/:token` page handles the confirmation UI.
2. **Orgs now have `supervisor_email`** in addition to supervisor_phone.
3. **Recipients auto-register** when they first text the WhatsApp bot — they don't need to be pre-registered. But caseworkers CAN pre-register them.
4. **New recipients get auto-assigned** to the caseworker with the lowest caseload.
5. **Shift signups** are tracked in `shift_signups` table — recipients can sign up for specific recurring shifts.
6. **Availability** lets recipients set which days/times they're free, which helps with opportunity matching.
7. **`/api/chat`** is the endpoint for the web chat widget. It simulates the WhatsApp bot in a browser.
8. **Status thresholds:** compliant = 80+ hrs, on_track = 60+, falling_behind = 30-59, at_risk = <30
9. **All dates are ISO 8601.** Times are in HH:MM format. Day of week is 0-6 (0=Sunday).
10. **The bot is fully bilingual** — English and Spanish. Language is stored per-user.
