"use client";

import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState, useTransition } from "react";

type RecipeSearchProps = {
  initialQuery: string;
};

export function RecipeSearch({ initialQuery }: RecipeSearchProps) {
  const router = useRouter();
  const inputId = useId();
  const [query, setQuery] = useState(initialQuery);
  const [prevInitialQuery, setPrevInitialQuery] = useState(initialQuery);
  const [isPending, startTransition] = useTransition();

  // Keep the input in sync when the URL query changes (e.g. back/forward).
  if (initialQuery !== prevInitialQuery) {
    setPrevInitialQuery(initialQuery);
    setQuery(initialQuery);
  }

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed === initialQuery.trim()) return;

    const timeout = window.setTimeout(() => {
      startTransition(() => {
        const params = new URLSearchParams();
        if (trimmed) params.set("q", trimmed);
        const href = params.size > 0 ? `/recipes?${params.toString()}` : "/recipes";
        router.replace(href);
      });
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [query, initialQuery, router]);

  function clearSearch() {
    setQuery("");
    startTransition(() => {
      router.replace("/recipes");
    });
  }

  return (
    <div
      role="search"
      className="relative animate-[fade-in_0.5s_ease-out_both]"
    >
      <label htmlFor={inputId} className="sr-only">
        Search recipes
      </label>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[oklch(0.5_0.02_305)]"
      />
      <input
        id={inputId}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search recipes…"
        autoComplete="off"
        className="h-11 w-full rounded-md border border-[oklch(0.32_0.05_305)/20] bg-white/80 py-2 pr-10 pl-10 text-sm text-[oklch(0.28_0.04_305)] placeholder:text-[oklch(0.55_0.02_305)] outline-none transition-colors focus:border-[oklch(0.32_0.05_305)/45] [&::-webkit-search-cancel-button]:hidden"
        aria-busy={isPending}
      />
      {query ? (
        <button
          type="button"
          onClick={clearSearch}
          className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-[oklch(0.5_0.02_305)] transition-colors hover:bg-[oklch(0.32_0.05_305)/8] hover:text-[oklch(0.32_0.05_305)]"
          aria-label="Clear search"
        >
          <X className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
