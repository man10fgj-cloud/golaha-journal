import {
  pgTable,
  uuid,
  text,
  timestamp,
  index,
  bigint,
  boolean,
  doublePrecision,
  date,
  integer,
  jsonb,
} from "drizzle-orm/pg-core";

// ─────────────────────────────────────────────────────────────────────────────
// SYSTEM TABLE — managed by the scaffold. The Agent MUST NOT redefine or drop
// the auth columns here; it only ADDS business tables below.
// ─────────────────────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"), // null for SSO-linked users (future)
  name: text("name"),
  role: text("role").notNull().default("user"), // 'user' | 'admin'
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// SYSTEM TABLE — managed by the scaffold, written by server/_core/storage.ts.
export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull().unique(),
    ownerId: uuid("owner_id").references(() => users.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    size: bigint("size", { mode: "number" }).notNull(),
    contentType: text("content_type"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("files_owner_idx").on(t.ownerId), index("files_created_idx").on(t.createdAt)],
);

// ─────────────────────────────────────────────────────────────────────────────
// BUSINESS TABLES — GOLAHA JOURNAL
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Role + account status. Admin rights live HERE (and in users.role), never in
 * code. There is no procedure that writes `role` — it is granted by SQL against
 * the database (see docs/admin-setup.md).
 */
export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("user"), // 'user' | 'admin'
    suspended: boolean("suspended").notNull().default(false),
    grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  },
  (t) => [index("user_roles_role_idx").on(t.role)],
);

/** Per-user preferences and risk-management configuration. */
export const userSettings = pgTable("user_settings", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  theme: text("theme").notNull().default("dark"), // 'dark' | 'light'
  timezone: text("timezone").notNull().default("UTC"),
  currency: text("currency").notNull().default("USD"),
  accountSize: doublePrecision("account_size").notNull().default(10000),
  defaultRiskPct: doublePrecision("default_risk_pct").notNull().default(1),
  maxDailyRiskPct: doublePrecision("max_daily_risk_pct").notNull().default(3),
  riskPerTradePct: doublePrecision("risk_per_trade_pct").notNull().default(1),
  maxDailyTrades: integer("max_daily_trades").notNull().default(3),
  dailyLossLimit: doublePrecision("daily_loss_limit").notNull().default(300),
  weeklyObjective: text("weekly_objective").notNull().default(""),
  weekStart: text("week_start").notNull().default("monday"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Daily trading journal — one row per trade. */
export const dailyTrades = pgTable(
  "daily_trades",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tradeDate: date("trade_date", { mode: "string" }).notNull(),
    pair: text("pair").notNull(),
    direction: text("direction").notNull().default("buy"), // 'buy' | 'sell'
    entryPrice: doublePrecision("entry_price"),
    stopLoss: doublePrecision("stop_loss"),
    takeProfit: doublePrecision("take_profit"),
    lotSize: doublePrecision("lot_size"),
    riskPct: doublePrecision("risk_pct"),
    rrRatio: doublePrecision("rr_ratio"),
    session: text("session").notNull().default("london"),
    result: text("result").notNull().default("open"), // 'win' | 'loss' | 'breakeven' | 'open'
    pnl: doublePrecision("pnl").notNull().default(0),
    screenshotUrl: text("screenshot_url"),
    notes: text("notes"),
    rulesFollowed: boolean("rules_followed").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("daily_trades_owner_date_idx").on(t.userId, t.tradeDate),
    index("daily_trades_owner_idx").on(t.userId),
  ],
);

/**
 * Backtesting journal — EXACTLY four categories: pair, result, risk-to-reward
 * ratio, and SL/TP amounts. Nothing else is stored here on purpose.
 */
export const backtestingRecords = pgTable(
  "backtesting_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    pair: text("pair").notNull(),
    result: text("result").notNull(), // 'win' | 'loss'
    rrRatio: text("rr_ratio").notNull(), // '1:1' … '1:5'
    rrValue: doublePrecision("rr_value").notNull().default(1),
    slAmount: doublePrecision("sl_amount").notNull().default(0),
    tpAmount: doublePrecision("tp_amount").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("backtests_owner_idx").on(t.userId)],
);

/** Daily and weekly trading plans. */
export const tradingPlans = pgTable(
  "trading_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planType: text("plan_type").notNull().default("daily"), // 'daily' | 'weekly'
    planDate: date("plan_date", { mode: "string" }),
    weekStart: date("week_start", { mode: "string" }),
    objectives: text("objectives"),
    expectedPairs: text("expected_pairs"),
    session: text("session"),
    riskLimits: text("risk_limits"),
    checklist: jsonb("checklist").$type<{ label: string; done: boolean }[]>().notNull().default([]),
    dayNotes: jsonb("day_notes").$type<Record<string, string>>().notNull().default({}),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("plans_owner_idx").on(t.userId, t.planType)],
);

/** User-authored trading rules. */
export const tradingRules = pgTable(
  "trading_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    body: text("body"),
    active: boolean("active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("rules_owner_idx").on(t.userId)],
);

/** Audit trail for administrative and security-relevant actions. */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorEmail: text("actor_email"),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    meta: jsonb("meta").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_created_idx").on(t.createdAt)],
);

/** Platform-wide settings: branding, feature flags, maintenance mode. */
export const platformSettings = pgTable("platform_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
