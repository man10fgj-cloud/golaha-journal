// ── AGENT-OWNED: tRPC API surface ────────────────────────────────────────────
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { compare, hash as bcryptHash } from "bcryptjs";
import { router, publicProcedure, protectedProcedure } from "./_core/trpc";
import { authProvider, registerLocalUser, AuthError, EmailTakenError } from "./_core/auth";
import { storageCommit, storageDeleteOwned, storageListByOwner, storagePutUrl, StorageError } from "./_core/storage";
import * as q from "./db";
import { computeDailyStats, computeBacktestStats, rrToValue } from "../shared/journal";

// ────────────────────────────── access control ──────────────────────────────

/**
 * Every authenticated business call goes through here. It re-reads the account
 * status and role from the DATABASE on every request, so:
 *   - a suspended account is refused immediately, even with a valid cookie;
 *   - a role change takes effect on the next call (no stale session rights).
 */
const activeUser = protectedProcedure.use(async ({ ctx, next }) => {
  const roleRow = await q.ensureRoleRow(ctx.user.id);
  if (roleRow?.suspended) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "This account has been suspended. Contact the administrator.",
    });
  }
  return next({ ctx: { ...ctx, user: ctx.user, dbRole: roleRow?.role ?? "user" } });
});

/** Admin-only. Role is read from the database, never trusted from the cookie. */
const adminOnly = activeUser.use(({ ctx, next }) => {
  if (ctx.dbRole !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Administrator access required." });
  }
  return next({ ctx });
});

// ────────────────────────────────── auth ────────────────────────────────────

const authRouter = router({
  me: publicProcedure.query(async ({ ctx }) => {
    if (!ctx.user) return null;
    const roleRow = await q.getRoleRow(ctx.user.id);
    if (roleRow?.suspended) return null; // suspended users are treated as signed out
    const createdAt = await q.getUserCreatedAt(ctx.user.id);
    return {
      ...ctx.user,
      role: (roleRow?.role ?? ctx.user.role) as "user" | "admin",
      createdAt,
    };
  }),

  signup: publicProcedure
    .input(
      z.object({
        email: z.string().email(),
        password: z.string().min(8, "Password must be at least 8 characters."),
        name: z.string().max(80).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const settings = await q.getPlatformSettings();
      if (!settings.features.registration) {
        throw new TRPCError({ code: "FORBIDDEN", message: "New registrations are currently closed." });
      }
      try {
        const user = await registerLocalUser(input.email, input.password, input.name);
        await q.ensureRoleRow(user.id);
        await q.getSettings(user.id);
        await q.writeAudit({
          actorId: user.id,
          actorEmail: user.email,
          action: "account.signup",
          targetType: "user",
          targetId: user.id,
        });
        await authProvider().login(ctx.c, input.email, input.password);
        return user;
      } catch (e: unknown) {
        if (e instanceof EmailTakenError) throw new TRPCError({ code: "CONFLICT", message: e.message });
        throw e;
      }
    }),

  login: publicProcedure
    .input(z.object({ email: z.string().email(), password: z.string() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const user = await authProvider().login(ctx.c, input.email, input.password);
        const roleRow = await q.ensureRoleRow(user.id);
        if (roleRow?.suspended) {
          await authProvider().logout(ctx.c);
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "This account has been suspended. Contact the administrator.",
          });
        }
        await q.touchLastSeen(user.id);
        await q.getSettings(user.id);
        return user;
      } catch (e) {
        if (e instanceof TRPCError) throw e;
        if (e instanceof AuthError) throw new TRPCError({ code: "UNAUTHORIZED", message: e.message });
        throw e;
      }
    }),

  logout: publicProcedure.mutation(async ({ ctx }) => {
    await authProvider().logout(ctx.c);
    return { ok: true };
  }),
});

// ──────────────────────────── profile / settings ────────────────────────────

const settingsRouter = router({
  get: activeUser.query(({ ctx }) => q.getSettings(ctx.user.id)),

  save: activeUser
    .input(
      z.object({
        currency: z.string().max(8).optional(),
        maxDailyRiskPct: z.number().min(0).max(100).optional(),
        riskPerTradePct: z.number().min(0).max(100).optional(),
        maxDailyTrades: z.number().int().min(0).max(100).optional(),
        dailyLossLimit: z.number().min(0).max(1e12).optional(),
        weeklyObjective: z.string().max(200).optional(),
        theme: z.enum(["dark", "light"]).optional(),
      }),
    )
    .mutation(({ ctx, input }) => q.updateSettings(ctx.user.id, input)),
});

