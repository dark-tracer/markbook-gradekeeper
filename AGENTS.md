# Architecture rules
- Keep class-test numbering, CSV serialization, and conflict grouping in a shared pure module so all entry methods follow the same rules.
- Use RLS-scoped transactional database functions for class-test writes and batch labels; audit score-value changes, not label-only edits.
- Aggregate class analytics in a security-invoker database function so ownership rules apply and individual grades never leave the database for comparisons.
- Keep reviewed source schedules and planner drafts owner-scoped, with authenticated server functions for document extraction and AI calls so keys and quota checks stay server-side.
- Render lesson previews and Word exports from the same validated plan model so the download reflects the teacher’s edits.- Exercise details (date given, workbook/exercise book, workbook page) apply to Classwork and Homework only.
- Compute homepage activity counts (Given = highest student count per group) in security-invoker RPCs over score_entries so ownership rules apply and no scores reach the browser.
- Class cards and the class page derive "Given" with groupedActivity in src/lib/activityOverview.ts (highest student count per class/subject group) so they match the homepage overview RPCs.
- Dashboard homepage summaries (class activity, behind counts, tips) derive from the security-invoker overview RPCs via pure helpers in src/lib/dashboard.ts, so no scores reach the browser and rules stay testable.
