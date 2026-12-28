# Maintaining the Workshop

Read the latest shared and project JSON before editing. Preserve permanent IDs, previous decisions and costs. Record substantive updates in the project's journal with the actual date. Keep uncertain facts unknown. Never infer ownership, completed work, prices or compatibility. Ask before treating a candidate as confirmed. Check for duplicate components, kits and their contents across jobs.

Everything here may become public, including Git history. Use public display names or roles. Keep personal details, addresses, storage locations, chassis numbers, invoices and sensitive photos out of this repository. Check photos for identifying details and metadata.

Run `node --test tests/*.test.mjs` from the repository root after edits. Check affected pages and the comparison link after UI changes. Do not publish unrequested personal information.

## Record guide

Edit data/shared.json for people and shared resources (each has id and name, people can include role). Add catalogue components with id, name, category, optional number and notes, and a nonempty references array. Each reference or offer has title and an HTTPS url. Use original descriptions and links. Use a new component ID for a different fitment. All record IDs are globally unique letters, numbers, underscores and dashes.

Each project folder has three files. Keep money in GBP, dates as YYYY-MM-DD and notes as plain text. These examples are fictional and belong outside live data.

### tasks.json

```json
{
  "id": "CS-001",
  "title": "Inspect shell",
  "category": "Inspection",
  "status": "Not started",
  "owner": "lead",
  "assigned": ["inspector"],
  "resources": ["bay"],
  "dependsOn": [],
  "parts": [],
  "hours": 2,
  "planned": ["2027-03-02", "2027-03-03"],
  "criteria": "Findings documented"
}
```

Use a category from shared.json. Owner is accountable, assigned lists workers. Hours are remaining per worker. Omit unknown dates. Forecast and actual use their own date pairs, forecast and actual, alongside the original planned dates. Record dependencies by job ID across either car. Dates are inclusive. Overlaps are warnings, not automatic replanning. Readiness checks each job independently and does not reserve stock. Record installation requirements as e.g. `[{"id":"CS-P001","quantity":1}]`. Do not require a finished part for the job that restores it.

Statuses are Not started, In progress, Blocked, With specialist, Awaiting inspection, Complete or Not required. Ready and waiting states are derived for unstarted jobs.

### inventory.json

```json
{
  "id": "CS-P001",
  "catalogueId": "example-component",
  "required": 1,
  "owned": 0,
  "ordered": 0,
  "ready": 0,
  "installed": 0,
  "verification": "Candidate",
  "action": "Source",
  "condition": "Unknown",
  "supplier": null,
  "unitPrice": null,
  "offers": []
}
```

Owned includes installed and ready units. Ready excludes fitted units. Ordered counts outstanding deliveries only. Move units between counts on receipt and installation. Separate batches with different actions. Verification is Candidate, Researched, Confirmed, Rejected or Superseded. Only Confirmed lines marked Source or Buy new generate shopping quantities. Other actions are Inspect, Restore, Reuse and Make.

### project.json

Supply specification fields as text or null. Budget is a number or null. Expenses have id, title, amount and status (Estimate, Committed or Paid). Move entries between states. Split deposits and balances to avoid double counting. Only ledger entries contribute to spend. References use the shared link format.

Journal, decisions and milestones have id, title, notes and date (required for journal). Use Open for unresolved decisions and Agreed or Declined once decided. Preserve past decisions. Optional photo paths use images/filename.jpg relative to workshop. PNG and WebP also work.

### Photo history

Group photographs in project.json under photoHistory by camera capture date, with date, title, summary and photos. Each shot has a stable id, time in HH:MM:SS, original filename and caption. Preserve camera-local time and check uncertain timestamps before publishing. Keep historical observations separate from current job completion. Store only reviewed, metadata-free WebP copies in workshop/images/<project>/<id>.webp and matching thumb/<id>.webp. Keep original archives and GPS data outside Git.
