import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getUserOrgMembership, requireAdmin } from "./lib";

export const list = query({
  args: {},
  handler: async (ctx) => {
    const mem = await getUserOrgMembership(ctx);
    if (!mem) return [];

    // Only admins can see the workers list
    if (mem.role !== "admin") return [];

    return await ctx.db
      .query("workers")
      .withIndex("by_orgId", (q) => q.eq("orgId", mem.orgId))
      .collect();
  },
});

export const get = query({
  args: { id: v.id("workers") },
  handler: async (ctx, args) => {
    const mem = await getUserOrgMembership(ctx);
    if (!mem) return null;

    const worker = await ctx.db.get(args.id);
    if (!worker || worker.orgId !== mem.orgId) return null;

    // Workers can only see their own linked record
    if (mem.role === "worker" && mem.linkedWorkerId !== args.id) return null;

    return worker;
  },
});

/** Get the linked worker record for the current worker-role user */
export const getMyWorkerRecord = query({
  args: {},
  handler: async (ctx) => {
    const mem = await getUserOrgMembership(ctx);
    if (!mem || !mem.linkedWorkerId) return null;

    const worker = await ctx.db.get(mem.linkedWorkerId);
    if (!worker || worker.orgId !== mem.orgId) return null;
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
    const { userId, orgId } = await requireAdmin(ctx);

    return await ctx.db.insert("workers", {
      ...args,
      isActive: true,
      userId,
      orgId,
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
    const { orgId } = await requireAdmin(ctx);

    const worker = await ctx.db.get(args.id);
    if (!worker || worker.orgId !== orgId) throw new Error("Not found");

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
    const { orgId } = await requireAdmin(ctx);

    const worker = await ctx.db.get(args.id);
    if (!worker || worker.orgId !== orgId) throw new Error("Not found");

    await ctx.db.delete(args.id);
    return null;
  },
});
