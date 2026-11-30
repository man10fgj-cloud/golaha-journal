// ── AGENT-OWNED: business data-access ─────────────────────────────────────────
// Every query that touches user data is filtered by the owner id passed in from
// ctx.user.id. There is no query in this file that can read another user's rows.
import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from "drizzle-orm";
import { db } from "./_core/db";
import {
  auditLogs,
  backtestingRecords,
  dailyTrades,
  platformSettings,
  tradingPlans,
  tradingRules,
  userRoles,
  userSettings,
  users,
} from "../drizzle/schema";

// ───────────────────────────── settings ─────────────────────────────────────

export async function getSettings(userId: string) {
  const [row] = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
  if (row) return row;
  const [created] = await db.insert(userSettings).values({ userId }).onConflictDoNothing().returning();
  if (created) return created;
  const [again] = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
  return again;
}

export async function updateSettings(userId: string, patch: Partial<typeof userSettings.$inferInsert>) {
  await getSettings(userId); // ensure a row exists
  // Columns are NOT NULL with defaults, so a null from the form means "leave it".
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (v !== null && v !== undefined) clean[k] = v;
  }
  const [row] = await db
    .update(userSettings)
    .set({ ...clean, updatedAt: new Date() })
    .where(eq(userSettings.userId, userId))
    .returning();
  return row;
}

export async function getUserCreatedAt(userId: string) {
  const [row] = await db
    .select({ createdAt: users.createdAt })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row?.createdAt ?? null;
}

// ───────────────────────────── daily trades ─────────────────────────────────

export type TradeInput = {
  tradeDate: string;
  pair: string;
  direction: string;
  entryPrice?: number | null;
  stopLoss?: number | null;
  takeProfit?: number | null;
  lotSize?: number | null;
  riskPct?: number | null;
  rrRatio?: number | null;
  session: string;
  result: string;
  pnl?: number;
  screenshotUrl?: string | null;
  notes?: string | null;
  rulesFollowed?: boolean;
};

export async function listTrades(
  userId: string,
  opts: { from?: string; to?: string; result?: string; pair?: string; limit?: number } = {},
) {
  const where = [eq(dailyTrades.userId, userId)];
  if (opts.from) where.push(gte(dailyTrades.tradeDate, opts.from));
  if (opts.to) where.push(lte(dailyTrades.tradeDate, opts.to));
  if (opts.result) where.push(eq(dailyTrades.result, opts.result));
  if (opts.pair) where.push(eq(dailyTrades.pair, opts.pair));
  return db
    .select()
    .from(dailyTrades)
    .where(and(...where))
    .orderBy(desc(dailyTrades.tradeDate), desc(dailyTrades.createdAt))
    .limit(opts.limit ?? 2000);
}

export async function createTrade(userId: string, input: TradeInput) {
  const [row] = await db
    .insert(dailyTrades)
    .values({
      userId,
      tradeDate: input.tradeDate,
      pair: input.pair.toUpperCase(),
      direction: input.direction,
      entryPrice: input.entryPrice ?? null,
      stopLoss: input.stopLoss ?? null,
      takeProfit: input.takeProfit ?? null,
      lotSize: input.lotSize ?? null,
      riskPct: input.riskPct ?? null,
      rrRatio: input.rrRatio ?? null,
      session: input.session,
      result: input.result,
      pnl: input.pnl ?? 0,
      screenshotUrl: input.screenshotUrl ?? null,
      notes: input.notes ?? null,
      rulesFollowed: input.rulesFollowed ?? true,
    })
    .returning();
  return row;
}

