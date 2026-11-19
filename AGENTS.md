# Architecture rules
- Keep class-test numbering, CSV serialization, and conflict grouping in a shared pure module so all entry methods follow the same rules.
- Use RLS-scoped transactional database functions for class-test writes and batch labels; audit score-value changes, not label-only edits.
- Aggregate class analytics in a security-invoker database function so ownership rules apply and individual grades never leave the database for comparisons.