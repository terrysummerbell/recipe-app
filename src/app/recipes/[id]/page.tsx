import { auth } from "@clerk/nextjs/server";
import { and, asc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { recipeTags, recipes, tags } from "@/db/schema";
import { DeleteRecipeButton } from "./delete-recipe-button";
import { RecipeTagsEditor } from "./recipe-tags-editor";
import { RecipeTitleEditor } from "./recipe-title-editor";

type RecipeDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function RecipeDetailPage({
  params,
}: RecipeDetailPageProps) {
  const { userId } = await auth.protect();
  const { id } = await params;

  const [recipe] = await db
    .select({
      id: recipes.id,
      title: recipes.title,
      content: recipes.content,
      bookTitle: recipes.bookTitle,
      bookAuthor: recipes.bookAuthor,
      createdAt: recipes.createdAt,
    })
    .from(recipes)
    .where(and(eq(recipes.id, id), eq(recipes.clerkUserId, userId)))
    .limit(1);

  if (!recipe) {
    notFound();
  }

  const [recipeTagRows, availableTags] = await Promise.all([
    db
      .select({ id: tags.id, name: tags.name })
      .from(recipeTags)
      .innerJoin(tags, eq(recipeTags.tagId, tags.id))
      .where(
        and(eq(recipeTags.recipeId, recipe.id), eq(tags.clerkUserId, userId)),
      )
      .orderBy(asc(tags.name)),
    db
      .select({ id: tags.id, name: tags.name })
      .from(tags)
      .where(eq(tags.clerkUserId, userId))
      .orderBy(asc(tags.name)),
  ]);

  const source = [recipe.bookTitle, recipe.bookAuthor]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col px-6 py-10 sm:py-14">
        <div className="flex flex-col gap-6 rounded-3xl border border-white/60 bg-white/90 p-6 shadow-xl shadow-black/10 backdrop-blur-xl animate-[fade-in_0.6s_ease-out_both] sm:p-8">
          <div className="space-y-2">
            <Link
              href="/recipes"
              className="text-sm font-medium text-[oklch(0.45_0.04_305)] transition-colors hover:text-[oklch(0.32_0.05_305)]"
            >
              ← Your recipes
            </Link>
            <RecipeTitleEditor
              recipeId={recipe.id}
              initialTitle={recipe.title}
            />
            {source ? (
              <p className="text-sm text-[oklch(0.42_0.03_305)]">{source}</p>
            ) : null}
          </div>

          <RecipeTagsEditor
            recipeId={recipe.id}
            initialTags={recipeTagRows}
            availableTags={availableTags}
          />

          <pre className="max-h-[min(70vh,40rem)] overflow-auto whitespace-pre-wrap rounded-md border border-[oklch(0.32_0.05_305)/15] bg-white/80 p-4 text-left text-sm leading-relaxed text-[oklch(0.28_0.03_305)]">
            {recipe.content}
          </pre>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link
                href="/recipes/new"
                className="inline-flex h-11 items-center justify-center rounded-md bg-[oklch(0.32_0.05_305)] px-6 text-sm font-medium text-white transition-colors hover:bg-[oklch(0.28_0.05_305)]"
              >
                Upload another
              </Link>
              <Link
                href="/recipes"
                className="inline-flex h-11 items-center justify-center rounded-md border border-[oklch(0.32_0.05_305)/20] bg-white/70 px-6 text-sm font-medium text-[oklch(0.32_0.05_305)] transition-colors hover:bg-white"
              >
                Back to list
              </Link>
            </div>
            <DeleteRecipeButton
              recipeId={recipe.id}
              recipeTitle={recipe.title}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
