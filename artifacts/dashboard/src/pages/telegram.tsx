import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import ReactApexChart from "react-apexcharts";
import {
  RefreshCw, MessageSquare, Clock, Users, TrendingUp,
  Wifi, WifiOff, AlertCircle, Send, Activity, Reply, Smile, Frown,
} from "lucide-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
const API = `${BASE}/api/tg`;
const SOCKET_URL = window.location.origin;
const AUTO_REFRESH_MS = 20_000;

function sentimentColor(s: string) {
  if (s === "positive") return "text-green-400";
  if (s === "negative") return "text-red-400";
  return "text-gray-400";
}
function sentimentBg(s: string) {
  if (s === "positive") return "bg-green-500/10 border-green-500/30";
  if (s === "negative") return "bg-red-500/10 border-red-500/30";
  return "bg-gray-500/5 border-gray-700/40";
}
function sentimentLabel(s: string) {
  if (s === "positive") return "Позитив";
  if (s === "negative") return "Негатив";
  return "Нейтраль";
}
function fmtMin(m: number | null | undefined) {
  if (m == null) return "—";
  if (m < 1) return `${Math.round(m * 60)} сек`;
  if (m < 60) return `${m.toFixed(1)} мин`;
  if (m < 1440) return `${(m / 60).toFixed(1)} ч`;
  return `${(m / 1440).toFixed(1)} дн`;
}

interface Stats {
  totalMessages: number;
  todayMessages: number;
  activeUsers24h: number;
  sla: { avgMinutes: number | null; minMinutes: number | null; maxMinutes: number | null };
  sentiment: { index: number; positive: number; negative: number; neutral: number };
}
interface TgMessage {
  id: number;
  senderName: string;
  text: string;
  date: string;
  sentiment: string;
  sentimentScore: number;
  isReply: boolean;
  slaMinutes: number | null;
}
interface SentimentChart {
  hours: string[];
  positive: number[];
  negative: number[];
  neutral: number[];
}
interface SlaRow { name: string; avgMinutes: number; count: number; }
interface DailyRow {
  day: string; total: number; positive: number; negative: number; neutral: number;
  replies: number; avgSla: number | null; moodIndex: number;
}
interface HeatmapData { weekdays: string[]; hours: number[]; matrix: number[][]; }
interface TopAuthor {
  name: string; senderId: string | null; total: number;
  positive: number; negative: number; replies: number; avgSla: number | null;
}
interface SlaBucket { bucket: string; count: number; }
interface ResponseRateRow { day: string; rate: number; replies: number; total: number; }
interface WeekdaySla { name: string; avgMinutes: number; medianMinutes: number; count: number; }

const chartTheme = {
  bg: "transparent" as const,
  grid: "#1f2937",
  axis: "#94a3b8",
  legend: "#cbd5e1",
};

