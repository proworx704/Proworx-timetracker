import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";

/** Admin email that auto-creates the ProWorx org on signup */
const ADMIN_EMAIL = "detailing@proworxdetailing.com";
const DEFAULT_ORG_NAME = "ProWorx Mobile Detailing";

/**
 * Get the current user's organization membership.
 * Returns null if not a member of any org.
 */
export const getUserMembership = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;

    const membership = await ctx.db
      .query("orgMembers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();

    if (!membership) return null;

    const org = await ctx.db.get(membership.orgId);

    let logoUrl: string | null = null;
    if (org?.logoStorageId) {
      logoUrl = await ctx.storage.getUrl(org.logoStorageId) ?? null;
    }

    return {
      orgId: membership.orgId,
      orgName: org?.name ?? "Unknown",
      role: membership.role,
      linkedWorkerId: membership.linkedWorkerId ?? null,
      logoUrl,
    };
  },
});

/**
 * Create a new organization and set the current user as admin.
 */
export const createOrganization = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // Check if user already has an org
    const existing = await ctx.db
      .query("orgMembers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (existing) throw new Error("Already a member of an organization");

    const orgId = await ctx.db.insert("organizations", {
      name: args.name.trim(),
      ownerId: userId,
      createdAt: new Date().toISOString(),
    });

    await ctx.db.insert("orgMembers", {
      orgId,
      userId,
      role: "admin",
      joinedAt: new Date().toISOString(),
    });

    return orgId;
  },
});

/**
 * Auto-setup: tries to automatically join an org or migrate legacy data.
 * Called when a user first logs in and has no org membership.
 *
 * Flow:
 * 1. Already has membership → return true
 * 2. Email matches a worker with orgId → auto-join as worker
 * 3. Has legacy data (workers with userId) → create org, migrate data
 * 4. No match → return false (user needs to create org manually)
 */
export const autoSetup = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    // 1. Already has membership?
    const existing = await ctx.db
      .query("orgMembers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();
    if (existing) return true;

    // 2. Get user's email for matching
    const user = await ctx.db.get(userId);
    const email = user?.email?.toLowerCase();

    // 3. Try to find a worker record matching this email (that belongs to an org)
    if (email) {
      const matchingWorkers = await ctx.db
        .query("workers")
        .withIndex("by_email", (q) => q.eq("email", email))
        .collect();

      // Also check case-insensitive by scanning (emails from form might differ in case)
      const allWorkers = matchingWorkers.length === 0
        ? await ctx.db.query("workers").collect()
        : matchingWorkers;

      const orgWorker = allWorkers.find(
        (w) => w.email?.toLowerCase() === email && w.orgId
      );

      if (orgWorker && orgWorker.orgId) {
        // Auto-join as worker
        await ctx.db.insert("orgMembers", {
          orgId: orgWorker.orgId,
          userId,
          role: "worker",
          linkedWorkerId: orgWorker._id,
          joinedAt: new Date().toISOString(),
        });
        return true;
      }
    }

    // 4. Check for legacy data (workers created by this user without orgId)
    const legacyWorkers = await ctx.db
      .query("workers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .collect();

    const unmigrated = legacyWorkers.filter((w) => !w.orgId);

    // 4b. Admin email auto-creates org even with no legacy data
    const isAdminEmail = email === ADMIN_EMAIL.toLowerCase();

    if (unmigrated.length > 0 || isAdminEmail) {
      // Create org and migrate all data
      const orgName = isAdminEmail
        ? DEFAULT_ORG_NAME
        : user?.name
          ? `${user.name}'s Business`
          : "My Business";

      const orgId = await ctx.db.insert("organizations", {
        name: orgName,
        ownerId: userId,
        createdAt: new Date().toISOString(),
      });

      // Create admin membership
      await ctx.db.insert("orgMembers", {
        orgId,
        userId,
        role: "admin",
        joinedAt: new Date().toISOString(),
      });

      // Migrate ALL workers for this user (including already-migrated ones, just in case)
      for (const worker of legacyWorkers) {
        if (!worker.orgId) {
          await ctx.db.patch(worker._id, { orgId });
        }
      }

      // Migrate time entries
      const timeEntries = await ctx.db
        .query("timeEntries")
        .withIndex("by_userId", (q) => q.eq("userId", userId))
        .collect();
      for (const entry of timeEntries) {
        if (!entry.orgId) {
          await ctx.db.patch(entry._id, { orgId });
        }
      }

      // Migrate tax settings
      const taxSettings = await ctx.db
        .query("taxSettings")
        .withIndex("by_userId", (q) => q.eq("userId", userId))
        .unique();
      if (taxSettings && !taxSettings.orgId) {
        await ctx.db.patch(taxSettings._id, { orgId });
      }

      // Migrate weekly payouts
      const payouts = await ctx.db
        .query("weeklyPayouts")
        .withIndex("by_userId", (q) => q.eq("userId", userId))
        .collect();
      for (const payout of payouts) {
        if (!payout.orgId) {
          await ctx.db.patch(payout._id, { orgId });
        }
      }

      return true;
    }

    // 5. No match, no legacy data
    return false;
  },
});

/**
 * Update organization name.
 */
export const updateOrgName = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const membership = await ctx.db
      .query("orgMembers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();

    if (!membership || membership.role !== "admin") {
      throw new Error("Admin access required");
    }

    await ctx.db.patch(membership.orgId, { name: args.name.trim() });
    return null;
  },
});

/**
 * Generate upload URL for org logo.
 */
export const generateLogoUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const membership = await ctx.db
      .query("orgMembers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();

    if (!membership || membership.role !== "admin") {
      throw new Error("Admin access required");
    }

    return await ctx.storage.generateUploadUrl();
  },
});

/**
 * Save the uploaded logo storage ID to the org.
 */
export const saveOrgLogo = mutation({
  args: { storageId: v.string() },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const membership = await ctx.db
      .query("orgMembers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();

    if (!membership || membership.role !== "admin") {
      throw new Error("Admin access required");
    }

    // Delete old logo if exists
    const org = await ctx.db.get(membership.orgId);
    if (org?.logoStorageId) {
      await ctx.storage.delete(org.logoStorageId);
    }

    await ctx.db.patch(membership.orgId, { logoStorageId: args.storageId });
    return null;
  },
});

/**
 * Remove the org logo.
 */
export const removeOrgLogo = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const membership = await ctx.db
      .query("orgMembers")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .first();

    if (!membership || membership.role !== "admin") {
      throw new Error("Admin access required");
    }

    const org = await ctx.db.get(membership.orgId);
    if (org?.logoStorageId) {
      await ctx.storage.delete(org.logoStorageId);
      await ctx.db.patch(membership.orgId, { logoStorageId: undefined });
    }
    return null;
  },
});
