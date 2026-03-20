import { getAuthUserId } from "@convex-dev/auth/server";
import { mutation } from "./_generated/server";

export const deleteAccount = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }

    // Clean up org membership
    const memberships = await ctx.db
      .query("orgMembers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();

    for (const membership of memberships) {
      // If admin and sole owner, clean up org
      if (membership.role === "admin") {
        const org = await ctx.db.get(membership.orgId);
        if (org && org.ownerId === userId) {
          // Check if there are other admins
          const otherMembers = await ctx.db
            .query("orgMembers")
            .withIndex("by_orgId", (q) => q.eq("orgId", membership.orgId))
            .collect();

          const otherAdmins = otherMembers.filter(
            (m) => m.userId !== userId && m.role === "admin"
          );

          if (otherAdmins.length === 0) {
            // No other admins — delete the org and all related data
            // Delete workers
            const workers = await ctx.db
              .query("workers")
              .withIndex("by_orgId", (q) => q.eq("orgId", membership.orgId))
              .collect();
            for (const w of workers) await ctx.db.delete(w._id);

            // Delete time entries
            const entries = await ctx.db
              .query("timeEntries")
              .withIndex("by_orgId", (q) => q.eq("orgId", membership.orgId))
              .collect();
            for (const e of entries) await ctx.db.delete(e._id);

            // Delete payouts
            const payouts = await ctx.db
              .query("weeklyPayouts")
              .withIndex("by_orgId", (q) => q.eq("orgId", membership.orgId))
              .collect();
            for (const p of payouts) await ctx.db.delete(p._id);

            // Delete tax settings
            const tax = await ctx.db
              .query("taxSettings")
              .withIndex("by_orgId", (q) => q.eq("orgId", membership.orgId))
              .first();
            if (tax) await ctx.db.delete(tax._id);

            // Delete all org memberships
            for (const m of otherMembers) await ctx.db.delete(m._id);

            // Delete org
            await ctx.db.delete(membership.orgId);
          }
        }
      }
      await ctx.db.delete(membership._id);
    }

    // Delete auth records
    const authAccounts = await ctx.db
      .query("authAccounts")
      .filter((q) => q.eq(q.field("userId"), userId))
      .collect();
    for (const account of authAccounts) {
      await ctx.db.delete(account._id);
    }

    const authSessions = await ctx.db
      .query("authSessions")
      .filter((q) => q.eq(q.field("userId"), userId))
      .collect();
    for (const session of authSessions) {
      await ctx.db.delete(session._id);
    }

    await ctx.db.delete(userId);

    return { success: true };
  },
});