export default function TelegramPage() {
  const [groupId, setGroupId] = useState(() => localStorage.getItem("tg_group_id") ?? "");
  const [groupIdInput, setGroupIdInput] = useState(groupId);
  const [groups, setGroups] = useState<Array<{ groupId: string; title: string | null; count: number; lastDate: string }>>([]);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [rangeDays, setRangeDays] = useState(14);

  const [stats, setStats] = useState<Stats | null>(null);
  const [messages, setMessages] = useState<TgMessage[]>([]);
  const [sentimentChart, setSentimentChart] = useState<SentimentChart | null>(null);
  const [slaChart, setSlaChart] = useState<SlaRow[]>([]);
  const [daily, setDaily] = useState<DailyRow[]>([]);
  const [heatmap, setHeatmap] = useState<HeatmapData | null>(null);
  const [topAuthors, setTopAuthors] = useState<TopAuthor[]>([]);
  const [slaBuckets, setSlaBuckets] = useState<SlaBucket[]>([]);
  const [responseRate, setResponseRate] = useState<ResponseRateRow[]>([]);
  const [weekdaySla, setWeekdaySla] = useState<WeekdaySla[]>([]);

  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const [now, setNow] = useState(() => new Date());

  const socketRef = useRef<Socket | null>(null);
  const liveRef = useRef<HTMLDivElement>(null);

  // Live socket
  useEffect(() => {
    const socket = io(SOCKET_URL, {
      path: "/api/tg/socket.io",
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;
    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));
    socket.on("new_message", (msg: TgMessage) => {
      setMessages((prev) => [msg, ...prev].slice(0, 80));
    });
    return () => { socket.disconnect(); };
  }, []);

  // Tick clock every second so "X сек назад" stays fresh
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const fetchAll = useCallback(async (silent = false) => {
    if (!groupId) return;
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const q = `groupId=${encodeURIComponent(groupId)}`;
      const qd = `${q}&days=${rangeDays}`;
      const [statsRes, msgRes, sentRes, slaRes, dailyRes, heatRes, topRes, bucketRes, rateRes, wkSlaRes] = await Promise.all([
        fetch(`${API}/stats?${q}`),
        fetch(`${API}/messages?${q}&limit=80`),
        fetch(`${API}/sentiment-chart?${q}`),
        fetch(`${API}/sla-chart?${q}`),
        fetch(`${API}/daily?${qd}`),
        fetch(`${API}/heatmap?${qd}`),
        fetch(`${API}/top-authors?${qd}`),
        fetch(`${API}/sla-buckets?${qd}`),
        fetch(`${API}/response-rate?${qd}`),
        fetch(`${API}/sla-by-weekday?${qd}`),
      ]);
      if (!statsRes.ok) throw new Error(`Stats error: ${statsRes.status}`);
      setStats(await statsRes.json());
      setMessages(await msgRes.json());
      setSentimentChart(await sentRes.json());
      setSlaChart(await slaRes.json());
      setDaily(await dailyRes.json());
      setHeatmap(await heatRes.json());
      setTopAuthors(await topRes.json());
      setSlaBuckets(await bucketRes.json());
      setResponseRate(await rateRes.json());
      setWeekdaySla(await wkSlaRes.json());
      setLastUpdate(new Date());
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [groupId, rangeDays]);

  useEffect(() => { if (groupId) fetchAll(false); }, [groupId, rangeDays, fetchAll]);

  // Auto-refresh polling
  useEffect(() => {
    if (!groupId || !autoRefresh) return;
    const t = setInterval(() => fetchAll(true), AUTO_REFRESH_MS);
    return () => clearInterval(t);
  }, [groupId, autoRefresh, fetchAll]);

  // Re-fetch on socket new message (debounced)
  useEffect(() => {
    if (!groupId) return;
    const s = socketRef.current;
    if (!s) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const handler = () => {
      if (timer) return;
      timer = setTimeout(() => { timer = null; fetchAll(true); }, 3000);
    };
    s.on("new_message", handler);
    return () => { s.off("new_message", handler); if (timer) clearTimeout(timer); };
  }, [groupId, fetchAll]);

  async function handleSync() {
    if (!groupId || syncing) return;
    setSyncing(true); setError(null);
    try {
      const res = await fetch(`${API}/sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ groupId, limit: 1000 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Sync failed");
      setLastSync(new Date());
      await fetchAll(false);
    } catch (e: any) { setError(e.message); }
    finally { setSyncing(false); }
  }

  function handleApplyGroup() {
    const val = groupIdInput.trim();
    if (!val) return;
    localStorage.setItem("tg_group_id", val);
    setGroupId(val);
  }

  // Auto-fetch available groups on mount and auto-select the most recent one
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API}/groups`);
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled) return;
        setGroups(data);
        if (!groupId && data.length > 0) {
          const first = data[0].groupId;
          localStorage.setItem("tg_group_id", first);
          setGroupId(first);
          setGroupIdInput(first);
        }
      } catch {}
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sentimentIndexPercent = stats ? Math.round(((stats.sentiment.index + 1) / 2) * 100) : 50;
  const replyRateOverall = useMemo(() => {
    const totalReplies = daily.reduce((s, r) => s + r.replies, 0);
    const totalMsgs = daily.reduce((s, r) => s + r.total, 0);
    return totalMsgs > 0 ? Math.round((totalReplies / totalMsgs) * 100) : 0;
  }, [daily]);

  const lastUpdateLabel = useMemo(() => {
    if (!lastUpdate) return "—";
    const sec = Math.max(0, Math.round((now.getTime() - lastUpdate.getTime()) / 1000));
    if (sec < 5) return "только что";
    if (sec < 60) return `${sec} сек назад`;
    const min = Math.round(sec / 60);
    return `${min} мин назад`;
  }, [now, lastUpdate]);

  // Charts
  const sentimentHourly = sentimentChart && sentimentChart.hours.length > 0 ? {
    series: [
      { name: "Позитив", data: sentimentChart.positive },
      { name: "Нейтраль", data: sentimentChart.neutral },
      { name: "Негатив", data: sentimentChart.negative },
    ],
    options: {
      chart: { type: "area" as const, background: chartTheme.bg, toolbar: { show: false }, stacked: true, animations: { enabled: false } },
      stroke: { curve: "smooth" as const, width: 2 },
      colors: ["#22c55e", "#94a3b8", "#ef4444"],
      fill: { type: "gradient", gradient: { opacityFrom: 0.45, opacityTo: 0.05 } },
      xaxis: { categories: sentimentChart.hours, labels: { style: { colors: chartTheme.axis } } },
      yaxis: { labels: { style: { colors: chartTheme.axis } } },
      legend: { labels: { colors: chartTheme.legend } },
      tooltip: { theme: "dark" },
      grid: { borderColor: chartTheme.grid },
      dataLabels: { enabled: false },
    },
  } : null;

  const slaPerAuthor = slaChart.length > 0 ? {
    series: [{ name: "Ср. время (мин)", data: slaChart.map((r) => r.avgMinutes) }],
    options: {
      chart: { type: "bar" as const, background: chartTheme.bg, toolbar: { show: false } },
      colors: ["#7c3aed"],
      xaxis: { categories: slaChart.map((r) => r.name), labels: { style: { colors: chartTheme.axis }, rotate: -25 } },
      yaxis: { labels: { style: { colors: chartTheme.axis } } },
      plotOptions: { bar: { borderRadius: 6, columnWidth: "55%" } },
      tooltip: { theme: "dark" },
      grid: { borderColor: chartTheme.grid },
      dataLabels: { enabled: false },
    },
  } : null;

  const dailyMessages = daily.length > 0 ? {
    series: [
      { name: "Позитив", data: daily.map((d) => d.positive) },
      { name: "Нейтраль", data: daily.map((d) => d.neutral) },
      { name: "Негатив", data: daily.map((d) => d.negative) },
    ],
    options: {
      chart: { type: "bar" as const, stacked: true, background: chartTheme.bg, toolbar: { show: false } },
      colors: ["#22c55e", "#94a3b8", "#ef4444"],
      xaxis: { categories: daily.map((d) => d.day.slice(5)), labels: { style: { colors: chartTheme.axis } } },
      yaxis: { labels: { style: { colors: chartTheme.axis } } },
      legend: { labels: { colors: chartTheme.legend } },
      plotOptions: { bar: { borderRadius: 4, columnWidth: "60%" } },
      tooltip: { theme: "dark" },
      grid: { borderColor: chartTheme.grid },
      dataLabels: { enabled: false },
    },
  } : null;

  const dailyMood = daily.length > 0 ? {
    series: [{ name: "Индекс настроения", data: daily.map((d) => Math.round(((d.moodIndex + 1) / 2) * 100)) }],
    options: {
      chart: { type: "line" as const, background: chartTheme.bg, toolbar: { show: false } },
      colors: ["#22c55e"],
      stroke: { curve: "smooth" as const, width: 3 },
      markers: { size: 4 },
      xaxis: { categories: daily.map((d) => d.day.slice(5)), labels: { style: { colors: chartTheme.axis } } },
      yaxis: { min: 0, max: 100, labels: { style: { colors: chartTheme.axis }, formatter: (v: number) => `${v}%` } },
      tooltip: { theme: "dark", y: { formatter: (v: number) => `${v}% (мудность)` } },
      grid: { borderColor: chartTheme.grid },
      dataLabels: { enabled: false },
    },
  } : null;

  const dailySla = daily.length > 0 ? {
    series: [{ name: "Ср. SLA (мин)", data: daily.map((d) => d.avgSla ?? 0) }],
    options: {
      chart: { type: "line" as const, background: chartTheme.bg, toolbar: { show: false } },
      colors: ["#a855f7"],
      stroke: { curve: "smooth" as const, width: 3 },
      markers: { size: 4 },
      xaxis: { categories: daily.map((d) => d.day.slice(5)), labels: { style: { colors: chartTheme.axis } } },
      yaxis: { labels: { style: { colors: chartTheme.axis }, formatter: (v: number) => `${Math.round(v)}` } },
      tooltip: { theme: "dark", y: { formatter: (v: number) => fmtMin(v) } },
      grid: { borderColor: chartTheme.grid },
      dataLabels: { enabled: false },
    },
  } : null;

  const responseRateChart = responseRate.length > 0 ? {
    series: [{ name: "Доля ответов, %", data: responseRate.map((r) => r.rate) }],
    options: {
      chart: { type: "area" as const, background: chartTheme.bg, toolbar: { show: false } },
      colors: ["#3b82f6"],
      stroke: { curve: "smooth" as const, width: 2 },
      fill: { type: "gradient", gradient: { opacityFrom: 0.4, opacityTo: 0.05 } },
      xaxis: { categories: responseRate.map((r) => r.day.slice(5)), labels: { style: { colors: chartTheme.axis } } },
      yaxis: { min: 0, max: 100, labels: { style: { colors: chartTheme.axis }, formatter: (v: number) => `${v}%` } },
      tooltip: { theme: "dark" },
      grid: { borderColor: chartTheme.grid },
      dataLabels: { enabled: false },
    },
  } : null;

  const slaBucketsChart = slaBuckets.length > 0 && slaBuckets.some((b) => b.count > 0) ? {
    series: [{ name: "Ответов", data: slaBuckets.map((b) => b.count) }],
    options: {
      chart: { type: "bar" as const, background: chartTheme.bg, toolbar: { show: false } },
      colors: ["#f59e0b"],
      xaxis: { categories: slaBuckets.map((b) => b.bucket), labels: { style: { colors: chartTheme.axis } } },
      yaxis: { labels: { style: { colors: chartTheme.axis } } },
      plotOptions: { bar: { borderRadius: 6, columnWidth: "55%", distributed: true } },
      colors_per_bar: ["#22c55e", "#84cc16", "#eab308", "#f97316", "#ef4444", "#7f1d1d"],
      legend: { show: false },
      tooltip: { theme: "dark" },
      grid: { borderColor: chartTheme.grid },
      dataLabels: { enabled: false },
    },
  } : null;

  const heatmapChart = heatmap ? {
    series: heatmap.weekdays.map((w, i) => ({
      name: w,
      data: heatmap.hours.map((h) => ({ x: `${String(h).padStart(2, "0")}h`, y: heatmap.matrix[i]?.[h] ?? 0 })),
    })).reverse(),
    options: {
      chart: { type: "heatmap" as const, background: chartTheme.bg, toolbar: { show: false } },
      colors: ["#7c3aed"],
      xaxis: { labels: { style: { colors: chartTheme.axis }, rotate: -45 } },
      yaxis: { labels: { style: { colors: chartTheme.axis } } },
      plotOptions: {
        heatmap: {
          shadeIntensity: 0.6,
          radius: 4,
          colorScale: {
            ranges: [
              { from: 0, to: 0, color: "#0f172a", name: "пусто" },
              { from: 1, to: 5, color: "#312e81", name: "мало" },
              { from: 6, to: 20, color: "#6d28d9", name: "средне" },
              { from: 21, to: 60, color: "#a855f7", name: "много" },
              { from: 61, to: 9999, color: "#ec4899", name: "пик" },
            ],
          },
        },
      },
      tooltip: { theme: "dark" },
      grid: { borderColor: chartTheme.grid },
      dataLabels: { enabled: false },
    },
  } : null;

  const weekdaySlaChart = weekdaySla.length > 0 && weekdaySla.some((w) => w.count > 0) ? {
    series: [
      { name: "Среднее", data: weekdaySla.map((w) => w.avgMinutes) },
      { name: "Медиана", data: weekdaySla.map((w) => w.medianMinutes) },
    ],
    options: {
      chart: { type: "bar" as const, background: chartTheme.bg, toolbar: { show: false } },
      colors: ["#7c3aed", "#06b6d4"],
      xaxis: { categories: weekdaySla.map((w) => w.name), labels: { style: { colors: chartTheme.axis } } },
      yaxis: { labels: { style: { colors: chartTheme.axis }, formatter: (v: number) => `${Math.round(v)}` } },
      legend: { labels: { colors: chartTheme.legend } },
      plotOptions: { bar: { borderRadius: 4, columnWidth: "55%" } },
      tooltip: { theme: "dark", y: { formatter: (v: number) => fmtMin(v) } },
      grid: { borderColor: chartTheme.grid },
      dataLabels: { enabled: false },
    },
  } : null;

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100 p-6">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Аналитика Telegram-группы</h1>
            <p className="text-gray-400 text-sm mt-0.5">
              Полная картина: активность, SLA по дням, настроение в режиме реального времени
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {connected ? (
              <span className="flex items-center gap-1.5 text-xs text-green-400 bg-green-500/10 border border-green-500/20 px-3 py-1.5 rounded-full">
                <Wifi size={12} /> Live
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-xs text-gray-500 bg-gray-800 border border-gray-700 px-3 py-1.5 rounded-full">
                <WifiOff size={12} /> Оффлайн
              </span>
            )}

            <span className="flex items-center gap-1.5 text-xs text-gray-400 bg-gray-800/60 border border-gray-700 px-3 py-1.5 rounded-full">
              <Activity size={12} className={refreshing ? "animate-spin text-purple-400" : ""} />
              Обновлено: {lastUpdateLabel}
            </span>

            <label className="flex items-center gap-2 text-xs text-gray-300 bg-gray-800 border border-gray-700 px-3 py-1.5 rounded-full cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="accent-purple-500"
              />
              Авто-обновление
            </label>

            <select
              value={rangeDays}
              onChange={(e) => setRangeDays(Number(e.target.value))}
              className="bg-gray-800 border border-gray-700 rounded-full text-xs text-gray-200 px-3 py-1.5 focus:outline-none focus:border-purple-500"
            >
              <option value={7}>7 дней</option>
              <option value={14}>14 дней</option>
              <option value={30}>30 дней</option>
              <option value={60}>60 дней</option>
              <option value={90}>90 дней</option>
            </select>

            <button
              onClick={() => fetchAll(false)}
              disabled={loading || !groupId}
              className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 border border-gray-700 rounded-lg text-sm transition-colors disabled:opacity-40"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Обновить
            </button>
          </div>
        </div>

        {/* Group selector */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
          <p className="text-xs text-gray-400 mb-2 font-medium uppercase tracking-wider">
            {groups.length > 0 ? "Группа" : "ID или username группы"}
          </p>
          <div className="flex gap-3 flex-wrap items-center">
            {groups.length > 0 && (
              <select
                className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-purple-500 transition-colors min-w-[260px]"
                value={groupId}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v === "__new__") return;
                  localStorage.setItem("tg_group_id", v);
                  setGroupId(v);
                  setGroupIdInput(v);
                }}
              >
                {groups.map((g) => (
                  <option key={g.groupId} value={g.groupId}>
                    {g.title ? `${g.title} (${g.groupId})` : g.groupId} — {g.count.toLocaleString("ru-RU")} сообщ.
                  </option>
                ))}
                <option value="__new__">+ Добавить новую…</option>
              </select>
            )}
            <input
              className="flex-1 min-w-[260px] bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 transition-colors"
              placeholder="Например: -1002707306458 или @mygroup"
              value={groupIdInput}
              onChange={(e) => setGroupIdInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleApplyGroup()}
            />
            <button
              onClick={handleApplyGroup}
              className="px-5 py-2.5 bg-purple-600 hover:bg-purple-700 rounded-lg text-sm font-medium transition-colors"
            >
              Применить
            </button>
            <button
              onClick={handleSync}
              disabled={syncing || !groupId}
              className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 rounded-lg text-sm font-medium transition-colors disabled:opacity-40"
            >
              <Send size={14} className={syncing ? "animate-pulse" : ""} />
              {syncing ? "Синхронизация..." : "Синхронизировать"}
            </button>
          </div>
          {lastSync && (
            <p className="text-xs text-gray-500 mt-2">Последняя синхронизация: {lastSync.toLocaleTimeString("ru-RU")}</p>
          )}
          {!groupId && (
            <div className="flex items-start gap-2 mt-3 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-xs text-amber-300">
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              <div>
                <strong>Требуется авторизация MTProto.</strong> Введите ID группы и нажмите «Синхронизировать».
                Для первого запуска нужна переменная <code className="bg-black/30 px-1 rounded">TELEGRAM_SESSION</code>.
              </div>
            </div>
          )}
        </div>

        {error && (
          <div className="flex items-start gap-3 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-300 text-sm">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <div>
              <strong>Ошибка:</strong> {error}
              {(error.includes("NOT_AUTHORIZED") || error.includes("TELEGRAM_SESSION")) && (
                <div className="mt-2 text-xs text-red-400">
                  Нужна строка сессии MTProto. Запустите скрипт авторизации и добавьте результат как секрет <code>TELEGRAM_SESSION</code>.
                </div>
              )}
            </div>
          </div>
        )}

        {stats && (
          <>
            {/* KPI cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <KpiCard
                icon={<Clock className="text-purple-400" size={20} />}
                label="Ср. время ответа сегодня"
                value={fmtMin(stats.sla.avgMinutes)}
                sub={`мин: ${fmtMin(stats.sla.minMinutes)} · макс: ${fmtMin(stats.sla.maxMinutes)}`}
                color="border-purple-500/20 bg-purple-500/5"
              />
              <KpiCard
                icon={<TrendingUp className="text-green-400" size={20} />}
                label="Индекс настроения"
                value={`${sentimentIndexPercent}%`}
                sub={stats.sentiment.index >= 0.1 ? "позитивный" : stats.sentiment.index <= -0.1 ? "негативный" : "нейтральный"}
                color="border-green-500/20 bg-green-500/5"
                badge={
                  <div className="w-full bg-gray-700 rounded-full h-1.5 mt-2">
                    <div
                      className="bg-gradient-to-r from-red-500 via-yellow-400 to-green-500 h-1.5 rounded-full transition-all"
                      style={{ width: `${sentimentIndexPercent}%` }}
                    />
                  </div>
                }
              />
              <KpiCard
                icon={<Users className="text-blue-400" size={20} />}
                label="Активных участников"
                value={String(stats.activeUsers24h)}
                sub="за 24 часа"
                color="border-blue-500/20 bg-blue-500/5"
              />
              <KpiCard
                icon={<MessageSquare className="text-indigo-400" size={20} />}
                label="Сообщений сегодня"
                value={String(stats.todayMessages)}
                sub={`всего: ${stats.totalMessages}`}
                color="border-indigo-500/20 bg-indigo-500/5"
              />
            </div>

            {/* Sub KPI strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <MiniStat label="Позитивных" value={stats.sentiment.positive} accent="text-green-400" icon={<Smile size={14} />} />
              <MiniStat label="Нейтральных" value={stats.sentiment.neutral} accent="text-gray-300" icon={<MessageSquare size={14} />} />
              <MiniStat label="Негативных" value={stats.sentiment.negative} accent="text-red-400" icon={<Frown size={14} />} />
              <MiniStat label={`Доля ответов (${rangeDays}д)`} value={`${replyRateOverall}%`} accent="text-blue-400" icon={<Reply size={14} />} />
            </div>

            {/* Daily messages + daily mood */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {dailyMessages && (
                <ChartCard title={`Сообщения по дням · последние ${rangeDays} дней`}>
                  <ReactApexChart type="bar" series={dailyMessages.series} options={dailyMessages.options} height={260} />
                </ChartCard>
              )}
              {dailyMood && (
                <ChartCard title={`Настроение по дням (индекс мудности, %)`}>
                  <ReactApexChart type="line" series={dailyMood.series} options={dailyMood.options} height={260} />
                </ChartCard>
              )}
            </div>

            {/* Daily SLA + response rate */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {dailySla && (
                <ChartCard title="Скорость ответа по дням (среднее)">
                  <ReactApexChart type="line" series={dailySla.series} options={dailySla.options} height={260} />
                </ChartCard>
              )}
              {responseRateChart && (
                <ChartCard title="Доля ответов от всех сообщений (% по дням)">
                  <ReactApexChart type="area" series={responseRateChart.series} options={responseRateChart.options} height={260} />
                </ChartCard>
              )}
            </div>

            {/* Weekday SLA + Latency buckets */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {weekdaySlaChart && (
                <ChartCard title="SLA по дням недели">
                  <ReactApexChart type="bar" series={weekdaySlaChart.series} options={weekdaySlaChart.options} height={260} />
                </ChartCard>
              )}
              {slaBucketsChart && (
                <ChartCard title="Распределение времени ответа">
                  <ReactApexChart type="bar" series={slaBucketsChart.series} options={slaBucketsChart.options} height={260} />
                </ChartCard>
              )}
            </div>

            {/* Heatmap full width */}
            {heatmapChart && (
              <ChartCard title={`Тепловая карта активности · по часам и дням недели (${rangeDays}д)`}>
                <ReactApexChart type="heatmap" series={heatmapChart.series} options={heatmapChart.options} height={300} />
              </ChartCard>
            )}

            {/* Hourly sentiment + Authors SLA */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {sentimentHourly && (
                <ChartCard title="Динамика настроения · последние 24ч">
                  <ReactApexChart type="area" series={sentimentHourly.series} options={sentimentHourly.options} height={260} />
                </ChartCard>
              )}
              {slaPerAuthor && (
                <ChartCard title="Скорость ответов по участникам">
                  <ReactApexChart type="bar" series={slaPerAuthor.series} options={slaPerAuthor.options} height={260} />
                </ChartCard>
              )}
            </div>

            {/* Top authors table */}
            {topAuthors.length > 0 && (
              <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
                <h3 className="text-sm font-semibold text-gray-200 mb-4">
                  Топ участников · последние {rangeDays} дней
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-xs uppercase tracking-wider text-gray-500 border-b border-gray-800">
                      <tr>
                        <th className="text-left py-2 px-2">Участник</th>
                        <th className="text-right py-2 px-2">Сообщ.</th>
                        <th className="text-right py-2 px-2">Ответов</th>
                        <th className="text-right py-2 px-2">Ср. SLA</th>
                        <th className="text-right py-2 px-2 text-green-400">+</th>
                        <th className="text-right py-2 px-2 text-red-400">−</th>
                        <th className="text-right py-2 px-2">Настроение</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topAuthors.map((a) => {
                        const idx = a.total > 0 ? (a.positive - a.negative) / a.total : 0;
                        const pct = Math.round(((idx + 1) / 2) * 100);
                        return (
                          <tr key={(a.senderId ?? a.name) + a.name} className="border-b border-gray-800/60 hover:bg-gray-800/40">
                            <td className="py-2.5 px-2 flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center text-xs font-bold">
                                {(a.name ?? "?")[0]?.toUpperCase()}
                              </div>
                              <span className="text-gray-200">{a.name}</span>
                            </td>
                            <td className="text-right text-gray-300 py-2.5 px-2">{a.total}</td>
                            <td className="text-right text-gray-300 py-2.5 px-2">{a.replies}</td>
                            <td className="text-right text-gray-300 py-2.5 px-2">{fmtMin(a.avgSla)}</td>
                            <td className="text-right text-green-400 py-2.5 px-2">{a.positive}</td>
                            <td className="text-right text-red-400 py-2.5 px-2">{a.negative}</td>
                            <td className="text-right py-2.5 px-2">
                              <div className="inline-flex items-center gap-2">
                                <div className="w-20 bg-gray-800 rounded-full h-1.5">
                                  <div
                                    className="h-1.5 rounded-full bg-gradient-to-r from-red-500 via-yellow-400 to-green-500"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className="text-xs text-gray-400 tabular-nums">{pct}%</span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {/* Live feed */}
        {messages.length > 0 && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-gray-200 mb-4 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              Live-лента сообщений · {messages.length}
            </h3>
            <div ref={liveRef} className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {messages.map((msg) => (
                <div key={msg.id} className={`border rounded-lg p-3 transition-all ${sentimentBg(msg.sentiment)}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-gray-700 flex items-center justify-center text-xs font-bold shrink-0">
                        {(msg.senderName ?? "?")[0]?.toUpperCase()}
                      </div>
                      <span className="text-sm font-medium text-gray-200 truncate">{msg.senderName}</span>
                      {msg.isReply && msg.slaMinutes !== null && (
                        <span className="text-[10px] bg-purple-500/20 text-purple-300 border border-purple-500/30 px-1.5 py-0.5 rounded-full shrink-0">
                          SLA: {fmtMin(msg.slaMinutes)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[10px] font-medium ${sentimentColor(msg.sentiment)}`}>
                        {sentimentLabel(msg.sentiment)}
                      </span>
                      <span className="text-[10px] text-gray-500">
                        {new Date(msg.date).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-gray-300 mt-1.5 line-clamp-2">{msg.text}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {!stats && !loading && groupId && !error && (
          <div className="text-center py-16 text-gray-500">
            <MessageSquare size={40} className="mx-auto mb-3 opacity-30" />
            <p>Нет данных. Нажмите «Синхронизировать» для загрузки сообщений.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function KpiCard({
  icon, label, value, sub, color, badge,
}: {
  icon: React.ReactNode; label: string; value: string; sub?: string; color: string; badge?: React.ReactNode;
}) {
  return (
    <div className={`border rounded-xl p-4 ${color}`}>
      <div className="flex items-center gap-2 mb-2">
        {icon}
        <p className="text-xs text-gray-400 font-medium">{label}</p>
      </div>
      <p className="text-2xl font-bold text-white">{value}</p>
      {sub && <p className="text-xs text-gray-500 mt-0.5">{sub}</p>}
      {badge}
    </div>
  );
}

function MiniStat({
  label, value, accent, icon,
}: { label: string; value: string | number; accent: string; icon?: React.ReactNode }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex flex-col gap-1">
      <p className="text-xs text-gray-400 uppercase tracking-wider font-medium flex items-center gap-1.5">
        {icon} {label}
      </p>
      <p className={`text-2xl font-bold ${accent}`}>{value}</p>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-gray-200 mb-4">{title}</h3>
      {children}
    </div>
  );
}
