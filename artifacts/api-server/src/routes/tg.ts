import { Router } from "express";
import { db } from "@workspace/db";
import { tgMessagesTable } from "@workspace/db/schema";
import { eq, desc, gte, sql, and, isNotNull } from "drizzle-orm";
import { syncGroupMessages } from "../lib/tg-sync.js";
import { isTelegramConfigured } from "../lib/tg-client.js";
import { logger } from "../lib/logger.js";

const router = Router();

router.get("/status", (_req, res) => {
  res.json({
    configured: isTelegramConfigured(),
    hasSession: !!process.env["TELEGRAM_SESSION"],
  });
});

router.get("/groups", async (_req, res) => {
  const rows = await db.select({
    groupId: tgMessagesTable.groupId,
    title: sql<string>`max(group_title)`,
    count: sql<number>`count(*)`,
    lastDate: sql<string>`max(date)`,
  }).from(tgMessagesTable)
    .groupBy(tgMessagesTable.groupId)
    .orderBy(desc(sql`max(date)`));
  res.json(rows.map((r) => ({
    groupId: r.groupId,
    title: r.title,
    count: Number(r.count),
    lastDate: r.lastDate,
  })));
});

router.post("/sync", async (req, res) => {
  const groupId = (req.body?.groupId ?? "").toString().trim();
  if (!groupId) {
    res.status(400).json({ error: "groupId is required" });
    return;
  }

  if (!isTelegramConfigured()) {
    res.status(503).json({ error: "Telegram not configured — missing TELEGRAM_SESSION" });
    return;
  }

  try {
    const limit = parseInt(req.body?.limit ?? "200", 10);
    const synced = await syncGroupMessages(groupId, limit);
    res.json({ ok: true, synced });
  } catch (err: any) {
    logger.error({ err }, "Sync failed");
    res.status(500).json({ error: err.message ?? "Sync failed" });
  }
});

router.get("/stats", async (req, res) => {
  const groupId = (req.query["groupId"] ?? "").toString().trim();
  if (!groupId) {
    res.status(400).json({ error: "groupId is required" });
    return;
  }

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [totalCount, todayCount, activeUsers, slaStats, sentimentStats] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(tgMessagesTable)
      .where(eq(tgMessagesTable.groupId, groupId)),

    db.select({ count: sql<number>`count(*)` }).from(tgMessagesTable)
      .where(and(eq(tgMessagesTable.groupId, groupId), gte(tgMessagesTable.date, todayStart))),

    db.selectDistinctOn([tgMessagesTable.senderId], { senderId: tgMessagesTable.senderId })
      .from(tgMessagesTable)
      .where(and(
        eq(tgMessagesTable.groupId, groupId),
        gte(tgMessagesTable.date, new Date(Date.now() - 86400000))
      )),

    db.select({
      avgSla: sql<number>`avg(sla_minutes)`,
      minSla: sql<number>`min(sla_minutes)`,
      maxSla: sql<number>`max(sla_minutes)`,
    }).from(tgMessagesTable)
      .where(and(
        eq(tgMessagesTable.groupId, groupId),
        isNotNull(tgMessagesTable.slaMinutes),
        gte(tgMessagesTable.date, todayStart)
      )),

    db.select({
      sentiment: tgMessagesTable.sentiment,
      count: sql<number>`count(*)`,
      avgScore: sql<number>`avg(sentiment_score)`,
    }).from(tgMessagesTable)
      .where(eq(tgMessagesTable.groupId, groupId))
      .groupBy(tgMessagesTable.sentiment),
  ]);

  const totalPositive = sentimentStats.find((s) => s.sentiment === "positive")?.count ?? 0;
  const totalNegative = sentimentStats.find((s) => s.sentiment === "negative")?.count ?? 0;
  const totalNeutral = sentimentStats.find((s) => s.sentiment === "neutral")?.count ?? 0;
  const totalMessages = Number(totalCount[0]?.count ?? 0);
  const sentimentIndex = totalMessages > 0
    ? ((Number(totalPositive) - Number(totalNegative)) / totalMessages)
    : 0;

  res.json({
    totalMessages,
    todayMessages: Number(todayCount[0]?.count ?? 0),
    activeUsers24h: activeUsers.length,
    sla: {
      avgMinutes: slaStats[0]?.avgSla ? Number(slaStats[0].avgSla.toFixed(1)) : null,
      minMinutes: slaStats[0]?.minSla ? Number(slaStats[0].minSla.toFixed(1)) : null,
      maxMinutes: slaStats[0]?.maxSla ? Number(slaStats[0].maxSla.toFixed(1)) : null,
    },
    sentiment: {
      index: Number(sentimentIndex.toFixed(3)),
      positive: Number(totalPositive),
      negative: Number(totalNegative),
      neutral: Number(totalNeutral),
    },
  });
});

