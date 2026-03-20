import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

const payoutValidator = v.object({
  _id: v.id("weeklyPayouts"),
  _creationTime: v.number(),
  workerId: v.id("workers"),
  weekStart: v.string(),
  weekEnd: v.string(),
  totalHours: v.number(),
  grossPay: v.number(),
  federalTax: v.number(),
  stateTax: v.number(),
  socialSecurity: v.number(),
  medicare: v.number(),
  totalDeductions: v.number(),
  netPay: v.number(),
  payDate: v.string(),
  isPaid: v.boolean(),
  paidAt: v.optional(v.string()),
  userId: v.id("users"),
});

export const list = query({
  args: {},
  returns: v.array(payoutValidator),
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    const payouts = await ctx.db
      .query("weeklyPayouts")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();
    // Sort by weekStart descending (newest first)
    return payouts.sort((a, b) => b.weekStart.localeCompare(a.weekStart));
  },
});

export const listByWeek = query({
  args: { weekStart: v.string() },
  returns: v.array(payoutValidator),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];
    return await ctx.db
      .query("weeklyPayouts")
      .withIndex("by_userId_weekStart", (q) =>
        q.eq("userId", userId).eq("weekStart", args.weekStart)
      )
      .collect();
  },
});

export const getByWorkerAndWeek = query({
  args: {
    workerId: v.id("workers"),
    weekStart: v.string(),
  },
  returns: v.union(payoutValidator, v.null()),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    const payout = await ctx.db
      .query("weeklyPayouts")
      .withIndex("by_worker_weekStart", (q) =>
        q.eq("workerId", args.workerId).eq("weekStart", args.weekStart)
      )
      .unique();
    if (payout && payout.userId !== userId) return null;
    return payout;
  },
});

// Calculate the next Thursday after a given Sunday (weekEnd)
function getPayDate(weekEnd: string): string {
  const d = new Date(weekEnd + "T12:00:00");
  // weekEnd is Sunday (day 0), so Thursday is +4 days
  const dayOfWeek = d.getDay();
  const daysUntilThursday = dayOfWeek <= 4 ? 4 - dayOfWeek : 11 - dayOfWeek;
  d.setDate(d.getDate() + daysUntilThursday);
  return d.toISOString().split("T")[0];
}

export const generate = mutation({
  args: {
    weekStart: v.string(), // Monday YYYY-MM-DD
    weekEnd: v.string(), // Sunday YYYY-MM-DD
  },
  returns: v.array(v.id("weeklyPayouts")),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Get tax settings
    const taxSettings = await ctx.db
      .query("taxSettings")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .unique();

    const fedRate = taxSettings?.federalRate ?? 10;
    const stateRate = taxSettings?.stateRate ?? 4.5;
    const ssRate = taxSettings?.socialSecurityRate ?? 6.2;
    const medRate = taxSettings?.medicareRate ?? 1.45;

    // Get all workers
    const workers = await ctx.db
      .query("workers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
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

      const weekEntries = entries.filter(
        (e) => e.date >= args.weekStart && e.date <= args.weekEnd
      );

      if (weekEntries.length === 0) continue;

      const totalHours = weekEntries.reduce((sum, e) => sum + e.hoursWorked, 0);
      const grossPay = Math.round(totalHours * worker.hourlyRate * 100) / 100;

      const federalTax = Math.round(grossPay * (fedRate / 100) * 100) / 100;
      const stateTax = Math.round(grossPay * (stateRate / 100) * 100) / 100;
      const socialSecurity = Math.round(grossPay * (ssRate / 100) * 100) / 100;
      const medicare = Math.round(grossPay * (medRate / 100) * 100) / 100;
      const totalDeductions = Math.round((federalTax + stateTax + socialSecurity + medicare) * 100) / 100;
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
      });
      payoutIds.push(id);
    }

    return payoutIds as any;
  },
});

export const markPaid = mutation({
  args: { id: v.id("weeklyPayouts") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const payout = await ctx.db.get(args.id);
    if (!payout || payout.userId !== userId) throw new Error("Not found");
    await ctx.db.patch(args.id, {
      isPaid: true,
      paidAt: new Date().toISOString(),
    });
    return null;
  },
});

export const markUnpaid = mutation({
  args: { id: v.id("weeklyPayouts") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const payout = await ctx.db.get(args.id);
    if (!payout || payout.userId !== userId) throw new Error("Not found");
    await ctx.db.patch(args.id, {
      isPaid: false,
      paidAt: undefined,
    });
    return null;
  },
});

export const remove = mutation({
  args: { id: v.id("weeklyPayouts") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    const payout = await ctx.db.get(args.id);
    if (!payout || payout.userId !== userId) throw new Error("Not found");
    await ctx.db.delete(args.id);
    return null;
  },
});
