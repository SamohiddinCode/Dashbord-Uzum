/**
 * Скрипт для получения строки Telegram MTProto сессии.
 * Запустите: node scripts/get-tg-session.mjs
 * Затем добавьте результат как секрет TELEGRAM_SESSION
 */
import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";
import * as readline from "readline";

const apiId = parseInt(process.env.TELEGRAM_API_ID ?? "0", 10);
const apiHash = process.env.TELEGRAM_API_HASH ?? "";

if (!apiId || !apiHash) {
  console.error("❌ Установите переменные TELEGRAM_API_ID и TELEGRAM_API_HASH");
  process.exit(1);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

const session = new StringSession("");
const client = new TelegramClient(session, apiId, apiHash, { connectionRetries: 5 });

await client.start({
  phoneNumber: async () => await ask("📱 Введите номер телефона (с кодом страны, напр. +998901234567): "),
  password: async () => await ask("🔐 Введите пароль 2FA (если есть, иначе Enter): "),
  phoneCode: async () => await ask("📨 Введите код из Telegram: "),
  onError: (err) => console.error("Ошибка:", err),
});

const sessionStr = client.session.save();
console.log("\n✅ Сессия получена!\n");
console.log("Добавьте в Replit Secrets:");
console.log(`TELEGRAM_SESSION = ${sessionStr}`);
console.log("\n(Это значение действительно бессрочно пока не выйдете из аккаунта)\n");

await client.disconnect();
rl.close();
