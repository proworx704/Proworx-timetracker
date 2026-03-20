import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getUserOrgMembership, requireAdmin } from "./lib";

/**
 * List all payouts.
 * Admin: all payouts in the org.
 * Worker: only their own payouts.
 */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const mem = await getUserOrgMembership(ctx);
    if (!mem) return [];

    let payouts;
    if (mem.role === "admin") {
      payouts = await ctx.db
        .query("weeklyPayouts")
        .withIndex("by_orgId", (q) => q.eq("orgId", mem.orgId))
        .collect();
    } else {
      if (!mem.linkedWorkerId) return [];
      payouts = await ctx.db
        .query("weeklyPayouts")
        .withIndex("by_worker", (q) => q.eq("workerId", mem.linkedWorkerId!))
        .collect();
    }

    // Sort by weekStart descending (newest first)
    return payouts.sort((a, b) => b.weekStart.localeCompare(a.weekStart));
  },
});

export const listByWeek = query({
  args: { weekStart: v.string() },
  handler: async (ctx, args) => {
    const mem = await getUserOrgMembership(ctx);
    if (!mem) return [];

    if (mem.role === "admin") {
      const all = await ctx.db
        .query("weeklyPayouts")
        .withIndex("by_orgId", (q) => q.eq("orgId", mem.orgId))
        .collect();
      return all.filter((p) => p.weekStart === args.weekStart);
    } else {
      if (!mem.linkedWorkerId) return [];
      const all = await ctx.db
        .query("weeklyPayouts")
        .withIndex("by_worker", (q) => q.eq("workerId", mem.linkedWorkerId!))
        .collect();
      return all.filter((p) => p.weekStart === args.weekStart);
    }
  },
});

export const getByWorkerAndWeek = query({
  args: {
    workerId: v.id("workers"),
    weekStart: v.string(),
  },
  handler: async (ctx, args) => {
    const mem = await getUserOrgMembership(ctx);
    if (!mem) return null;

    // Workers can only see their own payouts
    if (mem.role === "worker" && mem.linkedWorkerId !== args.workerId) return null;

    const payout = await ctx.db
      .query("weeklyPayouts")
      .withIndex("by_worker_weekStart", (q) =>
        q.eq("workerId", args.workerId).eq("weekStart", args.weekStart)
      )
      .unique();

    if (payout && payout.orgId !== mem.orgId) return null;
    return payout;
  },
});

// Calculate the next Thursday after a given Sunday (weekEnd)
function getPayDate(weekEnd: string): string {
  const d = new Date(weekEnd + "T12:00:00");
  const dayOfWeek = d.getDay();
  const daysUntilThursday = dayOfWeek <= 4 ? 4 - dayOfWeek : 11 - dayOfWeek;
  d.setDate(d.getDate() + daysUntilThursday);
  return d.toISOString().split("T")[0];
}

/** Generate payouts for a week. Admin only. */
export const generate = mutation({
  args: {
    weekStart: v.string(),
    weekEnd: v.string(),
  },
  handler: async (ctx, args) => {
    const { userId, orgId } = await requireAdmin(ctx);

    // Get tax settings for the org
    const taxSettings = await ctx.db
      .query("taxSettings")
      .withIndex("by_orgId", (q) => q.eq("orgId", orgId))
      .first();

    const fedRate = taxSettings?.federalRate ?? 10;
    const stateRate = taxSettings?.stateRate ?? 4.5;
    const ssRate = taxSettings?.socialSecurityRate ?? 6.2;
    const medRate = taxSettings?.medicareRate ?? 1.45;

    // Get all workers in the org
    const workers = await ctx.db
      .query("workers")
      .withIndex("by_orgId", (q) => q.eq("orgId", orgId))
      .collect();

    const payDate = getPayDate(args.weekEnd);
    const payoutIds: string[] = [];

    for (const worker of workers) {
      if (!worker.isActive) continue;

      // Get time entries for this worker this week
      const entries = await ctx.db
        .query("timeEntries")
        .withIndex("by_worker", (q) => q.eq("workerId", worker._id))
        .collect();

      // Only count approved entries (missing status = approved for backward compat)
      const weekEntries = entries.filter(
        (e) =>
          e.date >= args.weekStart &&
          e.date <= args.weekEnd &&
          (!e.status || e.status === "approved")
      );

      if (weekEntries.length === 0) continue;

      const totalHours = weekEntries.reduce((sum, e) => sum + e.hoursWorked, 0);
      const grossPay = Math.round(totalHours * worker.hourlyRate * 100) / 100;

      const federalTax = Math.round(grossPay * (fedRate / 100) * 100) / 100;
      const stateTax = Math.round(grossPay * (stateRate / 100) * 100) / 100;
      const socialSecurity = Math.round(grossPay * (ssRate / 100) * 100) / 100;
      const medicare = Math.round(grossPay * (medRate / 100) * 100) / 100;
      const totalDeductions =
        Math.round((federalTax + stateTax + socialSecurity + medicare) * 100) / 100;
      const netPay = Math.round((grossPay - totalDeductions) * 100) / 100;

      // Delete existing payout for same worker + week if it exists
      const existing = await ctx.db
        .query("weeklyPayouts")
        .withIndex("by_worker_weekStart", (q) =>
          q.eq("workerId", worker._id).eq("weekStart", args.weekStart)
        )
        .unique();
      if (existing) {
        await ctx.db.delete(existing._id);
      }

      const id = await ctx.db.insert("weeklyPayouts", {
        workerId: worker._id,
        weekStart: args.weekStart,
        weekEnd: args.weekEnd,
        totalHours: Math.round(totalHours * 100) / 100,
        grossPay,
        federalTax,
        stateTax,
        socialSecurity,
        medicare,
        totalDeductions,
        netPay,
        payDate,
        isPaid: false,
        userId,
        orgId,
      });
      payoutIds.push(id);
    }

    return payoutIds;
  },
});

/** Mark a payout as paid. Admin only. */
export const markPaid = mutation({
  args: { id: v.id("weeklyPayouts") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { orgId } = await requireAdmin(ctx);

    const payout = await ctx.db.get(args.id);
    if (!payout || payout.orgId !== orgId) throw new Error("Not found");

    await ctx.db.patch(args.id, {
      isPaid: true,
      paidAt: new Date().toISOString(),
    });
    return null;
  },
});

/** Mark a payout as unpaid. Admin only. */
export const markUnpaid = mutation({
  args: { id: v.id("weeklyPayouts") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { orgId } = await requireAdmin(ctx);

    const payout = await ctx.db.get(args.id);
    if (!payout || payout.orgId !== orgId) throw new Error("Not found");

    await ctx.db.patch(args.id, {
      isPaid: false,
      paidAt: undefined,
    });
    return null;
  },
});

/** Remove a payout. Admin only. */
export const remove = mutation({
  args: { id: v.id("weeklyPayouts") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { orgId } = await requireAdmin(ctx);

    const payout = await ctx.db.get(args.id);
    if (!payout || payout.orgId !== orgId) throw new Error("Not found");

    await ctx.db.delete(args.id);
    return null;
  },
});
