import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getUserOrgMembership, requireAdmin } from "./lib";

const DEFAULT_TAX_SETTINGS = {
  federalRate: 10,
  stateRate: 4.5,
  socialSecurityRate: 6.2,
  medicareRate: 1.45,
};

/** Get tax settings for the org. Admin only. */
export const get = query({
  args: {},
  handler: async (ctx) => {
    const mem = await getUserOrgMembership(ctx);
    if (!mem || mem.role !== "admin") return null;

    const settings = await ctx.db
      .query("taxSettings")
      .withIndex("by_orgId", (q) => q.eq("orgId", mem.orgId))
      .first();

    return settings;
  },
});

export const getDefaults = query({
  args: {},
  handler: async () => {
    return DEFAULT_TAX_SETTINGS;
  },
});

/** Upsert tax settings. Admin only. */
export const upsert = mutation({
  args: {
    federalRate: v.number(),
    stateRate: v.number(),
    socialSecurityRate: v.number(),
    medicareRate: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { userId, orgId } = await requireAdmin(ctx);

    const existing = await ctx.db
      .query("taxSettings")
      .withIndex("by_orgId", (q) => q.eq("orgId", orgId))
      .first();

    if (existing) {
      await ctx.db.patch(existing._id, args);
    } else {
      await ctx.db.insert("taxSettings", { ...args, userId, orgId });
    }
    return null;
  },
});
