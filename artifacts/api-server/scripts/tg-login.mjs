#!/usr/bin/env node
import readline from "node:readline";
import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions/index.js";

const apiId = parseInt(process.env.TELEGRAM_API_ID ?? "0", 10);
const apiHash = process.env.TELEGRAM_API_HASH ?? "";

if (!apiId || !apiHash) {
  console.error("ERROR: TELEGRAM_API_ID and TELEGRAM_API_HASH must be set as secrets first.");
  process.exit(1);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((res) => rl.question(q, (a) => res(a.trim())));

(async () => {
  const session = new StringSession("");
  const client = new TelegramClient(session, apiId, apiHash, {
    connectionRetries: 5,
  });

  console.log("\nTelegram login — answer prompts to generate TELEGRAM_SESSION.\n");

  await client.start({
    phoneNumber: () => ask("Phone (with country code, e.g. +998901234567): "),
    password: () => ask("2FA password (if set, otherwise press Enter): "),
    phoneCode: () => ask("Code from Telegram: "),
    onError: (err) => { console.error(err); },
  });

  const str = client.session.save();
  console.log("\n=== TELEGRAM_SESSION ===\n");
  console.log(str);
  console.log("\n=== Copy the string above and add it as a secret named TELEGRAM_SESSION ===\n");

  await client.disconnect();
  rl.close();
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
