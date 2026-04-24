import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import { logger } from "./logger.js";

const apiId = parseInt(process.env["TELEGRAM_API_ID"] ?? "0", 10);
const apiHash = process.env["TELEGRAM_API_HASH"] ?? "";
const sessionString = process.env["TELEGRAM_SESSION"] ?? "";

let client: TelegramClient | null = null;

export async function getTelegramClient(): Promise<TelegramClient> {
  if (client && client.connected) return client;

  if (!apiId || !apiHash) {
    throw new Error("TELEGRAM_API_ID and TELEGRAM_API_HASH are required");
  }

  const session = new StringSession(sessionString);
  client = new TelegramClient(session, apiId, apiHash, {
    connectionRetries: 5,
    baseLogger: {
      levels: ["error"],
      canSend: () => false,
      log: () => {},
      warn: () => {},
      debug: () => {},
      info: () => {},
      error: (msg: string) => logger.error(msg),
    } as any,
  });

  await client.connect();

  if (!await client.isUserAuthorized()) {
    throw new Error(
      "NOT_AUTHORIZED: Telegram session is missing or expired. Please provide TELEGRAM_SESSION env var."
    );
  }

  logger.info("Telegram client connected");
  return client;
}

export function isTelegramConfigured(): boolean {
  return !!(apiId && apiHash && sessionString);
}