const profileRouter = router({
  update: activeUser
    .input(z.object({ name: z.string().max(80).nullable().optional(), email: z.string().email().optional() }))
    .mutation(async ({ ctx, input }) => {
      try {
        const row = await q.updateProfile(ctx.user.id, input);
        await q.writeAudit({
          actorId: ctx.user.id,
          actorEmail: ctx.user.email,
          action: "account.profile_updated",
          targetType: "user",
          targetId: ctx.user.id,
        });
        return row;
      } catch (e) {
        if (e instanceof Error && /unique|duplicate/i.test(e.message)) {
          throw new TRPCError({ code: "CONFLICT", message: "That email is already in use." });
        }
        throw e;
      }
    }),

  changePassword: activeUser
    .input(
      z.object({
        currentPassword: z.string().min(1, "Enter your current password."),
        newPassword: z.string().min(8, "New password must be at least 8 characters."),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const current = await q.getPasswordHash(ctx.user.id);
      if (!current) throw new TRPCError({ code: "BAD_REQUEST", message: "This account has no password set." });
      const ok = await compare(input.currentPassword, current);
      if (!ok) throw new TRPCError({ code: "UNAUTHORIZED", message: "Current password is incorrect." });
      await q.setPasswordHash(ctx.user.id, await bcryptHash(input.newPassword, 10));
      await q.writeAudit({
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
        action: "account.password_changed",
        targetType: "user",
        targetId: ctx.user.id,
      });
      return { ok: true };
    }),
});

// ─────────────────────────────── daily trades ───────────────────────────────

const tradeInput = z.object({
  tradeDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD date."),
  pair: z.string().min(1, "Instrument is required.").max(24),
  direction: z.enum(["buy", "sell"]),
  entryPrice: z.number().nullable().optional(),
  stopLoss: z.number().nullable().optional(),
  takeProfit: z.number().nullable().optional(),
  lotSize: z.number().nullable().optional(),
  riskPct: z.number().min(0).max(100).nullable().optional(),
  rrRatio: z.number().min(0).max(1000).nullable().optional(),
  session: z.enum(["london", "newyork", "tokyo", "sydney", "other"]),
  result: z.enum(["win", "loss", "breakeven", "open"]),
  pnl: z.number().min(-1e12).max(1e12).optional(),
  screenshotUrl: z.string().max(500).nullable().optional(),
  notes: z.string().max(5000).nullable().optional(),
  rulesFollowed: z.boolean().optional(),
});

const tradesRouter = router({
  list: activeUser
    .input(
      z
        .object({
          from: z.string().optional(),
          to: z.string().optional(),
          result: z.string().optional(),
          pair: z.string().optional(),
        })
        .optional(),
    )
    .query(({ ctx, input }) => q.listTrades(ctx.user.id, input ?? {})),

  create: activeUser.input(tradeInput).mutation(({ ctx, input }) => q.createTrade(ctx.user.id, input)),

  update: activeUser
    .input(z.object({ id: z.string().uuid() }).merge(tradeInput.partial()))
    .mutation(async ({ ctx, input }) => {
      const { id, ...patch } = input;
      const row = await q.updateTrade(ctx.user.id, id, patch);
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Trade not found." });
      return row;
    }),

  remove: activeUser.input(z.object({ id: z.string().uuid() })).mutation(async ({ ctx, input }) => {
    const ok = await q.deleteTrade(ctx.user.id, input.id);
    if (!ok) throw new TRPCError({ code: "NOT_FOUND", message: "Trade not found." });
    return { ok: true };
  }),

  /** Server-computed statistics — the same pure functions the client uses. */
  stats: activeUser
    .input(z.object({ from: z.string().optional(), to: z.string().optional() }).optional())
    .query(async ({ ctx, input }) => {
      const rows = await q.listTrades(ctx.user.id, input ?? {});
      return computeDailyStats(rows);
    }),
});

// ─────────────────────────────── backtesting ────────────────────────────────

const backtestInput = z.object({
  pair: z.string().min(1, "Instrument is required.").max(24),
  result: z.enum(["win", "loss"]),
  rrRatio: z.enum(["1:1", "1:2", "1:3", "1:4", "1:5"]),
  slAmount: z.number().min(0).max(1e12).nullable().optional(),
  tpAmount: z.number().min(0).max(1e12).nullable().optional(),
});

const backtestsRouter = router({
  list: activeUser
    .input(z.object({ pair: z.string().optional(), result: z.string().optional() }).optional())
    .query(({ ctx, input }) => q.listBacktests(ctx.user.id, input ?? {})),

  create: activeUser.input(backtestInput).mutation(({ ctx, input }) =>
    q.createBacktest(ctx.user.id, {
      ...input,
      slAmount: input.slAmount ?? 0,
      tpAmount: input.tpAmount ?? 0,
      rrValue: rrToValue(input.rrRatio),
    }),
  ),

  update: activeUser
    .input(z.object({ id: z.string().uuid() }).merge(backtestInput))
    .mutation(async ({ ctx, input }) => {
      const { id, ...rest } = input;
      const row = await q.updateBacktest(ctx.user.id, id, {
        ...rest,
        slAmount: rest.slAmount ?? 0,
        tpAmount: rest.tpAmount ?? 0,
        rrValue: rrToValue(rest.rrRatio),
      });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Backtest not found." });
      return row;
    }),

  remove: activeUser.input(z.object({ id: z.string().uuid() })).mutation(async ({ ctx, input }) => {
    const ok = await q.deleteBacktest(ctx.user.id, input.id);
    if (!ok) throw new TRPCError({ code: "NOT_FOUND", message: "Backtest not found." });
    return { ok: true };
  }),

  stats: activeUser.query(async ({ ctx }) => {
    const rows = await q.listBacktests(ctx.user.id);
    return computeBacktestStats(rows);
  }),
});

// ─────────────────────────────── trading plan ───────────────────────────────

const planRouter = router({
  get: activeUser.query(({ ctx }) => q.getCurrentPlan(ctx.user.id)),

  save: activeUser
    .input(
      z.object({
        objectives: z.string().max(4000).nullable().optional(),
        expectedPairs: z.string().max(500).nullable().optional(),
        session: z.string().max(40).nullable().optional(),
        riskLimit: z.string().max(1000).nullable().optional(),
        checklist: z.array(z.object({ text: z.string().max(200), done: z.boolean() })).max(50).optional(),
        weekPlan: z.record(z.string(), z.string().max(2000)).optional(),
      }),
    )
    .mutation(({ ctx, input }) => q.saveCurrentPlan(ctx.user.id, input)),
});

const rulesRouter = router({
  list: activeUser.query(({ ctx }) => q.listRules(ctx.user.id)),

  create: activeUser
    .input(z.object({ text: z.string().min(1, "Write the rule first.").max(300) }))
    .mutation(({ ctx, input }) => q.createRule(ctx.user.id, { title: input.text })),

  update: activeUser
    .input(
      z.object({
        id: z.string().uuid(),
        text: z.string().min(1).max(300).optional(),
        active: z.boolean().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { id, text, active } = input;
      const row = await q.updateRule(ctx.user.id, id, {
        ...(text !== undefined ? { title: text } : {}),
        ...(active !== undefined ? { active } : {}),
      });
      if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Rule not found." });
      return row;
    }),

  remove: activeUser.input(z.object({ id: z.string().uuid() })).mutation(async ({ ctx, input }) => {
    const ok = await q.deleteRule(ctx.user.id, input.id);
    if (!ok) throw new TRPCError({ code: "NOT_FOUND", message: "Rule not found." });
    return { ok: true };
  }),
});

// ────────────────────────────────── files ───────────────────────────────────

export function sanitizeBasename(name: string): string {
  const last = name.split(/[/\\]/).pop() ?? "";
  const dot = last.lastIndexOf(".");
  const rawStem = dot > 0 ? last.slice(0, dot) : last;
  const rawExt = dot > 0 ? last.slice(dot + 1) : "";
  const stem = rawStem.replace(/[^A-Za-z0-9._-]/g, "").replace(/^\.+/, "") || "upload";
  const ext = rawExt.replace(/[^A-Za-z0-9]/g, "").slice(0, 10);
  return ext ? `${stem}.${ext}` : stem;
}

const filesRouter = router({
  uploadUrl: activeUser
    .input(z.object({ name: z.string().min(1), contentType: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const key = `${crypto.randomUUID()}-${sanitizeBasename(input.name)}`;
      try {
        const { uploadUrl, publicPath } = await storagePutUrl(key, input.contentType, {
          ownerId: ctx.user.id,
        });
        return { key, uploadUrl, publicPath };
      } catch (e) {
        if (e instanceof StorageError && e.code === "failed") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "That file type is not accepted. Use PNG, JPEG, WebP, GIF or AVIF.",
          });
        }
        throw e;
      }
    }),

  commit: activeUser
    .input(z.object({ key: z.string().min(1), name: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      try {
        return await storageCommit(input.key, { ownerId: ctx.user.id, name: input.name });
      } catch (e) {
        if (e instanceof StorageError && e.code === "not_found") {
          throw new TRPCError({ code: "NOT_FOUND", message: "Upload not found — did the upload finish?" });
        }
        if (e instanceof StorageError && e.code === "forbidden") {
          throw new TRPCError({ code: "FORBIDDEN", message: "That file belongs to another user." });
        }
        throw e;
      }
    }),

  list: activeUser.query(({ ctx }) => storageListByOwner(ctx.user.id)),

  remove: activeUser.input(z.object({ key: z.string().min(1) })).mutation(async ({ ctx, input }) => {
    try {
      return await storageDeleteOwned(ctx.user.id, input.key);
    } catch (e) {
      if (e instanceof StorageError && e.code === "forbidden") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Malformed file key." });
      }
      throw e;
    }
  }),
});

