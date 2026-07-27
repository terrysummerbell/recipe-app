"use server";

import { auth } from "@clerk/nextjs/server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { recipeTags, recipes, tags } from "@/db/schema";

const recipeIdSchema = z.string().uuid();

const addTagToRecipeSchema = z.object({
  recipeId: recipeIdSchema,
  name: z
    .string()
    .trim()
    .min(1, "Tag name is required")
    .max(100)
    .transform((value) => value.toLowerCase()),
});

const removeTagFromRecipeSchema = z.object({
  recipeId: recipeIdSchema,
  tagId: z.string().uuid(),
});

export type AddTagToRecipeInput = z.infer<typeof addTagToRecipeSchema>;
export type RemoveTagFromRecipeInput = z.infer<
  typeof removeTagFromRecipeSchema
>;

export type TagActionResult =
  | { ok: true; tag: { id: string; name: string } }
  | { ok: false; error: string };

async function requireOwnedRecipe(recipeId: string, userId: string) {
  const [recipe] = await db
    .select({ id: recipes.id })
    .from(recipes)
    .where(and(eq(recipes.id, recipeId), eq(recipes.clerkUserId, userId)))
    .limit(1);

  return recipe ?? null;
}

export async function addTagToRecipe(
  input: AddTagToRecipeInput,
): Promise<TagActionResult> {
  const { userId } = await auth();
  if (!userId) {
    return { ok: false, error: "You must be signed in to add tags." };
  }

  const parsed = addTagToRecipeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Enter a valid tag name (1–100 characters)." };
  }

  const { recipeId, name } = parsed.data;

  const recipe = await requireOwnedRecipe(recipeId, userId);
  if (!recipe) {
    return { ok: false, error: "Recipe not found." };
  }

  try {
    let [tag] = await db
      .select({ id: tags.id, name: tags.name })
      .from(tags)
      .where(and(eq(tags.clerkUserId, userId), eq(tags.name, name)))
      .limit(1);

    if (!tag) {
      [tag] = await db
        .insert(tags)
        .values({ clerkUserId: userId, name })
        .returning({ id: tags.id, name: tags.name });
    }

    if (!tag) {
      return { ok: false, error: "Failed to create tag." };
    }

    await db
      .insert(recipeTags)
      .values({ recipeId, tagId: tag.id })
      .onConflictDoNothing();

    revalidatePath("/recipes");
    revalidatePath(`/recipes/${recipeId}`);

    return { ok: true, tag };
  } catch {
    return { ok: false, error: "Something went wrong while adding the tag." };
  }
}

export type RemoveTagActionResult =
  | { ok: true }
  | { ok: false; error: string };

export async function removeTagFromRecipe(
  input: RemoveTagFromRecipeInput,
): Promise<RemoveTagActionResult> {
  const { userId } = await auth();
  if (!userId) {
    return { ok: false, error: "You must be signed in to remove tags." };
  }

  const parsed = removeTagFromRecipeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid tag selection." };
  }

  const { recipeId, tagId } = parsed.data;

  const recipe = await requireOwnedRecipe(recipeId, userId);
  if (!recipe) {
    return { ok: false, error: "Recipe not found." };
  }

  const [tag] = await db
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .where(and(eq(tags.id, tagId), eq(tags.clerkUserId, userId)))
    .limit(1);

  if (!tag) {
    return { ok: false, error: "Tag not found." };
  }

  try {
    await db
      .delete(recipeTags)
      .where(
        and(eq(recipeTags.recipeId, recipeId), eq(recipeTags.tagId, tagId)),
      );

    revalidatePath("/recipes");
    revalidatePath(`/recipes/${recipeId}`);

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Something went wrong while removing the tag.",
    };
  }
}
