import { pgTable, text, serial, timestamp, integer, boolean, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tgMessagesTable = pgTable("tg_messages", {
  id: serial("id").primaryKey(),
  messageId: integer("message_id").notNull(),
  groupId: text("group_id").notNull(),
  groupTitle: text("group_title"),
  senderId: text("sender_id"),
  senderName: text("sender_name"),
  senderUsername: text("sender_username"),
  isBot: boolean("is_bot").notNull().default(false),
  text: text("text").notNull().default(""),
  date: timestamp("date", { withTimezone: true }).notNull(),
  isReply: boolean("is_reply").notNull().default(false),
  replyToMessageId: integer("reply_to_message_id"),
  replyToDate: timestamp("reply_to_date", { withTimezone: true }),
  slaMinutes: real("sla_minutes"),
  sentiment: text("sentiment"),
  sentimentScore: real("sentiment_score"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertTgMessageSchema = createInsertSchema(tgMessagesTable).omit({ id: true, createdAt: true });
export type InsertTgMessage = z.infer<typeof insertTgMessageSchema>;
export type TgMessage = typeof tgMessagesTable.$inferSelect;