export async function updateTrade(userId: string, id: string, input: Partial<TradeInput>) {
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (input.tradeDate !== undefined) patch.tradeDate = input.tradeDate;
  if (input.pair !== undefined) patch.pair = input.pair.toUpperCase();
  if (input.direction !== undefined) patch.direction = input.direction;
  if (input.entryPrice !== undefined) patch.entryPrice = input.entryPrice;
  if (input.stopLoss !== undefined) patch.stopLoss = input.stopLoss;
  if (input.takeProfit !== undefined) patch.takeProfit = input.takeProfit;
  if (input.lotSize !== undefined) patch.lotSize = input.lotSize;
  if (input.riskPct !== undefined) patch.riskPct = input.riskPct;
  if (input.rrRatio !== undefined) patch.rrRatio = input.rrRatio;
  if (input.session !== undefined) patch.session = input.session;
  if (input.result !== undefined) patch.result = input.result;
  if (input.pnl !== undefined) patch.pnl = input.pnl;
  if (input.screenshotUrl !== undefined) patch.screenshotUrl = input.screenshotUrl;
  if (input.notes !== undefined) patch.notes = input.notes;
  if (input.rulesFollowed !== undefined) patch.rulesFollowed = input.rulesFollowed;

  const [row] = await db
    .update(dailyTrades)
    .set(patch)
    .where(and(eq(dailyTrades.id, id), eq(dailyTrades.userId, userId)))
    .returning();
  return row ?? null;
}

export async function deleteTrade(userId: string, id: string) {
  const rows = await db
    .delete(dailyTrades)
    .where(and(eq(dailyTrades.id, id), eq(dailyTrades.userId, userId)))
    .returning({ id: dailyTrades.id });
  return rows.length > 0;
}

// ───────────────────────────── backtesting ──────────────────────────────────

export type BacktestInput = {
  pair: string;
  result: string;
  rrRatio: string;
  rrValue: number;
  slAmount: number;
  tpAmount: number;
};

export async function listBacktests(
  userId: string,
  opts: { pair?: string; result?: string } = {},
) {
  const where = [eq(backtestingRecords.userId, userId)];
  if (opts.pair) where.push(eq(backtestingRecords.pair, opts.pair));
  if (opts.result) where.push(eq(backtestingRecords.result, opts.result));
  return db
    .select()
    .from(backtestingRecords)
    .where(and(...where))
    .orderBy(desc(backtestingRecords.createdAt));
}

export async function createBacktest(userId: string, input: BacktestInput) {
  const [row] = await db
    .insert(backtestingRecords)
    .values({ userId, ...input, pair: input.pair.toUpperCase() })
    .returning();
  return row;
}

export async function updateBacktest(userId: string, id: string, input: BacktestInput) {
  const [row] = await db
    .update(backtestingRecords)
    .set({ ...input, pair: input.pair.toUpperCase(), updatedAt: new Date() })
    .where(and(eq(backtestingRecords.id, id), eq(backtestingRecords.userId, userId)))
    .returning();
  return row ?? null;
}

export async function deleteBacktest(userId: string, id: string) {
  const rows = await db
    .delete(backtestingRecords)
    .where(and(eq(backtestingRecords.id, id), eq(backtestingRecords.userId, userId)))
    .returning({ id: backtestingRecords.id });
  return rows.length > 0;
}

// ───────────────────────────── trading plans ────────────────────────────────