router.get("/messages", async (req, res) => {
  const groupId = (req.query["groupId"] ?? "").toString().trim();
  if (!groupId) { res.status(400).json({ error: "groupId is required" }); return; }

  const limit = Math.min(parseInt((req.query["limit"] as string) ?? "50", 10), 100);
  const messages = await db.select().from(tgMessagesTable)
    .where(eq(tgMessagesTable.groupId, groupId))
    .orderBy(desc(tgMessagesTable.date))
    .limit(limit);

  res.json(messages);
});

router.get("/sentiment-chart", async (req, res) => {
  const groupId = (req.query["groupId"] ?? "").toString().trim();
  if (!groupId) { res.status(400).json({ error: "groupId is required" }); return; }

  const since = new Date(Date.now() - 24 * 3600 * 1000);

  const rows = await db.select({
    hour: sql<string>`to_char(date_trunc('hour', date), 'HH24:MI')`,
    sentiment: tgMessagesTable.sentiment,
    count: sql<number>`count(*)`,
  }).from(tgMessagesTable)
    .where(and(eq(tgMessagesTable.groupId, groupId), gte(tgMessagesTable.date, since)))
    .groupBy(sql`date_trunc('hour', date)`, tgMessagesTable.sentiment)
    .orderBy(sql`date_trunc('hour', date)`);

  const hourMap = new Map<string, { positive: number; negative: number; neutral: number }>();
  for (const row of rows) {
    const h = row.hour;
    if (!hourMap.has(h)) hourMap.set(h, { positive: 0, negative: 0, neutral: 0 });
    const entry = hourMap.get(h)!;
    if (row.sentiment === "positive") entry.positive += Number(row.count);
    else if (row.sentiment === "negative") entry.negative += Number(row.count);
    else entry.neutral += Number(row.count);
  }

  const hours = Array.from(hourMap.keys()).sort();
  res.json({
    hours,
    positive: hours.map((h) => hourMap.get(h)!.positive),
    negative: hours.map((h) => hourMap.get(h)!.negative),
    neutral: hours.map((h) => hourMap.get(h)!.neutral),
  });
});

router.get("/sla-chart", async (req, res) => {
  const groupId = (req.query["groupId"] ?? "").toString().trim();
  if (!groupId) { res.status(400).json({ error: "groupId is required" }); return; }

  const rows = await db.select({
    senderName: tgMessagesTable.senderName,
    avgSla: sql<number>`avg(sla_minutes)`,
    count: sql<number>`count(*)`,
  }).from(tgMessagesTable)
    .where(and(
      eq(tgMessagesTable.groupId, groupId),
      isNotNull(tgMessagesTable.slaMinutes),
    ))
    .groupBy(tgMessagesTable.senderName)
    .orderBy(sql`avg(sla_minutes) asc`)
    .limit(10);

  res.json(rows.map((r) => ({
    name: r.senderName ?? "Unknown",
    avgMinutes: r.avgSla ? Number(r.avgSla.toFixed(1)) : 0,
    count: Number(r.count),
  })));
});

