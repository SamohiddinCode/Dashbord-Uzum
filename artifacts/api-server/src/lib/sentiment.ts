import OpenAI from "openai";
import { logger } from "./logger.js";

const openai = new OpenAI({
  baseURL: process.env["AI_INTEGRATIONS_OPENAI_BASE_URL"],
  apiKey: process.env["AI_INTEGRATIONS_OPENAI_API_KEY"] ?? "dummy",
});

export type Sentiment = "positive" | "neutral" | "negative";

export interface SentimentResult {
  sentiment: Sentiment;
  score: number;
}

export async function analyzeSentiment(text: string): Promise<SentimentResult> {
  if (!text || text.trim().length < 3) {
    return { sentiment: "neutral", score: 0 };
  }

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "Analyze the sentiment of the message. Reply ONLY with JSON: {\"sentiment\": \"positive\"|\"neutral\"|\"negative\", \"score\": number}. Score is -1.0 (very negative) to +1.0 (very positive). 0 is neutral.",
        },
        { role: "user", content: text.slice(0, 500) },
      ],
      max_tokens: 60,
      temperature: 0,
    });

    const raw = response.choices[0]?.message?.content ?? "{}";
    const parsed = JSON.parse(raw);
    return {
      sentiment: parsed.sentiment ?? "neutral",
      score: typeof parsed.score === "number" ? parsed.score : 0,
    };
  } catch (err) {
    logger.warn({ err }, "Sentiment analysis failed, defaulting to neutral");
    return { sentiment: "neutral", score: 0 };
  }
}
