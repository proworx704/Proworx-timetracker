import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const schema = defineSchema({
  ...authTables,

  workers: defineTable({
    name: v.string(),
    hourlyRate: v.number(),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    isActive: v.boolean(),
    userId: v.id("users"), // who created this worker
  }).index("by_userId", ["userId"]),

  timeEntries: defineTable({
    workerId: v.id("workers"),
    date: v.string(), // YYYY-MM-DD
    startTime: v.string(), // HH:mm (24hr)
    endTime: v.string(), // HH:mm (24hr)
    hoursWorked: v.number(), // auto-calculated
    notes: v.optional(v.string()),
    userId: v.id("users"), // who entered this
  })
    .index("by_worker", ["workerId"])
    .index("by_worker_date", ["workerId", "date"])
    .index("by_userId", ["userId"])
    .index("by_date", ["date"]),

  taxSettings: defineTable({
    federalRate: v.number(), // percentage e.g. 10
    stateRate: v.number(), // NC state tax percentage
    socialSecurityRate: v.number(), // 6.2
    medicareRate: v.number(), // 1.45
    userId: v.id("users"), // owner
  }).index("by_userId", ["userId"]),

  weeklyPayouts: defineTable({
    workerId: v.id("workers"),
    weekStart: v.string(), // YYYY-MM-DD (Monday)
    weekEnd: v.string(), // YYYY-MM-DD (Sunday)
    totalHours: v.number(),
    grossPay: v.number(),
    federalTax: v.number(),
    stateTax: v.number(),
    socialSecurity: v.number(),
    medicare: v.number(),
    totalDeductions: v.number(),
    netPay: v.number(),
    payDate: v.string(), // following Thursday YYYY-MM-DD
    isPaid: v.boolean(),
    paidAt: v.optional(v.string()), // ISO timestamp when marked paid
    userId: v.id("users"),
  })
    .index("by_worker", ["workerId"])
    .index("by_userId", ["userId"])
    .index("by_userId_weekStart", ["userId", "weekStart"])
    .index("by_worker_weekStart", ["workerId", "weekStart"]),
});

export default schema;
