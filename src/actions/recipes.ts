"use server";

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { recipes } from "@/db/schema";
import { extractRecipeTextFromImage } from "@/lib/ocr";

const extractRecipeFromImageSchema = z.object({
  imageBase64: z.string().min(1).max(10_000_000),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  fileName: z.string().max(500).optional(),
  /** Optional user-provided title; preferred over OCR-extracted title */
  title: z.string().trim().max(500).optional(),
});

export type ExtractRecipeFromImageInput = z.infer<
  typeof extractRecipeFromImageSchema
>;

export type ExtractRecipeFromImageResult =
  | {
      ok: true;
      recipe: {
        id: string;
        title: string | null;
        content: string;
        bookTitle: string | null;
        bookAuthor: string | null;
      };
    }
  | {
      ok: false;
      error: string;
    };

export async function extractRecipeFromImage(
  input: ExtractRecipeFromImageInput,
): Promise<ExtractRecipeFromImageResult> {
  const { userId } = await auth();
  if (!userId) {
    return { ok: false, error: "You must be signed in to upload a recipe." };
  }

  const parsed = extractRecipeFromImageSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Invalid image upload. Use a JPG, PNG, or HEIC photo under 8MB.",
    };
  }

  try {
    const extracted = await extractRecipeTextFromImage({
      imageBase64: parsed.data.imageBase64,
      mimeType: parsed.data.mimeType,
    });

    const userTitle = parsed.data.title?.trim() || null;
    const extractedTitle = extracted.title?.trim() || null;

    const [recipe] = await db
      .insert(recipes)
      .values({
        clerkUserId: userId,
        title: userTitle || extractedTitle,
        content: extracted.content.trim(),
        bookTitle: extracted.bookTitle?.trim() || null,
        bookAuthor: extracted.bookAuthor?.trim() || null,
      })
      .returning({
        id: recipes.id,
        title: recipes.title,
        content: recipes.content,
        bookTitle: recipes.bookTitle,
        bookAuthor: recipes.bookAuthor,
      });

    if (!recipe) {
      return { ok: false, error: "Failed to save the extracted recipe." };
    }

    revalidatePath("/recipes");
    revalidatePath("/");

    return { ok: true, recipe };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Something went wrong while reading the recipe image.";
    return { ok: false, error: message };
  }
}
