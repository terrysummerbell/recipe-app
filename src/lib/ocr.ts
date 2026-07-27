import OpenAI from "openai";
import { z } from "zod";

const extractedRecipeSchema = z.object({
  title: z.string().nullable().optional(),
  content: z.string().min(1),
  bookTitle: z.string().nullable().optional(),
  bookAuthor: z.string().nullable().optional(),
});

export type ExtractedRecipe = z.infer<typeof extractedRecipeSchema>;

const EXTRACTION_PROMPT = `You are reading a photo or screenshot of a recipe (from a cookbook, handwritten note, or device screen).

Extract all readable recipe text accurately. Return a JSON object with:
- "title": the recipe name if visible, otherwise null
- "content": the full recipe as plain text, preserving structure with line breaks for ingredients and steps. Include ingredients, quantities, method/instructions, servings, times, and notes when present. Do not invent missing text.
- "bookTitle": cookbook or publication title if visible, otherwise null
- "bookAuthor": author if visible, otherwise null

If the image is not a recipe or has no readable text, still return JSON with content explaining that no recipe text could be read.`;

export async function extractRecipeTextFromImage(input: {
  imageBase64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
}): Promise<ExtractedRecipe> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "OPENAI_API_KEY is not configured. Add it to .env.local to enable recipe text extraction.",
    );
  }

  const openai = new OpenAI({ apiKey });

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: EXTRACTION_PROMPT },
          {
            type: "image_url",
            image_url: {
              url: `data:${input.mimeType};base64,${input.imageBase64}`,
              detail: "high",
            },
          },
        ],
      },
    ],
  });

  const raw = response.choices[0]?.message?.content;
  if (!raw) {
    throw new Error("No text could be extracted from the image.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Failed to parse extracted recipe text.");
  }

  return extractedRecipeSchema.parse(parsed);
}