// ──────────────────────────────── public site ───────────────────────────────

const siteRouter = router({
  settings: publicProcedure.query(async () => {
    const s = await q.getPlatformSettings();
    return {
      appName: s.siteName,
      tagline: s.tagline,
      supportEmail: s.supportEmail,
      maintenanceMode: s.maintenanceMode,
      features: s.features,
    };
  }),
});

// ────────────────────────────────── admin ───────────────────────────────────

const adminRouter = router({
  overview: adminOnly.query(async () => {
    const s = await q.platformStats();
    const audit = await q.countAudit();
    return {
      totalUsers: s.users,
      activeUsers: s.users - s.suspended,
      suspendedUsers: s.suspended,
      totalTrades: s.trades,
      totalBacktests: s.backtests,
      auditEvents: audit,
    };
  }),

  users: adminOnly
    .input(z.object({ q: z.string().max(120).optional() }).optional())
    .query(async ({ input }) => {
      const rows = await q.listUsersForAdmin(input?.q?.trim() || undefined);
      const counts = await q.perUserCounts(rows.map((r) => r.id));
      return rows.map((r) => {
        const c = counts.get(r.id) ?? { trades: 0, backtests: 0 };
        return {
          id: r.id,
          email: r.email,
          name: r.name,
          role: r.role as "user" | "admin",
          status: r.suspended ? "suspended" : "active",
          tradeCount: c.trades,
          backtestCount: c.backtests,
          createdAt: r.createdAt,
        };
      });
    }),

  logs: adminOnly.query(async () => {
    const rows = await q.listAudit(200);
    return rows.map((r) => ({
      id: r.id,
      createdAt: r.createdAt,
      action: r.action,
      actorEmail: r.actorEmail,
      targetEmail: r.targetId,
      detail: r.meta ? JSON.stringify(r.meta) : null,
    }));
  }),

  setStatus: adminOnly
    .input(z.object({ id: z.string().uuid(), status: z.enum(["active", "suspended"]) }))
    .mutation(async ({ ctx, input }) => {
      if (input.id === ctx.user.id) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "You cannot suspend your own account." });
      }
      const row = await q.setSuspended(input.id, input.status === "suspended");
      await q.writeAudit({
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
        action: input.status === "suspended" ? "admin.user_suspended" : "admin.user_reactivated",
        targetType: "user",
        targetId: input.id,
      });
      return row;
    }),

  setRole: adminOnly
    .input(z.object({ id: z.string().uuid(), role: z.enum(["user", "admin"]) }))
    .mutation(async ({ ctx, input }) => {
      if (input.id === ctx.user.id) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "You cannot change your own role." });
      }
      const row = await q.setRole(input.id, input.role);
      await q.writeAudit({
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
        action: input.role === "admin" ? "admin.role_granted" : "admin.role_revoked",
        targetType: "user",
        targetId: input.id,
      });
      return row;
    }),

  deleteUser: adminOnly
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      if (input.id === ctx.user.id) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "You cannot delete your own account." });
      }
      const ok = await q.deleteUserAccount(input.id);
      if (!ok) throw new TRPCError({ code: "NOT_FOUND", message: "User not found." });
      await q.writeAudit({
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
        action: "admin.user_deleted",
        targetType: "user",
        targetId: input.id,
      });
      return { ok: true };
    }),

  saveSite: adminOnly
    .input(
      z.object({
        appName: z.string().min(1).max(60),
        tagline: z.string().max(200),
        supportEmail: z.string().max(120),
        features: z.record(z.string(), z.boolean()),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const current = await q.getPlatformSettings();
      const saved = await q.savePlatformSettings({
        ...current,
        siteName: input.appName,
        tagline: input.tagline,
        supportEmail: input.supportEmail,
        features: { ...current.features, ...input.features },
      });
      await q.writeAudit({
        actorId: ctx.user.id,
        actorEmail: ctx.user.email,
        action: "admin.settings_updated",
        targetType: "platform_settings",
        targetId: "site",
        meta: { features: input.features },
      });
      return saved;
    }),
});

export const appRouter = router({
  auth: authRouter,
  settings: settingsRouter,
  profile: profileRouter,
  trades: tradesRouter,
  backtests: backtestsRouter,
  plan: planRouter,
  rules: rulesRouter,
  files: filesRouter,
  site: siteRouter,
  admin: adminRouter,
});

export type AppRouter = typeof appRouter;