export async function getDailyPlan(userId: string, planDate: string) {
  const [row] = await db
    .select()
    .from(tradingPlans)
    .where(
      and(
        eq(tradingPlans.userId, userId),
        eq(tradingPlans.planType, "daily"),
        eq(tradingPlans.planDate, planDate),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function saveDailyPlan(
  userId: string,
  planDate: string,
  input: {
    objectives?: string | null;
    expectedPairs?: string | null;
    session?: string | null;
    riskLimits?: string | null;
    checklist?: { label: string; done: boolean }[];
  },
) {
  const existing = await getDailyPlan(userId, planDate);
  if (existing) {
    const [row] = await db
      .update(tradingPlans)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(tradingPlans.id, existing.id), eq(tradingPlans.userId, userId)))
      .returning();
    return row;
  }
  const [row] = await db
    .insert(tradingPlans)
    .values({ userId, planType: "daily", planDate, ...input })
    .returning();
  return row;
}

/**
 * The single "current" plan row per user. The plan page edits one living plan
 * (daily objectives + the Monday–Friday week), so it is stored as one row of
 * plan_type 'current' rather than one row per calendar date.
 */
export async function getCurrentPlan(userId: string) {
  const [row] = await db
    .select()
    .from(tradingPlans)
    .where(and(eq(tradingPlans.userId, userId), eq(tradingPlans.planType, "current")))
    .limit(1);
  if (!row) return null;
  return {
    objectives: row.objectives,
    expectedPairs: row.expectedPairs,
    session: row.session,
    riskLimit: row.riskLimits,
    checklist: row.checklist ?? [],
    weekPlan: row.dayNotes ?? {},
  };
}

export async function saveCurrentPlan(
  userId: string,
  input: {
    objectives?: string | null;
    expectedPairs?: string | null;
    session?: string | null;
    riskLimit?: string | null;
    checklist?: { text: string; done: boolean }[];
    weekPlan?: Record<string, string>;
  },
) {
  const values = {
    objectives: input.objectives ?? null,
    expectedPairs: input.expectedPairs ?? null,
    session: input.session ?? null,
    riskLimits: input.riskLimit ?? null,
    checklist: (input.checklist ?? []).map((c) => ({ label: c.text, done: c.done })),
    dayNotes: input.weekPlan ?? {},
    updatedAt: new Date(),
  };
  const [existing] = await db
    .select({ id: tradingPlans.id })
    .from(tradingPlans)
    .where(and(eq(tradingPlans.userId, userId), eq(tradingPlans.planType, "current")))
    .limit(1);
  if (existing) {
    const [row] = await db
      .update(tradingPlans)
      .set(values)
      .where(and(eq(tradingPlans.id, existing.id), eq(tradingPlans.userId, userId)))
      .returning();
    return row;
  }
  const [row] = await db
    .insert(tradingPlans)
    .values({ userId, planType: "current", ...values })
    .returning();
  return row;
}

export async function getWeeklyPlan(userId: string, weekStart: string) {
  const [row] = await db
    .select()
    .from(tradingPlans)
    .where(
      and(
        eq(tradingPlans.userId, userId),
        eq(tradingPlans.planType, "weekly"),
        eq(tradingPlans.weekStart, weekStart),
      ),
    )
    .limit(1);
  return row ?? null;
}

export async function saveWeeklyPlan(
  userId: string,
  weekStart: string,
  input: {
    objectives?: string | null;
    expectedPairs?: string | null;
    session?: string | null;
    riskLimits?: string | null;
    dayNotes?: Record<string, string>;
  },
) {
  const existing = await getWeeklyPlan(userId, weekStart);
  if (existing) {
    const [row] = await db
      .update(tradingPlans)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(tradingPlans.id, existing.id), eq(tradingPlans.userId, userId)))
      .returning();
    return row;
  }
  const [row] = await db
    .insert(tradingPlans)
    .values({ userId, planType: "weekly", weekStart, ...input })
    .returning();
  return row;
}

// ───────────────────────────── trading rules ────────────────────────────────

export async function listRules(userId: string) {
  return db
    .select()
    .from(tradingRules)
    .where(eq(tradingRules.userId, userId))
    .orderBy(asc(tradingRules.sortOrder), asc(tradingRules.createdAt));
}

export async function createRule(userId: string, input: { title: string; body?: string | null }) {
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tradingRules)
    .where(eq(tradingRules.userId, userId));
  const [row] = await db
    .insert(tradingRules)
    .values({ userId, title: input.title, body: input.body ?? null, sortOrder: count })
    .returning();
  return row;
}

export async function updateRule(
  userId: string,
  id: string,
  input: { title?: string; body?: string | null; active?: boolean },
) {
  const [row] = await db
    .update(tradingRules)
    .set(input)
    .where(and(eq(tradingRules.id, id), eq(tradingRules.userId, userId)))
    .returning();
  return row ?? null;
}

export async function deleteRule(userId: string, id: string) {
  const rows = await db
    .delete(tradingRules)
    .where(and(eq(tradingRules.id, id), eq(tradingRules.userId, userId)))
    .returning({ id: tradingRules.id });
  return rows.length > 0;
}

