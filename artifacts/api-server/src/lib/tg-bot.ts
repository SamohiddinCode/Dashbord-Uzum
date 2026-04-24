import { logger } from "./logger.js";
import { getCode, markLinked } from "./login-codes.js";
import { getUser, setStatus, upsertUser, type AppUser } from "./users-store.js";

const TOKEN = process.env["TELEGRAM_BOT_TOKEN"] || "";
const ADMIN_ID = Number(process.env["ADMIN_TELEGRAM_ID"] || "0");
const API = `https://api.telegram.org/bot${TOKEN}`;

let botUsername: string | null = null;
let lastUpdateId = 0;
let polling = false;

interface TgResp<T> {
  ok: boolean;
  result?: T;
  description?: string;
}

async function call<T>(method: string, body?: Record<string, unknown>): Promise<T | null> {
  if (!TOKEN) return null;
  try {
    const res = await fetch(`${API}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
    const data = (await res.json()) as TgResp<T>;
    if (!data.ok) {
      logger.warn({ method, description: data.description }, "Telegram API error");
      return null;
    }
    return data.result ?? null;
  } catch (e) {
    logger.error({ err: e, method }, "Telegram API call failed");
    return null;
  }
}

export async function getBotUsername(): Promise<string | null> {
  if (botUsername) return botUsername;
  const me = await call<{ username: string }>("getMe");
  if (me?.username) botUsername = me.username;
  return botUsername;
}

export async function notifyAdminNewUser(user: AppUser) {
  if (!ADMIN_ID) return;
  const fullName = `${user.firstName} ${user.lastName}`.trim();
  const text =
    `🆕 Новая заявка на доступ\n\n` +
    `👤 ${fullName}\n` +
    (user.username ? `🔗 @${user.username}\n` : "") +
    (user.phone ? `📱 ${user.phone}\n` : "") +
    `🆔 ${user.id}\n\n` +
    `Разрешить доступ?`;
  await call("sendMessage", {
    chat_id: ADMIN_ID,
    text,
    reply_markup: {
      inline_keyboard: [
        [
          { text: "✅ Принять", callback_data: `approve:${user.id}` },
          { text: "🚫 Отклонить", callback_data: `reject:${user.id}` },
        ],
      ],
    },
  });
}

interface Update {
  update_id: number;
  message?: {
    chat: { id: number };
    from?: { id: number };
    text?: string;
  };
  callback_query?: {
    id: string;
    from: { id: number };
    message?: { chat: { id: number }; message_id: number; text?: string };
    data?: string;
  };
}

async function handleCallback(cb: NonNullable<Update["callback_query"]>) {
  const data = cb.data ?? "";
  const fromId = cb.from.id;
  logger.info({ fromId, data }, "ПОЛУЧЕН ЗАПРОС ОТ TELEGRAM (callback)");
  if (fromId !== ADMIN_ID) {
    await call("answerCallbackQuery", { callback_query_id: cb.id, text: "Только для администратора" });
    return;
  }
  const [action, idStr] = data.split(":");
  const targetId = Number(idStr);
  if (!targetId || (action !== "approve" && action !== "reject")) {
    await call("answerCallbackQuery", { callback_query_id: cb.id });
    return;
  }
  const status = action === "approve" ? "active" : "blocked";
  const updated = await setStatus(targetId, status);
  if (!updated) {
    await call("answerCallbackQuery", { callback_query_id: cb.id, text: "Пользователь не найден" });
    return;
  }
  // notify the user
  await call("sendMessage", {
    chat_id: targetId,
    text:
      status === "active"
        ? "✅ Ваш доступ к дашборду одобрен. Можете войти на сайт."
        : "🚫 В доступе отказано.",
  });
  // edit the admin's message
  if (cb.message) {
    const original = cb.message.text ?? "";
    const verdict = status === "active" ? "✅ ПРИНЯТО" : "🚫 ОТКЛОНЕНО";
    await call("editMessageText", {
      chat_id: cb.message.chat.id,
      message_id: cb.message.message_id,
      text: `${original}\n\n${verdict}`,
    });
  }
  await call("answerCallbackQuery", { callback_query_id: cb.id, text: "Готово" });
}

async function handleMessage(msg: NonNullable<Update["message"]>) {
  const text = msg.text ?? "";
  const chatId = msg.chat.id;
  const fromId = msg.from?.id;
  logger.info({ fromId, chatId, text }, "ПОЛУЧЕН ЗАПРОС ОТ TELEGRAM (message)");
  if (!text.startsWith("/start") || !fromId) return;

  // /start <code> — login flow from website
  const parts = text.split(/\s+/);
  const startArg = parts[1];
  if (startArg) {
    const pending = await getCode(startArg);
    logger.info({ code: startArg, found: !!pending, ageMs: pending ? Date.now() - pending.createdAt : null }, "Поиск кода входа");
    if (!pending) {
      await call("sendMessage", { chat_id: chatId, text: "⚠️ Ссылка устарела. Вернитесь на сайт, нажмите «Войти через Telegram» ещё раз и кликните по новой ссылке." });
      return;
    }
    const existing = await getUser(fromId);
    const isAdmin = ADMIN_ID && fromId === ADMIN_ID;
    const { user, created } = await upsertUser({
      id: fromId,
      firstName: pending.firstName,
      lastName: pending.lastName,
      username: msg.from && "username" in msg.from ? String((msg.from as { username?: string }).username ?? "") : "",
      phone: pending.phone,
      photoUrl: "",
      status: existing?.status ?? (isAdmin ? "active" : "pending"),
    });
    await markLinked(startArg, fromId);
    if (created && !isAdmin) {
      await notifyAdminNewUser(user);
    }
    await call("sendMessage", {
      chat_id: chatId,
      text:
        user.status === "active"
          ? "✅ Готово! Вернитесь на сайт — доступ открыт."
          : user.status === "blocked"
            ? "🚫 Доступ закрыт администратором."
            : "📨 Заявка отправлена. Вернитесь на сайт — статус обновится автоматически после решения администратора.",
    });
    return;
  }

  // plain /start
  const u = await getUser(fromId);
  if (u?.status === "active") {
    await call("sendMessage", { chat_id: chatId, text: "Доступ к дашборду уже открыт." });
  } else if (u?.status === "pending") {
    await call("sendMessage", { chat_id: chatId, text: "Ваша заявка на рассмотрении." });
  } else if (u?.status === "blocked") {
    await call("sendMessage", { chat_id: chatId, text: "Доступ закрыт администратором." });
  } else {
    await call("sendMessage", {
      chat_id: chatId,
      text: "Здравствуйте! Чтобы получить доступ к дашборду, откройте сайт и нажмите «Войти через Telegram».",
    });
  }
}

async function pollOnce() {
  const updates = await call<Update[]>("getUpdates", {
    offset: lastUpdateId + 1,
    timeout: 25,
    allowed_updates: ["message", "callback_query"],
  });
  if (!updates) return;
  for (const u of updates) {
    lastUpdateId = Math.max(lastUpdateId, u.update_id);
    try {
      if (u.callback_query) await handleCallback(u.callback_query);
      else if (u.message) await handleMessage(u.message);
    } catch (e) {
      logger.error({ err: e }, "Failed to process update");
    }
  }
}

export function startBot() {
  if (!TOKEN) {
    logger.warn("TELEGRAM_BOT_TOKEN not set; bot is disabled");
    return;
  }
  // Avoid double-polling: production by default does NOT poll (dev does).
  // Override by setting BOT_POLLING=on or BOT_POLLING=off explicitly.
  const explicit = (process.env["BOT_POLLING"] || "").toLowerCase();
  const isProd = process.env["NODE_ENV"] === "production";
  const enabled = explicit === "on" ? true : explicit === "off" ? false : !isProd;
  if (!enabled) {
    logger.info("Telegram bot polling disabled in this environment (set BOT_POLLING=on to enable)");
    return;
  }
  if (polling) return;
  polling = true;
  void getBotUsername();
  // Best-effort: clear webhook + drop any orphan getUpdates from previous crashed runs.
  void call("deleteWebhook", { drop_pending_updates: false });
  const loop = async () => {
    while (polling) {
      try {
        await pollOnce();
      } catch (e) {
        logger.error({ err: e }, "Bot poll error");
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  };
  void loop();
  logger.info("Telegram bot polling started");
}
