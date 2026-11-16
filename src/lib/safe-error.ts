/**
 * Maps Postgres / Supabase error objects to safe, user-facing messages.
 * Avoids leaking constraint names, schema details, or internal info.
 */
type MaybeError = { code?: string; message?: string } | null | undefined;

export function safeMsg(value: unknown, fallback = "Something went wrong. Please try again."): string {
  const err: MaybeError = value && typeof value === 'object' ? value as MaybeError : null;
  if (!err) return fallback;
  // Log raw details to console for developer debugging only.
  if (typeof console !== "undefined") console.error("[db-error]", err);

  switch (err.code) {
    case "23505":
      return "This record already exists.";
    case "23514":
      return "One or more values are out of range.";
    case "23503":
      return "Cannot complete — a related record is missing or in use.";
    case "23502":
      return "A required field is missing.";
    case "22001":
      return "One of the values is too long.";
    case "42501":
    case "PGRST301":
      return "You do not have permission to do that.";
    case "PGRST116":
      return "Record not found.";
    default:
      return fallback;
  }
}