// Daily breakdown — messages, sentiment, avg SLA, reply count
router.get("/daily", async (req, res) => {
  const groupId = (req.query["groupId"] ?? "").toString().trim();
  if (!groupId) { res.status(400).json({ error: "groupId is required" }); return; }
  const days = Math.min(Math.max(parseInt((req.query["days"] as string) ?? "14", 10), 1), 90);
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));

  const rows = await db.select({
    day: sql<string>`to_char(date_trunc('day', date), 'YYYY-MM-DD')`,
    total: sql<number>`count(*)`,
    positive: sql<number>`count(*) filter (where sentiment = 'positive')`,
    negative: sql<number>`count(*) filter (where sentiment = 'negative')`,
    neutral: sql<number>`count(*) filter (where sentiment = 'neutral')`,
    replies: sql<number>`count(*) filter (where is_reply = true)`,
    avgSla: sql<number>`avg(sla_minutes) filter (where sla_minutes is not null)`,
    avgScore: sql<number>`avg(sentiment_score)`,
  }).from(tgMessagesTable)
    .where(and(eq(tgMessagesTable.groupId, groupId), gte(tgMessagesTable.date, since)))
    .groupBy(sql`date_trunc('day', date)`)
    .orderBy(sql`date_trunc('day', date)`);

  // fill missing days
  const map = new Map(rows.map((r) => [r.day, r]));
  const out: Array<{
    day: string; total: number; positive: number; negative: number; neutral: number;
    replies: number; avgSla: number | null; moodIndex: number;
  }> = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    const r = map.get(key);
    const total = Number(r?.total ?? 0);
    const positive = Number(r?.positive ?? 0);
    const negative = Number(r?.negative ?? 0);
    const neutral = Number(r?.neutral ?? 0);
    const replies = Number(r?.replies ?? 0);
    const avgSla = r?.avgSla != null ? Number(Number(r.avgSla).toFixed(1)) : null;
    const moodIndex = total > 0 ? Number(((positive - negative) / total).toFixed(3)) : 0;
    out.push({ day: key, total, positive, negative, neutral, replies, avgSla, moodIndex });
  }

  res.json(out);
});

// Hour x weekday heatmap of activity
router.get("/heatmap", async (req, res) => {
  const groupId = (req.query["groupId"] ?? "").toString().trim();
  if (!groupId) { res.status(400).json({ error: "groupId is required" }); return; }
  const days = Math.min(Math.max(parseInt((req.query["days"] as string) ?? "14", 10), 1), 90);
  const since = new Date(Date.now() - days * 86400000);

  const rows = await db.select({
    dow: sql<number>`extract(dow from (date at time zone 'Asia/Tashkent'))::int`,
    hour: sql<number>`extract(hour from (date at time zone 'Asia/Tashkent'))::int`,
    count: sql<number>`count(*)`,
  }).from(tgMessagesTable)
    .where(and(eq(tgMessagesTable.groupId, groupId), gte(tgMessagesTable.date, since)))
    .groupBy(
      sql`extract(dow from (date at time zone 'Asia/Tashkent'))`,
      sql`extract(hour from (date at time zone 'Asia/Tashkent'))`,
    );

  // Build matrix: 7 weekdays (Mon=0..Sun=6) x 24 hours; PG dow: Sunday=0..Saturday=6
  const matrix: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
  for (const r of rows) {
    const pgDow = Number(r.dow); // 0..6 Sun..Sat
    const monIdx = (pgDow + 6) % 7; // 0=Mon..6=Sun
    const h = Number(r.hour);
    matrix[monIdx]![h] = Number(r.count);
  }
  res.json({
    weekdays: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
    hours: Array.from({ length: 24 }, (_, i) => i),
    matrix,
  });
});

// Top message authors
router.get("/top-authors", async (req, res) => {
  const groupId = (req.query["groupId"] ?? "").toString().trim();
  if (!groupId) { res.status(400).json({ error: "groupId is required" }); return; }
  const days = Math.min(Math.max(parseInt((req.query["days"] as string) ?? "7", 10), 1), 90);
  const since = new Date(Date.now() - days * 86400000);

  const rows = await db.select({
    senderId: tgMessagesTable.senderId,
    senderName: tgMessagesTable.senderName,
    total: sql<number>`count(*)`,
    positive: sql<number>`count(*) filter (where sentiment = 'positive')`,
    negative: sql<number>`count(*) filter (where sentiment = 'negative')`,
    replies: sql<number>`count(*) filter (where is_reply = true)`,
    avgSla: sql<number>`avg(sla_minutes) filter (where sla_minutes is not null)`,
  }).from(tgMessagesTable)
    .where(and(eq(tgMessagesTable.groupId, groupId), gte(tgMessagesTable.date, since)))
    .groupBy(tgMessagesTable.senderId, tgMessagesTable.senderName)
    .orderBy(sql`count(*) desc`)
    .limit(10);

  res.json(rows.map((r) => ({
    name: r.senderName ?? "Unknown",
    senderId: r.senderId,
    total: Number(r.total),
    positive: Number(r.positive),
    negative: Number(r.negative),
    replies: Number(r.replies),
    avgSla: r.avgSla != null ? Number(Number(r.avgSla).toFixed(1)) : null,
  })));
});