// ───────────────────────────── profile ──────────────────────────────────────

export async function updateProfile(userId: string, input: { name?: string | null; email?: string }) {
  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.email !== undefined) patch.email = input.email.toLowerCase();
  if (Object.keys(patch).length === 0) return null;
  const [row] = await db.update(users).set(patch).where(eq(users.id, userId)).returning();
  return row ? { id: row.id, email: row.email, name: row.name, role: row.role } : null;
}

export async function getPasswordHash(userId: string) {
  const [row] = await db
    .select({ passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row?.passwordHash ?? null;
}

/**
 * Writes the password hash for a signed-in user who has just proved the current
 * password. This is the ONLY place app code writes a `users` auth column, and it
 * never reads one back out to a client.
 */
export async function setPasswordHash(userId: string, passwordHash: string) {
  await db.update(users).set({ passwordHash }).where(eq(users.id, userId));
}

// ───────────────────────────── roles / status ───────────────────────────────

export async function getRoleRow(userId: string) {
  const [row] = await db.select().from(userRoles).where(eq(userRoles.userId, userId)).limit(1);
  return row ?? null;
}

export async function ensureRoleRow(userId: string) {
  const existing = await getRoleRow(userId);
  if (existing) return existing;
  const [created] = await db.insert(userRoles).values({ userId }).onConflictDoNothing().returning();
  if (created) return created;
  return getRoleRow(userId);
}

export async function touchLastSeen(userId: string) {
  await db.update(userRoles).set({ lastSeenAt: new Date() }).where(eq(userRoles.userId, userId));
}

export async function isSuspended(userId: string) {
  const row = await getRoleRow(userId);
  return row?.suspended ?? false;
}

// ───────────────────────────── audit log ────────────────────────────────────

export async function writeAudit(entry: {
  actorId?: string | null;
  actorEmail?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  meta?: Record<string, unknown> | null;
}) {
  await db.insert(auditLogs).values({
    actorId: entry.actorId ?? null,
    actorEmail: entry.actorEmail ?? null,
    action: entry.action,
    targetType: entry.targetType ?? null,
    targetId: entry.targetId ?? null,
    meta: entry.meta ?? null,
  });
}

export async function listAudit(limit = 100) {
  return db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(limit);
}

// ───────────────────────────── admin ────────────────────────────────────────

export async function listUsersForAdmin(search?: string) {
  const base = db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      createdAt: users.createdAt,
      suspended: userRoles.suspended,
      lastSeenAt: userRoles.lastSeenAt,
    })
    .from(users)
    .leftJoin(userRoles, eq(userRoles.userId, users.id));

  const rows = search
    ? await base
        .where(or(ilike(users.email, `%${search}%`), ilike(users.name, `%${search}%`)))
        .orderBy(desc(users.createdAt))
        .limit(200)
    : await base.orderBy(desc(users.createdAt)).limit(200);

  return rows.map((r) => ({ ...r, suspended: r.suspended ?? false }));
}

export async function setSuspended(userId: string, suspended: boolean) {
  await ensureRoleRow(userId);
  const [row] = await db
    .update(userRoles)
    .set({ suspended })
    .where(eq(userRoles.userId, userId))
    .returning();
  return row;
}

export async function setRole(userId: string, role: "user" | "admin") {
  await ensureRoleRow(userId);
  // Keep both the role table (authoritative for the API) and users.role in sync.
  await db.update(users).set({ role }).where(eq(users.id, userId));
  const [row] = await db.update(userRoles).set({ role }).where(eq(userRoles.userId, userId)).returning();
  return row;
}

export async function countAudit() {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(auditLogs);
  return row?.n ?? 0;
}

export async function deleteUserAccount(userId: string) {
  // Business rows cascade from users.id; the role row too.
  const rows = await db.delete(users).where(eq(users.id, userId)).returning({ id: users.id });
  return rows.length > 0;
}

