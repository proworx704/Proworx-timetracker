import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const DEFAULT_TAX_SETTINGS = {
  federalRate: 10, // 10% federal withholding (simplified for part-time)
  stateRate: 4.5, // NC flat state income tax
  socialSecurityRate: 6.2, // FICA Social Security
  medicareRate: 1.45, // FICA Medicare
};

export const get = query({
  args: {},
  returns: v.union(
    v.object({
      _id: v.id("taxSettings"),
      _creationTime: v.number(),
      federalRate: v.number(),
      stateRate: v.number(),
      socialSecurityRate: v.number(),
      medicareRate: v.number(),
      userId: v.id("users"),
    }),
    v.null()
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const settings = await ctx.db
      .query("taxSettings")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    return settings;
  },
});

export const getDefaults = query({
  args: {},
  returns: v.object({
    federalRate: v.number(),
    stateRate: v.number(),
    socialSecurityRate: v.number(),
    medicareRate: v.number(),
  }),
  handler: async () => {
    return DEFAULT_TAX_SETTINGS;
  },
});

export const upsert = mutation({
  args: {
    federalRate: v.number(),
    stateRate: v.number(),
    socialSecurityRate: v.number(),
    medicareRate: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const existing = await ctx.db
      .query("taxSettings")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, args);
    } else {
      await ctx.db.insert("taxSettings", { ...args, userId });
    }
    return null;
  },
});
