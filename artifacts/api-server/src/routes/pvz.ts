import { Router } from "express";
import { fetchPvzData, parseDate, groupBy } from "../lib/pvz-data";

const router = Router();

router.get("/pvz/all", async (req, res) => {
  try {
    let data = await fetchPvzData();
    const { status, manager, segment, city, search } = req.query as Record<string, string>;

    if (status) data = data.filter((r) => r.status === status);
    if (manager) data = data.filter((r) => r.manager === manager);
    if (segment) data = data.filter((r) => r.segment === segment);
    if (city) data = data.filter((r) => r.city === city);
    if (search) {
      const q = search.toLowerCase();
      data = data.filter(
        (r) =>
          r.code.toLowerCase().includes(q) ||
          r.contractor.toLowerCase().includes(q) ||
          r.partnerName.toLowerCase().includes(q) ||
          r.city.toLowerCase().includes(q)
      );
    }
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

router.get("/pvz/summary", async (_req, res) => {
  try {
    const data = await fetchPvzData();
    const now = new Date();
    const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const thisYear = String(now.getFullYear());

    const active = data.filter((r) => r.status === "Активный").length;
    const inactive = data.filter((r) => r.status === "Не активный").length;
    const withNds = data.filter((r) => r.nds === "НДС").length;
    const cities = new Set(data.map((r) => r.city).filter(Boolean)).size;
    const managers = new Set(data.map((r) => r.manager).filter(Boolean)).size;
    const segments = new Set(data.map((r) => r.segment).filter(Boolean)).size;

    const newThisMonth = data.filter((r) => {
      const d = parseDate(r.firstOrderDate);
      if (!d) return false;
      const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      return m === thisMonth;
    }).length;

    const newThisYear = data.filter((r) => {
      const d = parseDate(r.firstOrderDate);
      if (!d) return false;
      return String(d.getFullYear()) === thisYear;
    }).length;

    res.json({
      total: data.length,
      active,
      inactive,
      cities,
      managers,
      segments,
      withNds,
      activePct: data.length ? Math.round((active / data.length) * 100) : 0,
      newThisMonth,
      newThisYear,
    });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

router.get("/pvz/by-city", async (_req, res) => {
  try {
    const data = await fetchPvzData();
    const groups = groupBy(data, (r) => r.city || "Неизвестно");
    const result = Object.entries(groups)
      .map(([name, items]) => ({
        name,
        count: items.length,
        active: items.filter((r) => r.status === "Активный").length,
        inactive: items.filter((r) => r.status === "Не активный").length,
      }))
      .sort((a, b) => b.count - a.count);
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

router.get("/pvz/by-manager", async (_req, res) => {
  try {
    const data = await fetchPvzData();
    const groups = groupBy(data, (r) => r.manager || "Не назначен");
    const result = Object.entries(groups)
      .map(([name, items]) => ({
        name,
        count: items.length,
        active: items.filter((r) => r.status === "Активный").length,
        inactive: items.filter((r) => r.status === "Не активный").length,
        cities: new Set(items.map((r) => r.city).filter(Boolean)).size,
      }))
      .sort((a, b) => b.count - a.count);
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

router.get("/pvz/by-segment", async (_req, res) => {
  try {
    const data = await fetchPvzData();
    const groups = groupBy(data, (r) => r.segment || "Без сегмента");
    const result = Object.entries(groups)
      .map(([name, items]) => ({
        name,
        count: items.length,
        active: items.filter((r) => r.status === "Активный").length,
        inactive: items.filter((r) => r.status === "Не активный").length,
      }))
      .sort((a, b) => b.count - a.count);
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

router.get("/pvz/by-status", async (_req, res) => {
  try {
    const data = await fetchPvzData();
    const groups = groupBy(data, (r) => r.status || "Неизвестно");
    const result = Object.entries(groups).map(([name, items]) => ({
      name,
      count: items.length,
      active: items.filter((r) => r.status === "Активный").length,
      inactive: items.filter((r) => r.status === "Не активный").length,
    }));
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

router.get("/pvz/by-contract", async (_req, res) => {
  try {
    const data = await fetchPvzData();
    const groups = groupBy(data, (r) => r.contractType || "Не указан");
    const result = Object.entries(groups)
      .map(([name, items]) => ({
        name,
        count: items.length,
        active: items.filter((r) => r.status === "Активный").length,
        inactive: items.filter((r) => r.status === "Не активный").length,
      }))
      .sort((a, b) => b.count - a.count);
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

router.get("/pvz/growth", async (_req, res) => {
  try {
    const data = await fetchPvzData();
    const byMonth: Record<string, number> = {};

    for (const r of data) {
      const d = parseDate(r.firstOrderDate);
      if (!d) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      byMonth[key] = (byMonth[key] || 0) + 1;
    }

    const sorted = Object.entries(byMonth).sort(([a], [b]) => a.localeCompare(b));
    let cumulative = 0;
    const result = sorted.map(([month, count]) => {
      cumulative += count;
      return { month, new: count, cumulative };
    });
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

router.get("/pvz/top-partners", async (_req, res) => {
  try {
    const data = await fetchPvzData();
    const groups = groupBy(data, (r) => r.contractor || r.partnerName || "Неизвестно");
    const result = Object.entries(groups)
      .map(([name, items]) => ({
        name: name.length > 50 ? name.slice(0, 50) + "…" : name,
        count: items.length,
        active: items.filter((r) => r.status === "Активный").length,
        inactive: items.filter((r) => r.status === "Не активный").length,
      }))
      .filter((r) => r.count > 1)
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

router.get("/pvz/by-nds", async (_req, res) => {
  try {
    const data = await fetchPvzData();
    const withNds = data.filter((r) => r.nds === "НДС");
    const withoutNds = data.filter((r) => r.nds !== "НДС");
    res.json([
      {
        name: "С НДС",
        count: withNds.length,
        active: withNds.filter((r) => r.status === "Активный").length,
        inactive: withNds.filter((r) => r.status === "Не активный").length,
      },
      {
        name: "Без НДС",
        count: withoutNds.length,
        active: withoutNds.filter((r) => r.status === "Активный").length,
        inactive: withoutNds.filter((r) => r.status === "Не активный").length,
      },
    ]);
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});

export default router;
