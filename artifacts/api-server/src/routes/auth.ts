import { Router } from "express";
import { clearSession, getSessionUserId, setSession } from "../lib/auth.js";
import { getBotUsername } from "../lib/tg-bot.js";
import { consumeCode, createCode, getCode } from "../lib/login-codes.js";
import { getUser } from "../lib/users-store.js";

const router = Router();

router.get("/auth/config", async (_req, res) => {
  const username = await getBotUsername();
  res.json({ botUsername: username });
});

router.get("/auth/me", async (req, res) => {
  const id = getSessionUserId(req);
  if (!id) return res.json({ user: null });
  const user = await getUser(id);
  res.json({ user });
});

router.post("/auth/logout", (_req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

router.post("/auth/start", async (req, res) => {
  const firstName = String(req.body?.firstName ?? "").trim();
  const lastName = String(req.body?.lastName ?? "").trim();
  const phone = String(req.body?.phone ?? "").trim();
  if (!firstName || !phone) {
    return res.status(400).json({ error: "Имя и номер телефона обязательны" });
  }
  const username = await getBotUsername();
  if (!username) return res.status(500).json({ error: "Бот не настроен" });
  const entry = await createCode({ firstName, lastName, phone });
  res.json({
    code: entry.code,
    deepLink: `https://t.me/${username}?start=${entry.code}`,
  });
});

router.get("/auth/poll", async (req, res) => {
  const code = String(req.query["code"] ?? "");
  if (!code) return res.status(400).json({ error: "no code" });
  const pending = await getCode(code);
  if (!pending) return res.json({ status: "expired" });
  if (!pending.telegramId) return res.json({ status: "waiting" });
  const consumed = await consumeCode(code);
  if (!consumed?.telegramId) return res.json({ status: "waiting" });
  const user = await getUser(consumed.telegramId);
  if (!user) return res.json({ status: "waiting" });
  setSession(res, consumed.telegramId);
  res.json({ status: "ok", user });
});

export default router;
