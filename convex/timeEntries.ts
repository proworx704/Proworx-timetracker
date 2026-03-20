import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getUserOrgMembership, requireAdmin, requireMember } from "./lib";

function calculateHours(startTime: string, endTime: string): number {
  const [startH, startM] = startTime.split(":").map(Number);
  const [endH, endM] = endTime.split(":").map(Number);
  let hours = endH - startH + (endM - startM) / 60;
  // Handle overnight shifts
  if (hours < 0) hours += 24;
  return Math.round(hours * 100) / 100;
}

/** Helper: treat missing status as "approved" for backward compat */
function effectiveStatus(status?: string): "pending" | "approved" | "rejected" {
  if (!status) return "approved";
  return status as "pending" | "approved" | "rejected";
}

/**
 * List time entries for the org.
 * Admin: sees all entries in the org.
 * Worker: sees only their own entries.
 */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const mem = await getUserOrgMembership(ctx);
    if (!mem) return [];

    if (mem.role === "admin") {
      return await ctx.db
        .query("timeEntries")
        .withIndex("by_orgId", (q) => q.eq("orgId", mem.orgId))
        .collect();
    } else {
      // Worker: only their linked worker's entries
      if (!mem.linkedWorkerId) return [];
      return await ctx.db
        .query("timeEntries")
        .withIndex("by_worker", (q) => q.eq("workerId", mem.linkedWorkerId!))
        .collect();
    }
  },
});

export const listByWeek = query({
  args: {
    weekStart: v.string(),
    weekEnd: v.string(),
  },
  handler: async (ctx, args) => {
    const mem = await getUserOrgMembership(ctx);
    if (!mem) return [];

    let entries;
    if (mem.role === "admin") {
      entries = await ctx.db
        .query("timeEntries")
        .withIndex("by_orgId", (q) => q.eq("orgId", mem.orgId))
        .collect();
    } else {
      if (!mem.linkedWorkerId) return [];
      entries = await ctx.db
        .query("timeEntries")
        .withIndex("by_worker", (q) => q.eq("workerId", mem.linkedWorkerId!))
        .collect();
    }

    return entries.filter(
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
  handler: async (ctx, args) => {
    const mem = await getUserOrgMembership(ctx);
    if (!mem) return [];

    // Workers can only query their own entries
    if (mem.role === "worker" && mem.linkedWorkerId !== args.workerId) return [];

    const worker = await ctx.db.get(args.workerId);
    if (!worker || worker.orgId !== mem.orgId) return [];

    const all = await ctx.db
      .query("timeEntries")
      .withIndex("by_worker", (q) => q.eq("workerId", args.workerId))
      .collect();

    return all.filter(
      (e) => e.date >= args.weekStart && e.date <= args.weekEnd
    );
  },
});

/**
 * List pending time entries for the org (admin only).
 * Used on the admin dashboard to show entries awaiting approval.
 */
export const listPending = query({
  args: {},
  handler: async (ctx) => {
    const mem = await getUserOrgMembership(ctx);
    if (!mem || mem.role !== "admin") return [];

    return await ctx.db
      .query("timeEntries")
      .withIndex("by_orgId_status", (q) =>
        q.eq("orgId", mem.orgId).eq("status", "pending")
      )
      .collect();
  },
});

/**
 * Create a time entry.
 * Admin: can create for any worker in the org. Auto-approved.
 * Worker: can only create for their linked worker. Starts as "pending".
 */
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
    const { userId, orgId, role, linkedWorkerId } = await requireMember(ctx);

    const worker = await ctx.db.get(args.workerId);
    if (!worker || worker.orgId !== orgId) throw new Error("Worker not found");

    // Workers can only create for themselves
    if (role === "worker" && linkedWorkerId !== args.workerId) {
      throw new Error("You can only log time for yourself");
    }

    const hoursWorked = calculateHours(args.startTime, args.endTime);

    return await ctx.db.insert("timeEntries", {
      ...args,
      hoursWorked,
      userId,
      orgId,
      // Admin entries are auto-approved; worker entries need approval
      status: role === "admin" ? "approved" : "pending",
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
    const { orgId, role, linkedWorkerId } = await requireMember(ctx);

    const entry = await ctx.db.get(args.id);
    if (!entry || entry.orgId !== orgId) throw new Error("Not found");

    // Workers can only edit their own entries AND only if pending
    if (role === "worker") {
      if (linkedWorkerId !== entry.workerId) {
        throw new Error("You can only edit your own entries");
      }
      const status = effectiveStatus(entry.status);
      if (status !== "pending") {
        throw new Error("You can only edit pending entries");
      }
    }

    const startTime = args.startTime ?? entry.startTime;
    const endTime = args.endTime ?? entry.endTime;
    const hoursWorked = calculateHours(startTime, endTime);

    const { id, ...updates } = args;
    const filtered = Object.fromEntries(
      Object.entries(updates).filter(([, v]) => v !== undefined)
    );

    // If admin is editing, keep the current status. If it was pending, it stays pending
    // (admin should use approve/adjustAndApprove to change status)
    await ctx.db.patch(id, { ...filtered, hoursWorked });
    return null;
  },
});

export const remove = mutation({
  args: { id: v.id("timeEntries") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { orgId, role, linkedWorkerId } = await requireMember(ctx);

    const entry = await ctx.db.get(args.id);
    if (!entry || entry.orgId !== orgId) throw new Error("Not found");

    // Workers can only delete their own pending entries
    if (role === "worker") {
      if (linkedWorkerId !== entry.workerId) {
        throw new Error("You can only delete your own entries");
      }
      const status = effectiveStatus(entry.status);
      if (status !== "pending") {
        throw new Error("You can only delete pending entries");
      }
    }

    await ctx.db.delete(args.id);
    return null;
  },
});

/**
 * Approve a pending time entry (admin only).
 */
export const approve = mutation({
  args: { id: v.id("timeEntries") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { orgId } = await requireAdmin(ctx);

    const entry = await ctx.db.get(args.id);
    if (!entry || entry.orgId !== orgId) throw new Error("Not found");

    await ctx.db.patch(args.id, {
      status: "approved",
      reviewedAt: new Date().toISOString(),
    });
    return null;
  },
});

/**
 * Reject a pending time entry (admin only).
 */
export const reject = mutation({
  args: {
    id: v.id("timeEntries"),
    adminNotes: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { orgId } = await requireAdmin(ctx);

    const entry = await ctx.db.get(args.id);
    if (!entry || entry.orgId !== orgId) throw new Error("Not found");

    await ctx.db.patch(args.id, {
      status: "rejected",
      reviewedAt: new Date().toISOString(),
      adminNotes: args.adminNotes,
    });
    return null;
  },
});

/**
 * Adjust hours and approve in one step (admin only).
 * Lets admin correct start/end times before approving.
 */
export const adjustAndApprove = mutation({
  args: {
    id: v.id("timeEntries"),
    startTime: v.optional(v.string()),
    endTime: v.optional(v.string()),
    adminNotes: v.optional(v.string()),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { orgId } = await requireAdmin(ctx);

    const entry = await ctx.db.get(args.id);
    if (!entry || entry.orgId !== orgId) throw new Error("Not found");

    const startTime = args.startTime ?? entry.startTime;
    const endTime = args.endTime ?? entry.endTime;
    const hoursWorked = calculateHours(startTime, endTime);

    await ctx.db.patch(args.id, {
      startTime,
      endTime,
      hoursWorked,
      status: "approved",
      reviewedAt: new Date().toISOString(),
      adminNotes: args.adminNotes,
    });
    return null;
  },
});
