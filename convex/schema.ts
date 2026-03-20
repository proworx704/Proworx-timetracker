import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const schema = defineSchema({
  ...authTables,

  organizations: defineTable({
    name: v.string(),
    ownerId: v.id("users"),
    createdAt: v.string(), // ISO timestamp
    logoStorageId: v.optional(v.string()), // Convex file storage ID for org logo
  }).index("by_ownerId", ["ownerId"]),

  orgMembers: defineTable({
    orgId: v.id("organizations"),
    userId: v.id("users"),
    role: v.union(v.literal("admin"), v.literal("worker")),
    linkedWorkerId: v.optional(v.id("workers")),
    joinedAt: v.string(), // ISO timestamp
  })
    .index("by_userId", ["userId"])
    .index("by_orgId", ["orgId"])
    .index("by_orgId_userId", ["orgId", "userId"]),

  workers: defineTable({
    name: v.string(),
    hourlyRate: v.number(),
    phone: v.optional(v.string()),
    email: v.optional(v.string()),
    isActive: v.boolean(),
    userId: v.id("users"), // who created this worker (legacy + audit)
    orgId: v.optional(v.id("organizations")),
  })
    .index("by_userId", ["userId"])
    .index("by_orgId", ["orgId"])
    .index("by_email", ["email"]),

  timeEntries: defineTable({
    workerId: v.id("workers"),
    date: v.string(), // YYYY-MM-DD
    startTime: v.string(), // HH:mm (24hr)
    endTime: v.string(), // HH:mm (24hr)
    hoursWorked: v.number(), // auto-calculated
    notes: v.optional(v.string()),
    userId: v.id("users"), // who entered this (legacy + audit)
    orgId: v.optional(v.id("organizations")),
    // Approval workflow — missing/undefined = "approved" (backward compat)
    status: v.optional(v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected"))),
    reviewedAt: v.optional(v.string()), // ISO timestamp when approved/rejected
    adminNotes: v.optional(v.string()), // Admin notes when adjusting/rejecting
  })
    .index("by_worker", ["workerId"])
    .index("by_worker_date", ["workerId", "date"])
    .index("by_userId", ["userId"])
    .index("by_date", ["date"])
    .index("by_orgId", ["orgId"])
    .index("by_orgId_status", ["orgId", "status"]),

  taxSettings: defineTable({
    federalRate: v.number(), // percentage e.g. 10
    stateRate: v.number(), // NC state tax percentage
    socialSecurityRate: v.number(), // 6.2
    medicareRate: v.number(), // 1.45
    userId: v.id("users"), // owner (legacy)
    orgId: v.optional(v.id("organizations")),
  })
    .index("by_userId", ["userId"])
    .index("by_orgId", ["orgId"]),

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
    userId: v.id("users"), // legacy + audit
    orgId: v.optional(v.id("organizations")),
  })
    .index("by_worker", ["workerId"])
    .index("by_userId", ["userId"])
    .index("by_userId_weekStart", ["userId", "weekStart"])
    .index("by_worker_weekStart", ["workerId", "weekStart"])
    .index("by_orgId", ["orgId"]),
});

export default schema;
