"use client";

import { startTransition, useId, useState } from "react";
import { updateRecipeTitle } from "@/actions/recipes";

type RecipeTitleEditorProps = {
  recipeId: string;
  initialTitle: string | null;
};

export function RecipeTitleEditor({
  recipeId,
  initialTitle,
}: RecipeTitleEditorProps) {
  const inputId = useId();
  const [title, setTitle] = useState(initialTitle?.trim() ?? "");
  const [draft, setDraft] = useState(title);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const displayTitle = title.trim() || "Untitled recipe";

  function startEditing() {
    if (pending) return;
    setDraft(title);
    setError(null);
    setEditing(true);
  }

  function cancelEditing() {
    if (pending) return;
    setDraft(title);
    setError(null);
    setEditing(false);
  }

  function saveTitle() {
    if (pending) return;

    const nextTitle = draft.trim();
    if (nextTitle === title.trim()) {
      setEditing(false);
      setError(null);
      return;
    }

    setError(null);
    setPending(true);

    startTransition(async () => {
      try {
        const result = await updateRecipeTitle({
          recipeId,
          title: nextTitle,
        });
        if (!result.ok) {
          setError(result.error);
          return;
        }

        setTitle(result.title?.trim() ?? "");
        setDraft(result.title?.trim() ?? "");
        setEditing(false);
      } catch {
        setError("Something went wrong while updating the title.");
      } finally {
        setPending(false);
      }
    });
  }

  if (!editing) {
    return (
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="font-[family-name:var(--font-racing-sans-one)] text-3xl font-semibold tracking-tight text-[oklch(0.28_0.04_305)] sm:text-4xl">
          {displayTitle}
        </h1>
        <button
          type="button"
          onClick={startEditing}
          className="text-sm font-medium text-[oklch(0.45_0.04_305)] transition-colors hover:text-[oklch(0.32_0.05_305)]"
        >
          Edit title
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-center"
        onSubmit={(event) => {
          event.preventDefault();
          saveTitle();
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          Recipe title
        </label>
        <input
          id={inputId}
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          maxLength={500}
          placeholder="Untitled recipe"
          disabled={pending}
          autoFocus
          className="h-11 w-full rounded-md border border-[oklch(0.32_0.05_305)/20] bg-white/80 px-3 font-[family-name:var(--font-racing-sans-one)] text-xl tracking-tight text-[oklch(0.28_0.04_305)] placeholder:text-[oklch(0.55_0.02_305)] outline-none transition-colors focus:border-[oklch(0.32_0.05_305)/45] disabled:opacity-50 sm:flex-1 sm:text-2xl"
        />
        <div className="flex shrink-0 gap-2">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-11 items-center justify-center rounded-md bg-[oklch(0.32_0.05_305)] px-5 text-sm font-medium text-white transition-colors hover:bg-[oklch(0.28_0.05_305)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending ? "Saving…" : "Save"}
          </button>
          <button
            type="button"
            onClick={cancelEditing}
            disabled={pending}
            className="inline-flex h-11 items-center justify-center rounded-md border border-[oklch(0.32_0.05_305)/20] bg-white/70 px-5 text-sm font-medium text-[oklch(0.32_0.05_305)] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </form>
      {error ? (
        <p role="alert" className="text-sm text-[oklch(0.5_0.16_25)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
