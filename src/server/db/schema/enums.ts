// NIAT Campuswise Calendar · Author: Rajveer Sharma · 7 Nov 2026 · ⓒ NIAT Campuswise Calendar by NxtWave
import { pgEnum } from "drizzle-orm/pg-core";

/** §11 roles. "Messages only" people (§12) have any role with can_sign_in = false. */
export const roleEnum = pgEnum("role", [
  "leadership",
  "campus_contact",
  "ops_manager",
  "admin",
  "super_admin",
]);

/** §15.5 categories. "External" is a separate flag on top of a category. */
export const categoryEnum = pgEnum("category", [
  "academic",
  "cocurricular",
  "extracurricular",
  "holiday",
]);

/** §15.1: one university, several, or all active universities. */
export const eventScopeEnum = pgEnum("event_scope", ["one", "several", "all"]);

/** §15.1: exact dates, a week only (Tentative), or no dates yet (Dates not fixed yet). */
export const datePrecisionEnum = pgEnum("date_precision", ["day", "week", "none"]);

export const eventModeEnum = pgEnum("event_mode", ["campus", "online"]);

export const audienceEnum = pgEnum("audience", ["all", "selected"]);

/**
 * Only statuses a person records. Upcoming / Ongoing / Awaiting confirmation are worked out at read
 * time (§14.1, plan decision #7).
 */
export const recordedStatusEnum = pgEnum("recorded_status", [
  "done",
  "didnt_happen",
  "rescheduled",
]);

/** §9.2 "Why?" options. */
export const remarkReasonEnum = pgEnum("remark_reason", [
  "rescheduled",
  "cancelled",
  "faculty_unavailable",
  "students_unavailable",
  "university_holiday",
  "venue_issue",
  "other",
]);

/** Where an event came from. `demo` rows are fake development data and can be wiped. */
export const eventSourceEnum = pgEnum("event_source", ["app", "import", "demo"]);

export const channelEnum = pgEnum("channel", ["email", "whatsapp", "in_app"]);

export const deliveryStatusEnum = pgEnum("delivery_status", [
  "queued",
  "sending",
  "sent",
  "delivered",
  "failed",
  "cancelled",
]);

export const keywordSourceEnum = pgEnum("keyword_source", ["seed", "correction"]);

export const importChangeOpEnum = pgEnum("import_change_op", ["insert", "update", "batch_on"]);
