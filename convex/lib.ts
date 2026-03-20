/**
 * Shared helpers for org-aware auth checks.
 * Used across all query/mutation files.
 */
import { getAuthUserId } from "@convex-dev/auth/server";
import type { GenericQueryCtx, GenericMutationCtx } from "convex/server";
import type { DataModel } from "./_generated/dataModel";

type Ctx = GenericQueryCtx<DataModel> | GenericMutationCtx<DataModel>;

/**
 * Get the authenticated user's org membership.
 * Returns null if not authenticated or no org membership.
 */
export async function getUserOrgMembership(ctx: Ctx) {
  const userId = await getAuthUserId(ctx);
  if (!userId) return null;

  const membership = await ctx.db
    .query("orgMembers")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .first();

  if (!membership) return null;

  return {
    userId,
    orgId: membership.orgId,
    role: membership.role as "admin" | "worker",
    linkedWorkerId: membership.linkedWorkerId,
    membershipId: membership._id,
  };
}

/**
 * Require the user to be authenticated and a member of an org.
 * Throws if not authenticated or no membership.
 */
export async function requireMember(ctx: Ctx) {
  const result = await getUserOrgMembership(ctx);
  if (!result) throw new Error("Not authenticated or not a member of any organization");
  return result;
}

/**
 * Require the user to be an admin of their org.
 * Throws if not admin.
 */
export async function requireAdmin(ctx: Ctx) {
  const result = await requireMember(ctx);
  if (result.role !== "admin") throw new Error("Admin access required");
  return result;
}
