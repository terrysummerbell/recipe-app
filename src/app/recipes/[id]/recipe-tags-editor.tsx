"use client";

import { startTransition, useId, useState } from "react";
import {
  addTagToRecipe,
  removeTagFromRecipe,
} from "@/actions/tags";
import { Badge } from "@/components/ui/badge";

export type RecipeTag = {
  id: string;
  name: string;
};

type RecipeTagsEditorProps = {
  recipeId: string;
  initialTags: RecipeTag[];
  availableTags: RecipeTag[];
};

export function RecipeTagsEditor({
  recipeId,
  initialTags,
  availableTags,
}: RecipeTagsEditorProps) {
  const inputId = useId();
  const [tags, setTags] = useState(initialTags);
  const [allTags, setAllTags] = useState(availableTags);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const attachedIds = new Set(tags.map((tag) => tag.id));
  const suggestions = allTags.filter((tag) => !attachedIds.has(tag.id));

  function handleAdd(tagName: string) {
    const trimmed = tagName.trim();
    if (!trimmed || pending) return;

    setError(null);
    setPending(true);

    startTransition(async () => {
      try {
        const result = await addTagToRecipe({ recipeId, name: trimmed });
        if (!result.ok) {
          setError(result.error);
          return;
        }

        setTags((current) => {
          if (current.some((tag) => tag.id === result.tag.id)) return current;
          return [...current, result.tag].sort((a, b) =>
            a.name.localeCompare(b.name),
          );
        });
        setAllTags((current) => {
          if (current.some((tag) => tag.id === result.tag.id)) return current;
          return [...current, result.tag].sort((a, b) =>
            a.name.localeCompare(b.name),
          );
        });
        setName("");
      } catch {
        setError("Something went wrong while adding the tag.");
      } finally {
        setPending(false);
      }
    });
  }

  function handleRemove(tagId: string) {
    if (pending) return;

    setError(null);
    setPending(true);
    const previous = tags;
    setTags((current) => current.filter((tag) => tag.id !== tagId));

    startTransition(async () => {
      try {
        const result = await removeTagFromRecipe({ recipeId, tagId });
        if (!result.ok) {
          setTags(previous);
          setError(result.error);
        }
      } catch {
        setTags(previous);
        setError("Something went wrong while removing the tag.");
      } finally {
        setPending(false);
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <p className="text-sm font-medium text-[oklch(0.32_0.05_145)]">Tags</p>
        {tags.length === 0 ? (
          <p className="text-sm text-[oklch(0.5_0.02_145)]">
            No tags yet — add one below.
          </p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <li key={tag.id}>
                <Badge
                  variant="tag"
                  render={
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => handleRemove(tag.id)}
                      aria-label={`Remove tag ${tag.name}`}
                    />
                  }
                  className="h-auto gap-1.5 px-2.5 py-1 text-sm hover:border-[oklch(0.5_0.16_25)/35] hover:bg-[oklch(0.5_0.16_25)/10] hover:text-[oklch(0.45_0.14_25)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {tag.name}
                  <span aria-hidden className="opacity-60">
                    ×
                  </span>
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form
        className="flex flex-col gap-2 sm:flex-row sm:items-center"
        onSubmit={(event) => {
          event.preventDefault();
          handleAdd(name);
        }}
      >
        <label htmlFor={inputId} className="sr-only">
          Add a tag
        </label>
        <input
          id={inputId}
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={100}
          placeholder="e.g. dinner, vegan, quick"
          list={`${inputId}-suggestions`}
          disabled={pending}
          className="h-11 w-full rounded-md border border-[oklch(0.32_0.05_145)/20] bg-white/80 px-3 text-sm text-[oklch(0.28_0.04_145)] placeholder:text-[oklch(0.55_0.02_145)] outline-none transition-colors focus:border-[oklch(0.32_0.05_145)/45] disabled:opacity-50 sm:flex-1"
        />
        <datalist id={`${inputId}-suggestions`}>
          {suggestions.map((tag) => (
            <option key={tag.id} value={tag.name} />
          ))}
        </datalist>
        <button
          type="submit"
          disabled={pending || !name.trim()}
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-md bg-[oklch(0.32_0.05_145)] px-5 text-sm font-medium text-white transition-colors hover:bg-[oklch(0.28_0.05_145)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Saving…" : "Add tag"}
        </button>
      </form>

      {suggestions.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {suggestions.slice(0, 8).map((tag) => (
            <Badge
              key={tag.id}
              variant="outline"
              render={
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => handleAdd(tag.name)}
                />
              }
              className="h-auto border-dashed border-[oklch(0.32_0.05_145)/25] px-2.5 py-1 text-[oklch(0.42_0.03_145)] hover:border-[oklch(0.32_0.05_145)/45] hover:bg-[oklch(0.94_0.035_145)] hover:text-[oklch(0.32_0.05_145)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              + {tag.name}
            </Badge>
          ))}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-[oklch(0.5_0.16_25)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
