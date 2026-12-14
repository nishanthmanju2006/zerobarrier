import "dotenv/config";
import express, { type Request, type Response } from "express";
import path from "path";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = "gemini-4-hydrogen";

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please add it in Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("GEMINI_API_KEY is not configured")) {
    return { status: 500, message: raw };
  }
  if (raw.includes("PERMISSION_DENIED") || raw.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message:
        "Gemini API key is invalid or missing permissions. Please verify your key in Settings > Secrets.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message:
        "Gemini API rate limit reached. Please wait a moment and try again.",
    };
  }
  return {
    status: 502,
    message: raw || "Failed to communicate with Gemini API.",
  };
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  // Health check
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // 1. Extract text from uploaded image or PDF using Gemini multimodal
  app.post("/api/extract", async (req: Request, res: Response) => {
    try {
      const { base64Data, mimeType, fileName } = req.body ?? {};
      if (
        typeof base64Data !== "string" ||
        !base64Data.trim() ||
        typeof mimeType !== "string"
      ) {
        return res
          .status(400)
          .json({ error: "Missing file data or mimeType for extraction." });
      }

      const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/jpg",
        "image/webp",
        "image/gif",
        "application/pdf",
      ];
      if (!allowedTypes.includes(mimeType.toLowerCase())) {
        return res.status(400).json({
          error: `Unsupported file type "${mimeType}". Upload a PNG, JPG, WEBP, or PDF file.`,
        });
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType === "image/jpg" ? "image/jpeg" : mimeType,
                data: base64Data,
              },
            },
            {
              text: `Extract all readable lesson text from this uploaded file (${fileName || "document"}) accurately in natural reading order. Preserve headings, paragraphs, and factual details. Do not add commentary or extra facts—return only the extracted lesson text.`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const extracted = (response.text ?? "").trim();
      if (!extracted) {
        return res.status(422).json({
          error:
            "No readable text was found in this file. Try a clearer image or paste the lesson text directly.",
        });
      }

      return res.json({ text: extracted });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // 2. Transform lesson for the learner profile
  app.post("/api/transform", async (req: Request, res: Response) => {
    try {
      const { sourceText, profile } = req.body ?? {};
      if (typeof sourceText !== "string" || sourceText.trim().length < 20) {
        return res.status(400).json({
          error: "Please provide at least 20 characters of lesson text.",
        });
      }
      if (!profile || typeof profile !== "object") {
        return res.status(400).json({ error: "Learner profile is required." });
      }

      const needsList: string[] = Array.isArray(profile.needs)
        ? profile.needs
        : ["None"];
      const language = profile.language || "English";
      const readingLevel = Number(profile.readingLevel) || 6;
      const chunkSize = profile.chunkSize || "Medium";

      const chunkGuide =
        chunkSize === "Short"
          ? "Keep each chunk very brief: 2 to 3 short sentences per chunk, producing more focused chunks."
          : chunkSize === "Long"
          ? "Each chunk may cover a fuller subtopic: 5 to 7 clear sentences per chunk."
          : "Keep each chunk balanced: 3 to 5 clear sentences per chunk.";

      const systemInstruction = `You are an accessibility-focused educational editor. Rewrite the lesson for the learner profile provided. Rules:
1. Preserve every factual claim. Never add facts not present in the source.
2. Use short, concrete sentences. Define each technical term the first time it appears in plain words.
3. Write all output (title, summary, chunk titles, chunk text, key term meanings, and examples) in ${language} at a Grade ${readingLevel} reading level.
4. Chunking requirement (${chunkSize}): ${chunkGuide}
5. Adapt structure and wording to the learner's accessibility needs (${needsList.join(", ")}):
- Dyslexia: clear concrete phrasing, avoid complex nested clauses or rare words.
- ADHD: one clear idea per chunk, direct opening sentence.
- Autism: strictly literal, unambiguous language; avoid idioms, sarcasm, or vague metaphors.
- Low vision / Hearing loss: self-contained text with no visual-only cues; clear descriptive phrasing suitable for captions and screen readers.
- Cognitive/learning difference: step-by-step plain reasoning with simple everyday examples grounded strictly in the source facts.
6. Each chunk MUST include: title, text, keyTerms (terms from that chunk with simple 1-sentence meanings), and one concrete example derived strictly from the source lesson.`;

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Transform the following source lesson according to the learner profile.\n\nSOURCE LESSON:\n${sourceText.trim()}`,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: "A short, clear title for the adapted lesson.",
              },
              summary: {
                type: Type.STRING,
                description:
                  "A short 2-3 sentence summary of the lesson at the target reading level.",
              },
              chunks: {
                type: Type.ARRAY,
                description:
                  "Ordered learning chunks covering every factual claim from the source lesson.",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: {
                      type: Type.STRING,
                      description: "Clear heading for this chunk.",
                    },
                    text: {
                      type: Type.STRING,
                      description:
                        "Adapted lesson text using short, concrete sentences.",
                    },
                    keyTerms: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          term: { type: Type.STRING },
                          meaning: {
                            type: Type.STRING,
                            description: "Simple plain-language definition.",
                          },
                        },
                        required: ["term", "meaning"],
                      },
                    },
                    example: {
                      type: Type.STRING,
                      description:
                        "One concrete example grounded strictly in the source lesson's facts.",
                    },
                  },
                  required: ["title", "text", "keyTerms", "example"],
                },
              },
            },
            required: ["title", "summary", "chunks"],
          },
        },
      });

      const jsonText = (response.text ?? "{}").trim();
      const parsed = JSON.parse(jsonText);
      const chunksWithIds = Array.isArray(parsed.chunks)
        ? parsed.chunks.map((c: Record<string, unknown>, idx: number) => ({
            id: `chunk-${idx + 1}`,
            title: String(c.title ?? `Section ${idx + 1}`),
            text: String(c.text ?? ""),
            keyTerms: Array.isArray(c.keyTerms) ? c.keyTerms : [],
            example: String(c.example ?? ""),
          }))
        : [];

      if (chunksWithIds.length === 0) {
        return res.status(502).json({
          error: "Gemini returned an empty lesson structure. Please try again.",
        });
      }

      return res.json({
        title: String(parsed.title ?? "Adapted Lesson"),
        summary: String(parsed.summary ?? ""),
        chunks: chunksWithIds,
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // 3. Verify adapted lesson against source lesson
  app.post("/api/verify", async (req: Request, res: Response) => {
    try {
      const { sourceText, adaptedLesson, profile } = req.body ?? {};
      if (typeof sourceText !== "string" || !adaptedLesson) {
        return res.status(400).json({
          error: "Source text and adapted lesson are required for verification.",
        });
      }

      const readingLevel = Number(profile?.readingLevel) || 6;
      const language = profile?.language || "English";

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Compare the ORIGINAL SOURCE LESSON against the ADAPTED VERSION (target: ${language}, Grade ${readingLevel}).

ORIGINAL SOURCE LESSON:
${sourceText.trim()}

ADAPTED VERSION:
Title: ${adaptedLesson.title}
Summary: ${adaptedLesson.summary}
Chunks:
${(adaptedLesson.chunks || [])
  .map(
    (c: { title: string; text: string; example: string }, i: number) =>
      `[${i + 1}] ${c.title}\nText: ${c.text}\nExample: ${c.example}`
  )
  .join("\n\n")}

Audit carefully for:
1. missingFacts: Important factual claims in the original source that were omitted or lost.
2. unsupportedClaims: Statements or details in the adapted version that were invented or are not supported by the original source.
3. tooComplexSentences: Any sentences in the adapted version that are too long, abstract, or complex for Grade ${readingLevel}.
4. confidenceScore: A calibrated decimal score from 0.0 to 1.0 representing factual accuracy, completeness, and accessibility fit (e.g., 0.92 if faithful and clear; below 0.70 if facts are missing, altered, or unsupported).
5. verificationSummary: A short 1-2 sentence summary for a reviewing teacher.`,
        config: {
          systemInstruction:
            "You are a strict educational quality and fact-verification auditor. Be accurate and concise. Return valid JSON matching the schema.",
          responseMimeType: "application/json",
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              missingFacts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              unsupportedClaims: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              tooComplexSentences: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              confidenceScore: {
                type: Type.NUMBER,
                description: "Score between 0 and 1.",
              },
              verificationSummary: {
                type: Type.STRING,
              },
            },
            required: [
              "missingFacts",
              "unsupportedClaims",
              "tooComplexSentences",
              "confidenceScore",
              "verificationSummary",
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      const score = Math.max(
        0,
        Math.min(1, Number(parsed.confidenceScore ?? 0.8))
      );

      return res.json({
        missingFacts: Array.isArray(parsed.missingFacts)
          ? parsed.missingFacts
          : [],
        unsupportedClaims: Array.isArray(parsed.unsupportedClaims)
          ? parsed.unsupportedClaims
          : [],
        tooComplexSentences: Array.isArray(parsed.tooComplexSentences)
          ? parsed.tooComplexSentences
          : [],
        confidenceScore: Number(score.toFixed(2)),
        verificationSummary: String(
          parsed.verificationSummary ?? "Verification completed."
        ),
      });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  // 4. Generate comprehension quiz (3 to 5 MCQs)
  app.post("/api/quiz", async (req: Request, res: Response) => {
    try {
      const { chunks, profile } = req.body ?? {};
      if (!Array.isArray(chunks) || chunks.length === 0) {
        return res
          .status(400)
          .json({ error: "Lesson chunks are required to generate a quiz." });
      }

      const language = profile?.language || "English";
      const readingLevel = Number(profile?.readingLevel) || 6;
      const questionCount = Math.min(5, Math.max(3, chunks.length));

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Generate ${questionCount} multiple-choice comprehension questions strictly from these lesson chunks.
Write the questions, 4 options per question, and a one-line explanation in ${language} at a Grade ${readingLevel} reading level.

CHUNKS:
${chunks
  .map(
    (c: { title: string; text: string; example: string }, idx: number) =>
      `Chunk ${idx + 1} (${c.title}): ${c.text} Example: ${c.example}`
  )
  .join("\n\n")}`,
        config: {
          systemInstruction:
            "You are an accessible educational assessment writer. Use clear, literal questions testing understanding of the provided chunks only. Each question must have exactly 4 options, a valid correctIndex (0-3), and a concise one-line explanation.",
          responseMimeType: "application/json",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanation: {
                      type: Type.STRING,
                      description: "A concise one-line explanation.",
                    },
                  },
                  required: [
                    "question",
                    "options",
                    "correctIndex",
                    "explanation",
                  ],
                },
              },
            },
            required: ["questions"],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      const questions = Array.isArray(parsed.questions)
        ? parsed.questions.slice(0, 5).map((q: Record<string, unknown>) => {
            const opts = Array.isArray(q.options)
              ? q.options.map(String).slice(0, 4)
              : ["Option A", "Option B", "Option C", "Option D"];
            const idx = Number(q.correctIndex);
            return {
              question: String(q.question ?? ""),
              options: opts,
              correctIndex:
                Number.isInteger(idx) && idx >= 0 && idx < opts.length
                  ? idx
                  : 0,
              explanation: String(q.explanation ?? ""),
            };
          })
        : [];

      if (questions.length === 0) {
        return res
          .status(502)
          .json({ error: "Could not generate quiz questions. Try again." });
      }

      return res.json({ questions });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      return res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AdaptLearn server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
