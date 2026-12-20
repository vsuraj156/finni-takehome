# Patient Manager (Finni Health take-home)

A small web app for providers to add, view, search, edit and delete patients. All data is fictional.

Each patient tracks: first / middle / last name, date of birth, status (Inquiry, Onboarding, Active, Churned), and address.

## Run it

Requires Node 22.12+ (developed and tested on Node 24).

```bash
npm install
npm run db:setup   # generates the Prisma client, creates the SQLite DB, seeds 15 fictional patients
npm run dev        # http://localhost:3000
```

Re-running `db:setup` or `db:seed` deletes existing patients and restores the 15 seed records.

```bash
npm test           # schema, API, and format tests (Vitest; API tests use a throwaway SQLite file)
npm run lint
npm run build
```

`.env` holds `DATABASE_URL` (see `.env.example`). If you don't have one, `file:./dev.db` is the default.

## Architecture

```
React UI (client components)
   │  fetch() only — never touches the DB
   ▼
REST API  (Next.js route handlers: src/app/api/patients)
   │  Zod validation → Prisma
   ▼
SQLite  (./dev.db)
```

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/patients` | List. Query: `q`, `status`, `sort`, `order`, `page`, `pageSize`, `focus` |
| `POST` | `/api/patients` | Create |
| `GET` | `/api/patients/:id` | Read one |
| `PATCH` | `/api/patients/:id` | Partial update |
| `DELETE` | `/api/patients/:id` | Delete |

Errors share one shape: `{ "error": { "code", "message", "fields?" } }`. Validation failures return `400` with per-field messages, which the form shows next to the matching input. Missing records return `404`. Anything unexpected returns a generic `500` (`INTERNAL_ERROR`) in the same shape; details go to the server log, not the response. A small `handle()` wrapper in `src/lib/api.ts` guarantees this for every route.

Where things live:

- `src/lib/patient-schema.ts` — the single Zod schema for patient input. The API and the form both use it, so the rules can't drift apart.
- `src/lib/client.ts` — the typed `fetch` wrapper the UI uses to call the API.
- `src/app/api/**` — route handlers. `src/lib/api.ts` has response/error helpers.
- `src/components/**` — UI. `patients-view.tsx` is the list page; `patient-form.tsx` is the add/edit form.
- `prisma/` — schema, migration, seed.
- `tests/` — schema, API, and format tests.

## Decisions and assumptions

**Stack.** One Next.js (TypeScript) app instead of separate frontend and backend projects. It's easier to run and review, and the layering above still keeps UI, API and database separate: the browser only talks to HTTP endpoints. SQLite + Prisma means no database to install, with typed queries and a checked-in migration. Moving to Postgres would mean changing the datasource and adapter.

**Status is an enum**, stored in the DB and validated in the API, so invalid statuses can't be saved.

**Middle name is optional.** First and last name are required. The prompt asked to track middle name; many patients don't have one.

**Address is split into fields** (street, optional unit, city, state, ZIP) rather than one string. It validates better, and it makes searching by city or ZIP possible. US addresses only, with a state dropdown and a ZIP / ZIP+4 check.

**Date of birth is a calendar date, not a timestamp.** It's stored at UTC midnight and sent over the API as `YYYY-MM-DD`, then formatted in UTC in the UI. This avoids the off-by-one-day bug you get when a timezone shifts a birthday. The API rejects future dates, impossible dates like Feb 31, and anything before 1900.

**Age is shown in pediatric form.** Years from age 2, months before that, and `<1mo` / "newborn" under one month. The seed data is children, which matches a pediatric clinic.

**Validation happens on both sides.** The form gives instant feedback, but the API is the source of truth and re-validates everything. If the server rejects something, those messages are mapped back onto the form fields.

**Search and list.** Search is debounced and runs server-side (name, city, ZIP; every word must match). Status filter, sortable columns and pagination are also server-side, so the list scales past the seed data. Sorting has an `id` tiebreaker so pages stay stable.

**Add/edit feedback.** The list is alphabetical and paginated, so a new patient can land on a later page. After a save the UI passes `focus=<id>` and the API returns the page that contains that patient under the current search/filter/sort. The UI jumps there, scrolls the row into view and flashes it green, and shows a toast with a "View" button. (Filters are cleared on add so the new row can't be hidden.) Animations respect `prefers-reduced-motion`.

**Blank optional fields become `null`**, and on `PATCH` an omitted field is left alone while an empty string clears it.

**Delete is a hard delete** with a confirmation step. The confirmation suggests marking the patient Churned instead. A real system would likely soft-delete or archive and keep an audit trail.

**iPad first-class.** Clinics often use an iPad during appointments, so the layout is checked in portrait and landscape: below 1024px the address moves under the name (no sideways scrolling), tapping anywhere on a row opens the patient, and on touch devices controls grow to 44px with 16px form text so Safari doesn't zoom on focus.

**UI.** Plain Tailwind and a native `<dialog>` for modals (focus trap, Escape and backdrop-click for free) rather than pulling in a component library for one list page and one form. There are loading skeletons, empty states, an error banner with retry, toasts, labelled inputs, and `aria-sort` / `aria-pressed` on the table and filter controls.

**Out of scope on purpose** (a real product would need these): authentication and per-provider access control, audit logging, encryption at rest, HIPAA-grade handling of PHI, duplicate-patient detection, international addresses, and phone / email / insurance fields. Everything here is fictional seed data.

## Notes

- `npm audit` reports a ReDoS advisory in `effect`, a transitive dependency of the Prisma CLI's config loader. It's dev-time tooling only, not part of the running app.
- If I had more time: component tests for the form, optimistic updates, soft delete + audit history, and Postgres for deployment.
