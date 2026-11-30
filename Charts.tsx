import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatMoney, shortDate } from "@shared/journal";

const AXIS = { stroke: "var(--muted-foreground)", fontSize: 11 };
const GRID = "var(--grid)";

function tooltipStyle() {
  return {
    contentStyle: {
      background: "var(--popover)",
      border: "1px solid var(--border)",
      borderRadius: 10,
      fontSize: 12,
      color: "var(--popover-foreground)",
      boxShadow: "0 8px 30px -12px rgba(0,0,0,.5)",
    },
    labelStyle: { color: "var(--muted-foreground)", fontSize: 11, marginBottom: 2 },
    itemStyle: { color: "var(--popover-foreground)", fontSize: 12 },
  };
}

/** Line chart — performance over time (cumulative P&L). */
export function PerformanceLineChart({
  data,
  currency,
}: {
  data: { date: string; cumulative: number }[];
  currency: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="perfFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--profit)" stopOpacity={0.28} />
            <stop offset="100%" stopColor="var(--profit)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} axisLine={false} tickLine={false} minTickGap={24} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} width={64} tickFormatter={(v) => formatMoney(Number(v), currency)} />
        <Tooltip {...tooltipStyle()} formatter={(v) => formatMoney(Number(v), currency)} labelFormatter={(l) => shortDate(String(l))} />
        <Area type="monotone" dataKey="cumulative" stroke="var(--profit)" strokeWidth={1.8} fill="url(#perfFill)" name="Cumulative P&L" isAnimationActive={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Bar chart — daily profit and loss, green above zero, red below. */
export function DailyPnlBarChart({
  data,
  currency,
}: {
  data: { date: string; pnl: number }[];
  currency: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} axisLine={false} tickLine={false} minTickGap={20} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} width={64} tickFormatter={(v) => formatMoney(Number(v), currency)} />
        <Tooltip {...tooltipStyle()} formatter={(v) => formatMoney(Number(v), currency)} labelFormatter={(l) => shortDate(String(l))} />
        <Bar dataKey="pnl" name="Daily P&L" radius={[3, 3, 0, 0]} maxBarSize={26} isAnimationActive={false}>
          {data.map((d) => (
            <Cell key={d.date} fill={d.pnl >= 0 ? "var(--profit)" : "var(--loss)"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Donut — winning vs losing trades. */
export function WinLossDonut({
  wins,
  losses,
  breakeven = 0,
  centerLabel,
}: {
  wins: number;
  losses: number;
  breakeven?: number;
  centerLabel?: string;
}) {
  const data = [
    { name: "Wins", value: wins, fill: "var(--profit)" },
    { name: "Losses", value: losses, fill: "var(--loss)" },
    ...(breakeven > 0 ? [{ name: "Breakeven", value: breakeven, fill: "var(--warn)" }] : []),
  ].filter((d) => d.value > 0);

  const total = wins + losses + breakeven;

  if (total === 0) {
    return (
      <div className="flex h-[260px] items-center justify-center text-xs text-muted-foreground">
        No closed trades in this range yet.
      </div>
    );
  }

  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={260}>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" innerRadius={62} outerRadius={92} paddingAngle={2} stroke="none" isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.name} fill={d.fill} />
            ))}
          </Pie>
          <Tooltip {...tooltipStyle()} />
          <Legend
            verticalAlign="bottom"
            iconType="circle"
            iconSize={8}
            formatter={(v) => <span style={{ color: "var(--muted-foreground)", fontSize: 11 }}>{v}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-x-0 top-[92px] text-center">
        <p className="num text-lg font-semibold">{centerLabel ?? total}</p>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Trades</p>
      </div>
    </div>
  );
}

/** Horizontal bars — comparison by instrument. */
export function PairBarChart({
  data,
  valueKey = "winRate",
  valueLabel = "Win rate",
  suffix = "%",
}: {
  data: { pair: string; [k: string]: string | number }[];
  valueKey?: string;
  valueLabel?: string;
  suffix?: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(200, data.length * 38 + 40)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 44, left: 8, bottom: 4 }} barCategoryGap="22%">
        <CartesianGrid stroke={GRID} horizontal={false} />
        <XAxis
          type="number"
          domain={[0, 100]}
          ticks={[0, 25, 50, 75, 100]}
          tick={AXIS}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => `${v}${suffix}`}
        />
        <YAxis type="category" dataKey="pair" tick={AXIS} axisLine={false} tickLine={false} width={76} />
        <Tooltip
          {...tooltipStyle()}
          cursor={{ fill: "var(--secondary)", opacity: 0.4 }}
          formatter={(v) => `${Number(v).toFixed(1)}${suffix}`}
        />
        <Bar dataKey={valueKey} name={valueLabel} fill="var(--profit)" radius={[0, 3, 3, 0]} maxBarSize={22} minPointSize={2} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Line chart — daily win rate. */
export function WinRateLineChart({ data }: { data: { date: string; winRate: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} axisLine={false} tickLine={false} minTickGap={20} />
        <YAxis domain={[0, 100]} tick={AXIS} axisLine={false} tickLine={false} width={40} tickFormatter={(v) => `${v}%`} />
        <Tooltip {...tooltipStyle()} formatter={(v) => `${Number(v).toFixed(1)}%`} labelFormatter={(l) => shortDate(String(l))} />
        <Line type="monotone" dataKey="winRate" name="Win rate" stroke="var(--profit)" strokeWidth={1.8} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Bar chart — number of trades per day. */
export function TradeCountBarChart({ data }: { data: { date: string; trades: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} axisLine={false} tickLine={false} minTickGap={20} />
        <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} width={32} />
        <Tooltip {...tooltipStyle()} labelFormatter={(l) => shortDate(String(l))} />
        <Bar dataKey="trades" name="Trades" fill="var(--muted-foreground)" radius={[3, 3, 0, 0]} maxBarSize={24} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Grouped bars — wins vs losses per day. */
export function WinLossBarChart({ data }: { data: { date: string; wins: number; losses: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="date" tickFormatter={shortDate} tick={AXIS} axisLine={false} tickLine={false} minTickGap={20} />
        <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} width={32} />
        <Tooltip {...tooltipStyle()} labelFormatter={(l) => shortDate(String(l))} />
        <Legend iconType="circle" iconSize={8} formatter={(v) => <span style={{ color: "var(--muted-foreground)", fontSize: 11 }}>{v}</span>} />
        <Bar dataKey="wins" name="Wins" fill="var(--profit)" radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
        <Bar dataKey="losses" name="Losses" fill="var(--loss)" radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Bars — performance by trading session. */
export function SessionBarChart({
  data,
  currency,
}: {
  data: { session: string; pnl: number; trades: number }[];
  currency: string;
}) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="session" tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} width={64} tickFormatter={(v) => formatMoney(Number(v), currency)} />
        <Tooltip {...tooltipStyle()} formatter={(v) => formatMoney(Number(v), currency)} />
        <Bar dataKey="pnl" name="Net P&L" radius={[3, 3, 0, 0]} maxBarSize={40} isAnimationActive={false}>
          {data.map((d) => (
            <Cell key={d.session} fill={d.pnl >= 0 ? "var(--profit)" : "var(--loss)"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Bars — risk-to-reward distribution (backtesting). */
export function RrDistributionChart({ data }: { data: { rr: string; total: number; wins: number; losses: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="rr" tick={AXIS} axisLine={false} tickLine={false} interval={0} minTickGap={0} />
        <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} width={32} />
        <Tooltip {...tooltipStyle()} />
        <Legend iconType="circle" iconSize={8} formatter={(v) => <span style={{ color: "var(--muted-foreground)", fontSize: 11 }}>{v}</span>} />
        <Bar dataKey="wins" name="Wins" stackId="a" fill="var(--profit)" maxBarSize={44} isAnimationActive={false} />
        <Bar dataKey="losses" name="Losses" stackId="a" fill="var(--loss)" radius={[3, 3, 0, 0]} maxBarSize={44} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
