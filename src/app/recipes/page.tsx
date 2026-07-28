import { auth } from "@clerk/nextjs/server";
import { and, asc, desc, eq, exists, ilike, or, sql } from "drizzle-orm";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { db } from "@/db";
import { recipeTags, recipes, tags } from "@/db/schema";
import { RecipeSearch } from "./recipe-search";

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function escapeIlike(value: string) {
  return value.replace(/[%_\\]/g, "\\$&");
}

function getSearchQuery(
  searchParams: { [key: string]: string | string[] | undefined },
) {
  const raw = searchParams.q;
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value?.trim() ?? "";
}

type RecipesPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function RecipesPage({ searchParams }: RecipesPageProps) {
  const { userId } = await auth.protect();
  const query = getSearchQuery(await searchParams);
  const ownership = eq(recipes.clerkUserId, userId);

  const searchFilter =
    query.length > 0
      ? (() => {
          const pattern = `%${escapeIlike(query)}%`;
          return or(
            ilike(recipes.title, pattern),
            ilike(recipes.content, pattern),
            ilike(recipes.bookTitle, pattern),
            ilike(recipes.bookAuthor, pattern),
            exists(
              db
                .select({ one: sql`1` })
                .from(recipeTags)
                .innerJoin(tags, eq(recipeTags.tagId, tags.id))
                .where(
                  and(
                    eq(recipeTags.recipeId, recipes.id),
                    ilike(tags.name, pattern),
                  ),
                ),
            ),
          );
        })()
      : undefined;

  const recipeWhere = searchFilter
    ? and(ownership, searchFilter)
    : ownership;

  const [rows, tagRows] = await Promise.all([
    db
      .select({
        id: recipes.id,
        title: recipes.title,
        bookTitle: recipes.bookTitle,
        bookAuthor: recipes.bookAuthor,
        createdAt: recipes.createdAt,
      })
      .from(recipes)
      .where(recipeWhere)
      .orderBy(desc(recipes.createdAt)),
    db
      .select({
        recipeId: recipeTags.recipeId,
        tagName: tags.name,
      })
      .from(recipeTags)
      .innerJoin(tags, eq(recipeTags.tagId, tags.id))
      .innerJoin(recipes, eq(recipeTags.recipeId, recipes.id))
      .where(ownership)
      .orderBy(asc(tags.name)),
  ]);

  const tagsByRecipe = new Map<string, string[]>();
  for (const row of tagRows) {
    const existing = tagsByRecipe.get(row.recipeId) ?? [];
    existing.push(row.tagName);
    tagsByRecipe.set(row.recipeId, existing);
  }

  const hasQuery = query.length > 0;

  const summary = (() => {
    if (!hasQuery && rows.length === 0) {
      return "No recipes yet — upload a photo to get started.";
    }
    if (hasQuery && rows.length === 0) {
      return `No recipes matching “${query}”`;
    }
    if (hasQuery) {
      return `${rows.length} ${rows.length === 1 ? "result" : "results"} for “${query}”`;
    }
    return `${rows.length} saved ${rows.length === 1 ? "recipe" : "recipes"}`;
  })();

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col px-6 py-10 sm:py-14">
        <div className="flex flex-col gap-6 rounded-3xl border border-white/60 bg-white/90 p-6 shadow-xl shadow-black/10 backdrop-blur-xl animate-[fade-in_0.6s_ease-out_both] sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <h1 className="font-[family-name:var(--font-racing-sans-one)] text-3xl font-semibold tracking-tight text-[oklch(0.28_0.04_305)] sm:text-4xl">
                Your recipes
              </h1>
              <p className="text-base text-[oklch(0.42_0.03_305)]">{summary}</p>
            </div>
            <Link
              href="/recipes/new"
              className="inline-flex h-11 shrink-0 items-center justify-center rounded-md bg-[oklch(0.32_0.05_305)] px-6 text-sm font-medium text-white transition-colors hover:bg-[oklch(0.28_0.05_305)]"
            >
              Upload New Recipe
            </Link>
          </div>

          <RecipeSearch initialQuery={query} />

          {!hasQuery && rows.length === 0 ? (
            <div className="flex flex-col items-start gap-4 border-t border-[oklch(0.32_0.05_305)/12] pt-8">
              <p className="text-sm text-[oklch(0.45_0.03_305)]">
                Photos of cookbook pages and screenshots work best.
              </p>
              <Link
                href="/"
                className="inline-flex h-11 items-center justify-center rounded-md border border-[oklch(0.32_0.05_305)/20] bg-white/70 px-6 text-sm font-medium text-[oklch(0.32_0.05_305)] transition-colors hover:bg-white"
              >
                Back home
              </Link>
            </div>
          ) : rows.length === 0 ? (
            <div className="border-t border-[oklch(0.32_0.05_305)/12] pt-8">
              <p className="text-sm text-[oklch(0.45_0.03_305)]">
                Try a different term, or clear the search to see all recipes.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[oklch(0.32_0.05_305)/12] border-t border-[oklch(0.32_0.05_305)/12]">
              {rows.map((recipe) => {
                const title = recipe.title?.trim() || "Untitled recipe";
                const source = [recipe.bookTitle, recipe.bookAuthor]
                  .filter(Boolean)
                  .join(" · ");
                const recipeTagNames = tagsByRecipe.get(recipe.id) ?? [];

                return (
                  <li key={recipe.id}>
                    <Link
                      href={`/recipes/${recipe.id}`}
                      className="group flex flex-col gap-1 py-4 transition-colors hover:bg-[oklch(0.32_0.05_305)/4] sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                    >
                      <div className="min-w-0 space-y-1">
                        <h2 className="text-lg font-medium text-[oklch(0.28_0.04_305)] group-hover:text-[oklch(0.32_0.05_305)]">
                          {title}
                        </h2>
                        {source ? (
                          <p className="truncate text-sm text-[oklch(0.45_0.03_305)]">
                            {source}
                          </p>
                        ) : null}
                        {recipeTagNames.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {recipeTagNames.map((tagName) => (
                              <Badge key={tagName} variant="tag">
                                {tagName}
                              </Badge>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      <time
                        dateTime={recipe.createdAt.toISOString()}
                        className="shrink-0 text-sm text-[oklch(0.5_0.02_305)]"
                      >
                        {formatDate(recipe.createdAt)}
                      </time>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </main>
    </div>
  );
}
