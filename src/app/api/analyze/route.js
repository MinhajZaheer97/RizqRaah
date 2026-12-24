import { NextResponse } from "next/server";
import {
  aiAnalyzeRequestSchema,
  aiAnalyzeResultSchema,
} from "@/lib/validation/schemas";

const GEMINI_TIMEOUT_MS = 12_000;
const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

const SYSTEM_PROMPT = `You are a food rescue intake assistant for RizqRaah in Karachi, Pakistan.
Parse Roman Urdu, Urdu, or English text and/or an attached food photo into STRICT JSON with NO markdown fences and NO extra keys:
{
  "title": "concise English batch title (3-8 words)",
  "description": "1 short practical description",
  "category": "Cooked" | "Bakery" | "Dry" | "Ration",
  "storage_type": "Hot" | "Packed" | "Dry",
  "estimated_servings": integer >= 10 (e.g., 1 standard biryani deg ~= 50 servings if not specified),
  "packaging_count": integer >= 1,
  "expiry_hours_from_now": number between 0.5 and 48 (cooked food defaults to 2-3 hours),
  "expiry_risk": "low" | "medium" | "high",
  "hygiene_notes": "short actionable packaging & safety checklist"
}`;

function stripMarkdownFences(raw) {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, fallback: true, error: "Invalid request payload. Enter details manually." },
      { status: 400 }
    );
  }

  const reqParsed = aiAnalyzeRequestSchema.safeParse(body);
  if (!reqParsed.success) {
    return NextResponse.json(
      {
        ok: false,
        fallback: true,
        error: reqParsed.error.issues[0]?.message ?? "Provide text or a food photo.",
      },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      ok: false,
      fallback: true,
      error: "GEMINI_API_KEY is not configured yet. Please fill the form manually.",
    });
  }

  const { text, imageBase64, mimeType } = reqParsed.data;
  const pktNow = new Intl.DateTimeFormat("en-PK", {
    timeZone: "Asia/Karachi",
    dateStyle: "full",
    timeStyle: "short",
  }).format(new Date());

  const parts = [
    {
      text: `${SYSTEM_PROMPT}\n\nCurrent local time in Karachi (Asia/Karachi, PKT): ${pktNow}.\nCalculate "expiry_hours_from_now" accurately relative to this current PKT time (if the mentioned time like "raat 11 baje tak" has already passed today, assume the next upcoming occurrence).\n\nUser input: ${text || "Analyze the attached food photo."}`,
    },
  ];

  if (imageBase64) {
    const cleanBase64 = imageBase64.includes(",")
      ? imageBase64.split(",")[1]
      : imageBase64;
    parts.push({
      inline_data: {
        mime_type: mimeType,
        data: cleanBase64,
      },
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const response = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      return NextResponse.json({
        ok: false,
        fallback: true,
        error: `AI intake unavailable (HTTP ${response.status}). Continue with manual entry.`,
      });
    }

    const payload = await response.json();
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json({
        ok: false,
        fallback: true,
        error: "AI returned an empty response. Please fill the form manually.",
      });
    }

    let jsonCandidate;
    try {
      jsonCandidate = JSON.parse(stripMarkdownFences(rawText));
    } catch {
      return NextResponse.json({
        ok: false,
        fallback: true,
        error: "AI response could not be parsed as JSON. Please fill the form manually.",
      });
    }

    const parsedResult = aiAnalyzeResultSchema.safeParse(jsonCandidate);
    if (!parsedResult.success) {
      return NextResponse.json({
        ok: false,
        fallback: true,
        error: "AI fields did not pass validation. Please enter batch details manually.",
      });
    }

    return NextResponse.json({
      ok: true,
      fallback: false,
      data: parsedResult.data,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return NextResponse.json({
      ok: false,
      fallback: true,
      error: isAbort
        ? "AI analysis timed out. Please fill the form manually."
        : "Network error reaching AI intake. Please fill the form manually.",
    });
  } finally {
    clearTimeout(timeout);
  }
}
