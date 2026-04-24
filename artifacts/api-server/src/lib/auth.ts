import crypto from "crypto";
import type { Request, Response } from "express";

const COOKIE = "uzum_session";
const SECRET = process.env["SESSION_SECRET"] || "dev-secret-change-me";
const MAX_AGE_MS = 1000 * 60 * 60 * 24 * 30;

function sign(value: string): string {
  return crypto.createHmac("sha256", SECRET).update(value).digest("hex");
}

export function setSession(res: Response, telegramId: number) {
  const payload = `${telegramId}.${Date.now()}`;
  const sig = sign(payload);
  const token = `${payload}.${sig}`;
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: MAX_AGE_MS,
    path: "/",
  });
}

export function clearSession(res: Response) {
  res.clearCookie(COOKIE, { path: "/" });
}

export function getSessionUserId(req: Request): number | null {
  const raw = (req as Request & { cookies?: Record<string, string> }).cookies?.[COOKIE];
  if (!raw) return null;
  const parts = raw.split(".");
  if (parts.length !== 3) return null;
  const [id, ts, sig] = parts;
  const expected = sign(`${id}.${ts}`);
  if (sig !== expected) return null;
  const tsNum = Number(ts);
  if (!tsNum || Date.now() - tsNum > MAX_AGE_MS) return null;
  const idNum = Number(id);
  if (!idNum) return null;
  return idNum;
}

/**
 * Verify Telegram Login Widget hash.
 * Docs: https://core.telegram.org/widgets/login#checking-authorization
 */
export function verifyTelegramLogin(
  data: Record<string, string | number>,
  botToken: string,
): boolean {
  const { hash, ...rest } = data;
  if (!hash || typeof hash !== "string") return false;
  const dataCheckString = Object.keys(rest)
    .sort()
    .map((k) => `${k}=${rest[k]}`)
    .join("\n");
  const secretKey = crypto.createHash("sha256").update(botToken).digest();
  const calc = crypto
    .createHmac("sha256", secretKey)
    .update(dataCheckString)
    .digest("hex");
  if (calc !== hash) return false;
  const authDate = Number(rest["auth_date"]);
  if (!authDate) return false;
  // 24h freshness window
  if (Math.floor(Date.now() / 1000) - authDate > 86400) return false;
  return true;
}
