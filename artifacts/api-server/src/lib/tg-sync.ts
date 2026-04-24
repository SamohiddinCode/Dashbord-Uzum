import { Api } from "telegram";
import { getTelegramClient } from "./tg-client.js";
import { analyzeSentiment } from "./sentiment.js";
import { db } from "@workspace/db";
import { tgMessagesTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { logger } from "./logger.js";
import { getSocketIO } from "./socket.js";

function toSenderId(peer: any): string {
  if (!peer) return "unknown";
  if (peer.userId) return String(peer.userId);
  if (peer.channelId) return String(peer.channelId);
  if (peer.chatId) return String(peer.chatId);
  return "unknown";
}

function getSenderName(msg: any): string {
  try {
    const sender = msg.sender;
    if (!sender) return "Unknown";
    if (sender.firstName || sender.lastName) {
      return [sender.firstName, sender.lastName].filter(Boolean).join(" ");
    }
    if (sender.title) return sender.title;
    if (sender.username) return `@${sender.username}`;
    return "Unknown";
  } catch {
    return "Unknown";
  }
}

function getSenderUsername(msg: any): string | null {
  try { return msg.sender?.username ?? null; } catch { return null; }
}

function isSenderBot(msg: any): boolean {
  try {
    const s = msg.sender;
    if (!s) return false;
    if (s.bot === true) return true;
    if (typeof s.username === "string" && /bot$/i.test(s.username)) return true;
    return false;
  } catch { return false; }
}

function getGroupTitle(entity: any): string | null {
  try { return entity?.title ?? entity?.firstName ?? null; } catch { return null; }
}

async function resolveGroupEntity(client: any, idOrName: string) {
  // Try direct resolution first (handles -100..., @username, numeric id)
  try {
    return await client.getEntity(idOrName);
  } catch {
    // Fall back: scan dialogs for matching title (case-insensitive substring)
    const needle = idOrName.toLowerCase().trim();
    const dialogs = await client.getDialogs({ limit: 500 });
    for (const d of dialogs) {
      const title = (d.title ?? d.name ?? "").toLowerCase();
      if (title === needle || title.includes(needle)) {
        return d.entity;
      }
    }
    throw new Error(`Group not found: "${idOrName}"`);
  }
}

export async function syncGroupMessages(groupId: string, limit = 200): Promise<number> {
  const client = await getTelegramClient();

  logger.info({ groupId, limit }, "Starting Telegram message sync");

  const entity = await resolveGroupEntity(client, groupId);
  const groupTitle = getGroupTitle(entity);
  // Use the canonical channel/chat id as the storage key so name-based syncs
  // converge on the same group_id as id-based syncs.
  const canonicalGroupId =
    (entity as any)?.id ? String((entity as any).id) : groupId;

  const messages = await client.getMessages(entity, {
    limit,
  });

  let synced = 0;
  const idMap = new Map<number, Date>();

  for (const msg of messages) {
    if (!msg.date || !msg.text) continue;
    const msgDate = new Date(msg.date * 1000);
    idMap.set(msg.id, msgDate);
  }

  for (const msg of messages) {
    if (!msg.text || !msg.date) continue;

    // Skip bots — only real human users
    if (isSenderBot(msg)) continue;
    // Skip service / channel-as-author messages without a real user sender
    const senderObj: any = (msg as any).sender;
    if (!senderObj || (senderObj.className && /Channel|Chat/i.test(senderObj.className))) continue;

    const existing = await db
      .select({ id: tgMessagesTable.id })
      .from(tgMessagesTable)
      .where(
        and(
          eq(tgMessagesTable.groupId, canonicalGroupId),
          eq(tgMessagesTable.messageId, msg.id)
        )
      )
      .limit(1);

    if (existing.length > 0) continue;

    const msgDate = new Date(msg.date * 1000);
    const isReply = !!(msg.replyTo as any)?.replyToMsgId;
    const replyToMsgId: number | undefined = isReply
      ? (msg.replyTo as any).replyToMsgId
      : undefined;

    const replyToDate = replyToMsgId ? idMap.get(replyToMsgId) : undefined;
    const slaMinutes =
      isReply && replyToDate
        ? (msgDate.getTime() - replyToDate.getTime()) / 60000
        : null;

    const sentiment = await analyzeSentiment(msg.text);

    const senderId = senderObj?.id ? String(senderObj.id) : toSenderId(msg.peerId);

    const row = {
      messageId: msg.id,
      groupId: canonicalGroupId,
      groupTitle,
      senderId,
      senderName: getSenderName(msg),
      senderUsername: getSenderUsername(msg),
      isBot: false,
      text: msg.text,
      date: msgDate,
      isReply,
      replyToMessageId: replyToMsgId ?? null,
      replyToDate: replyToDate ?? null,
      slaMinutes: slaMinutes !== null ? Number(slaMinutes.toFixed(2)) : null,
      sentiment: sentiment.sentiment,
      sentimentScore: sentiment.score,
    };

    await db.insert(tgMessagesTable).values(row);
    synced++;

    const io = getSocketIO();
    if (io) {
      io.emit("new_message", { ...row, date: msgDate.toISOString() });
    }
  }

  logger.info({ synced }, "Telegram sync complete");
  return synced;
}
