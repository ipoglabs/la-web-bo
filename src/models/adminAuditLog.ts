import mongoose, { Schema, models, model, type Model } from "mongoose";

/** Append-only record of every back-office action. Nothing in bo updates or
 *  deletes these documents; keep it that way. */
export const AUDIT_ACTIONS = [
  // auth
  "auth.login",
  "auth.login_failed",
  "auth.locked",
  "auth.logout",
  "auth.password_reset", // by a Super Admin from Staff, or scripts/reset-admin-password.mjs
  "auth.password_change", // staff changed their own password
  "auth.2fa_enabled",
  "auth.2fa_failed",
  "auth.recovery_code_used",
  "auth.recovery_codes_regenerated",
  // staff
  "staff.create",
  "staff.role_change",
  "staff.activate",
  "staff.deactivate",
  "staff.2fa_reset",
  "staff.unlock",
  "system.test_alert",
  "system.retention", // nightly scripts/retention.mjs summary (counts only)
  // end users
  "user.suspend",
  "user.unsuspend",
  "user.delete",
  // ads
  "post.approve",
  "post.reject",
  "post.pause",
  "post.expire",
  "post.suspend",
  "post.unsuspend",
  // reports & options
  "report.review",
  "option.add",
  "option.dismiss",
  "postcategories.update", // categories / subcategories la-web shows in a country
  "countries.update", // countries la-web is open in
  "drafts.limit", // post drafts one account may keep in a country
  // escalations (moderator / support → admins)
  "escalation.create",
  "escalation.resolve",
  // sensitive reads
  "devtools.view_user",
  "devtools.view_conversation",
  "devtools.view_deleted_user",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditTargetType = "admin" | "user" | "post" | "report" | "option_request" | "conversation" | "country" | "none";

export interface IAdminAuditLog {
  actorId?: mongoose.Types.ObjectId;
  actorEmail: string;
  actorRole?: string;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId?: string;
  targetLabel?: string;
  reason?: string;
  meta?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  createdAt: Date;
}

const AdminAuditLogSchema = new Schema<IAdminAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "AdminUser", index: true },
    actorEmail: { type: String, required: true, lowercase: true, trim: true },
    actorRole: String,
    action: { type: String, enum: AUDIT_ACTIONS, required: true, index: true },
    targetType: { type: String, required: true },
    targetId: { type: String, index: true },
    targetLabel: String,
    reason: { type: String, maxlength: 1000 },
    meta: Schema.Types.Mixed,
    ip: String,
    userAgent: { type: String, maxlength: 400 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

AdminAuditLogSchema.index({ createdAt: -1 });

export default (models.AdminAuditLog as Model<IAdminAuditLog>) ||
  model<IAdminAuditLog>("AdminAuditLog", AdminAuditLogSchema);