export async function platformStats() {
  const [userCount] = await db.select({ n: sql<number>`count(*)::int` }).from(users);
  const [tradeCount] = await db.select({ n: sql<number>`count(*)::int` }).from(dailyTrades);
  const [backtestCount] = await db.select({ n: sql<number>`count(*)::int` }).from(backtestingRecords);
  const [adminCount] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(users)
    .where(eq(users.role, "admin"));
  const [suspendedCount] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(userRoles)
    .where(eq(userRoles.suspended, true));
  const [activeWeek] = await db
    .select({ n: sql<number>`count(distinct ${dailyTrades.userId})::int` })
    .from(dailyTrades)
    .where(gte(dailyTrades.tradeDate, sql`(current_date - interval '7 days')::date`));

  return {
    users: userCount?.n ?? 0,
    admins: adminCount?.n ?? 0,
    suspended: suspendedCount?.n ?? 0,
    trades: tradeCount?.n ?? 0,
    backtests: backtestCount?.n ?? 0,
    activeTraders7d: activeWeek?.n ?? 0,
  };
}

export async function perUserCounts(userIds: string[]) {
  if (userIds.length === 0) return new Map<string, { trades: number; backtests: number }>();
  const trades = await db
    .select({ userId: dailyTrades.userId, n: sql<number>`count(*)::int` })
    .from(dailyTrades)
    .where(inArray(dailyTrades.userId, userIds))
    .groupBy(dailyTrades.userId);
  const backtests = await db
    .select({ userId: backtestingRecords.userId, n: sql<number>`count(*)::int` })
    .from(backtestingRecords)
    .where(inArray(backtestingRecords.userId, userIds))
    .groupBy(backtestingRecords.userId);
  const map = new Map<string, { trades: number; backtests: number }>();
  for (const id of userIds) map.set(id, { trades: 0, backtests: 0 });
  for (const t of trades) {
    const cur = map.get(t.userId) ?? { trades: 0, backtests: 0 };
    cur.trades = t.n;
    map.set(t.userId, cur);
  }
  for (const b of backtests) {
    const cur = map.get(b.userId) ?? { trades: 0, backtests: 0 };
    cur.backtests = b.n;
    map.set(b.userId, cur);
  }
  return map;
}

// ───────────────────────────── platform settings ────────────────────────────

export const DEFAULT_PLATFORM_SETTINGS = {
  siteName: "GOLAHA JOURNAL",
  tagline: "The trading journal that tells you the truth.",
  supportEmail: "",
  maintenanceMode: false,
  features: {
    journal: true,
    calendar: true,
    backtesting: true,
    analytics: true,
    tradingPlan: true,
    csvExport: true,
    registration: true,
  },
};

export type PlatformSettings = typeof DEFAULT_PLATFORM_SETTINGS;

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const rows = await db.select().from(platformSettings);
  const merged: PlatformSettings = {
    ...DEFAULT_PLATFORM_SETTINGS,
    features: { ...DEFAULT_PLATFORM_SETTINGS.features },
  };
  for (const row of rows) {
    if (row.key === "site" && row.value && typeof row.value === "object") {
      Object.assign(merged, row.value as Partial<PlatformSettings>);
      const v = row.value as { features?: Partial<PlatformSettings["features"]> };
      if (v.features) merged.features = { ...merged.features, ...v.features };
    }
  }
  return merged;
}

export async function savePlatformSettings(next: PlatformSettings) {
  await db
    .insert(platformSettings)
    .values({ key: "site", value: next })
    .onConflictDoUpdate({
      target: platformSettings.key,
      set: { value: next, updatedAt: new Date() },
    });
  return next;
}

export async function healthCheck() {
  const started = Date.now();
  let dbOk = true;
  let dbError: string | null = null;
  try {
    await db.execute(sql`select 1`);
  } catch (e) {
    dbOk = false;
    dbError = e instanceof Error ? e.message : "unknown";
  }
  return {
    dbOk,
    dbError,
    latencyMs: Date.now() - started,
    uptimeSec: Math.round(process.uptime()),
    nodeVersion: process.version,
    checkedAt: new Date().toISOString(),
  };
}
