import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

export const list = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("workers"),
      _creationTime: v.number(),
      name: v.string(),
      hourlyRate: v.number(),
      phone: v.optional(v.string()),
      email: v.optional(v.string()),
      isActive: v.boolean(),
      userId: v.id("users"),
    })
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return await ctx.db
      .query("workers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();
  },
});

export const get = query({
  args: { id: v.id("workers") },
  returns: v.union(
    v.object({
      _id: v.id("workers"),
      _creationTime: v.number(),
      name: v.string(),
      hourlyRate: v.number(),
      phone: v.optional(v.string()),
      email: v.optional(v.string()),
      isActive: v.boolean(),
      userId: v.id("users"),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const worker = await ctx.db.get(args.id);
    if (!worker || worker.userId !== userId) return null;
    return worker;
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    hourlyRate: v.number(),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
  },
  returns: v.id("workers"),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    return await ctx.db.insert("workers", {
      ...args,
      isActive: true,
      userId,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("workers"),
    name: v.optional(v.string()),
    hourlyRate: v.optional(v.number()),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    isActive: v.optional(v.boolean()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const worker = await ctx.db.get(args.id);
    if (!worker || worker.userId !== userId) throw new Error("Not found");
    const { id, ...updates } = args;
    const filtered = Object.fromEntries(
      Object.entries(updates).filter(([, v]) => v !== undefined)
    );
    await ctx.db.patch(id, filtered);
    return null;
  },
});

export const remove = mutation({
  args: { id: v.id("workers") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const worker = await ctx.db.get(args.id);
    if (!worker || worker.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
    return null;
  },
});
