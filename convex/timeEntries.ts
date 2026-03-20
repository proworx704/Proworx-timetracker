import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

function calculateHours(startTime: string, endTime: string): number {
  const [startH, startM] = startTime.split(":").map(Number);
  const [endH, endM] = endTime.split(":").map(Number);
  let hours = endH - startH + (endM - startM) / 60;
  // Handle overnight shifts
  if (hours < 0) hours += 24;
  return Math.round(hours * 100) / 100;
}

export const list = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("timeEntries"),
      _creationTime: v.number(),
      workerId: v.id("workers"),
      date: v.string(),
      startTime: v.string(),
      endTime: v.string(),
      hoursWorked: v.number(),
      notes: v.optional(v.string()),
      userId: v.id("users"),
    })
  ),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return await ctx.db
      .query("timeEntries")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();
  },
});

export const listByWeek = query({
  args: {
    weekStart: v.string(), // YYYY-MM-DD (Monday)
    weekEnd: v.string(), // YYYY-MM-DD (Sunday)
  },
  returns: v.array(
    v.object({
      _id: v.id("timeEntries"),
      _creationTime: v.number(),
      workerId: v.id("workers"),
      date: v.string(),
      startTime: v.string(),
      endTime: v.string(),
      hoursWorked: v.number(),
      notes: v.optional(v.string()),
      userId: v.id("users"),
    })
  ),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const all = await ctx.db
      .query("timeEntries")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();
    return all.filter(
      (e) => e.date >= args.weekStart && e.date <= args.weekEnd
    );
  },
});

export const listByWorkerAndWeek = query({
  args: {
    workerId: v.id("workers"),
    weekStart: v.string(),
    weekEnd: v.string(),
  },
  returns: v.array(
    v.object({
      _id: v.id("timeEntries"),
      _creationTime: v.number(),
      workerId: v.id("workers"),
      date: v.string(),
      startTime: v.string(),
      endTime: v.string(),
      hoursWorked: v.number(),
      notes: v.optional(v.string()),
      userId: v.id("users"),
    })
  ),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const all = await ctx.db
      .query("timeEntries")
      .withIndex("by_worker", (q) => q.eq("workerId", args.workerId))
      .collect();
    return all.filter(
      (e) =>
        e.userId === userId &&
        e.date >= args.weekStart &&
        e.date <= args.weekEnd
    );
  },
});

export const create = mutation({
  args: {
    workerId: v.id("workers"),
    date: v.string(),
    startTime: v.string(),
    endTime: v.string(),
    notes: v.optional(v.string()),
  },
  returns: v.id("timeEntries"),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const worker = await ctx.db.get(args.workerId);
    if (!worker || worker.userId !== userId) throw new Error("Not found");
    const hoursWorked = calculateHours(args.startTime, args.endTime);
    return await ctx.db.insert("timeEntries", {
      ...args,
      hoursWorked,
      userId,
    });
  },
});

export const update = mutation({
  args: {
    id: v.id("timeEntries"),
    workerId: v.optional(v.id("workers")),
    date: v.optional(v.string()),
    startTime: v.optional(v.string()),
    endTime: v.optional(v.string()),
    notes: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const entry = await ctx.db.get(args.id);
    if (!entry || entry.userId !== userId) throw new Error("Not found");

    const startTime = args.startTime ?? entry.startTime;
    const endTime = args.endTime ?? entry.endTime;
    const hoursWorked = calculateHours(startTime, endTime);

    const { id, ...updates } = args;
    const filtered = Object.fromEntries(
      Object.entries(updates).filter(([, v]) => v !== undefined)
    );
    await ctx.db.patch(id, { ...filtered, hoursWorked });
    return null;
  },
});

export const remove = mutation({
  args: { id: v.id("timeEntries") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const entry = await ctx.db.get(args.id);
    if (!entry || entry.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
    return null;
  },
});