// SLA latency distribution buckets
router.get("/sla-buckets", async (req, res) => {
  const groupId = (req.query["groupId"] ?? "").toString().trim();
  if (!groupId) { res.status(400).json({ error: "groupId is required" }); return; }
  const days = Math.min(Math.max(parseInt((req.query["days"] as string) ?? "14", 10), 1), 90);
  const since = new Date(Date.now() - days * 86400000);

  const rows = await db.select({
    bucket: sql<string>`case
      when sla_minutes < 5 then '<5 мин'
      when sla_minutes < 15 then '5–15 мин'
      when sla_minutes < 60 then '15–60 мин'
      when sla_minutes < 240 then '1–4 ч'
      when sla_minutes < 1440 then '4–24 ч'
      else '>24 ч' end`,
    count: sql<number>`count(*)`,
  }).from(tgMessagesTable)
    .where(and(
      eq(tgMessagesTable.groupId, groupId),
      isNotNull(tgMessagesTable.slaMinutes),
      gte(tgMessagesTable.date, since),
    ))
    .groupBy(sql`1`);

  const order = ["<5 мин", "5–15 мин", "15–60 мин", "1–4 ч", "4–24 ч", ">24 ч"];
  const map = new Map(rows.map((r) => [r.bucket, Number(r.count)]));
  res.json(order.map((b) => ({ bucket: b, count: map.get(b) ?? 0 })));
});

// Response rate per day (replies / total)
router.get("/response-rate", async (req, res) => {
  const groupId = (req.query["groupId"] ?? "").toString().trim();
  if (!groupId) { res.status(400).json({ error: "groupId is required" }); return; }
  const days = Math.min(Math.max(parseInt((req.query["days"] as string) ?? "14", 10), 1), 90);
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));

  const rows = await db.select({
    day: sql<string>`to_char(date_trunc('day', date), 'YYYY-MM-DD')`,
    total: sql<number>`count(*)`,
    replies: sql<number>`count(*) filter (where is_reply = true)`,
  }).from(tgMessagesTable)
    .where(and(eq(tgMessagesTable.groupId, groupId), gte(tgMessagesTable.date, since)))
    .groupBy(sql`date_trunc('day', date)`)
    .orderBy(sql`date_trunc('day', date)`);

  const map = new Map(rows.map((r) => [r.day, r]));
  const out: Array<{ day: string; rate: number; replies: number; total: number }> = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    const r = map.get(key);
    const total = Number(r?.total ?? 0);
    const replies = Number(r?.replies ?? 0);
    out.push({ day: key, total, replies, rate: total > 0 ? Number(((replies / total) * 100).toFixed(1)) : 0 });
  }
  res.json(out);
});

// SLA breakdown by weekday
router.get("/sla-by-weekday", async (req, res) => {
  const groupId = (req.query["groupId"] ?? "").toString().trim();
  if (!groupId) { res.status(400).json({ error: "groupId is required" }); return; }
  const days = Math.min(Math.max(parseInt((req.query["days"] as string) ?? "30", 10), 1), 180);
  const since = new Date(Date.now() - days * 86400000);

  const rows = await db.select({
    dow: sql<number>`extract(dow from date)::int`,
    avgSla: sql<number>`avg(sla_minutes)`,
    medianSla: sql<number>`percentile_cont(0.5) within group (order by sla_minutes)`,
    count: sql<number>`count(*)`,
  }).from(tgMessagesTable)
    .where(and(
      eq(tgMessagesTable.groupId, groupId),
      isNotNull(tgMessagesTable.slaMinutes),
      gte(tgMessagesTable.date, since),
    ))
    .groupBy(sql`extract(dow from date)`);

  const labels = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  const arr: Array<{ name: string; avgMinutes: number; medianMinutes: number; count: number }> =
    labels.map((name) => ({ name, avgMinutes: 0, medianMinutes: 0, count: 0 }));
  for (const r of rows) {
    const idx = (Number(r.dow) + 6) % 7;
    arr[idx]!.avgMinutes = r.avgSla ? Number(Number(r.avgSla).toFixed(1)) : 0;
    arr[idx]!.medianMinutes = r.medianSla ? Number(Number(r.medianSla).toFixed(1)) : 0;
    arr[idx]!.count = Number(r.count);
  }
  res.json(arr);
});

export default router;
