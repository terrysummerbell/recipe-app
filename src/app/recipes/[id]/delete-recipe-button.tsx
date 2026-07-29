"use client";

import { useRouter } from "next/navigation";
import { startTransition, useState } from "react";
import { deleteRecipe } from "@/actions/recipes";

type DeleteRecipeButtonProps = {
  recipeId: string;
  recipeTitle: string | null;
};

export function DeleteRecipeButton({
  recipeId,
  recipeTitle,
}: DeleteRecipeButtonProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const label = recipeTitle?.trim() || "this recipe";

  function cancelConfirm() {
    if (pending) return;
    setConfirming(false);
    setError(null);
  }

  function handleDelete() {
    if (pending) return;

    setError(null);
    setPending(true);

    startTransition(async () => {
      try {
        const result = await deleteRecipe({ recipeId });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        router.push("/recipes");
        router.refresh();
      } catch {
        setError("Something went wrong while deleting the recipe.");
      } finally {
        setPending(false);
      }
    });
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => {
          setError(null);
          setConfirming(true);
        }}
        className="inline-flex h-11 items-center justify-center rounded-md border border-[oklch(0.55_0.18_25)/35] bg-white/70 px-6 text-sm font-medium text-[oklch(0.45_0.16_25)] transition-colors hover:bg-[oklch(0.97_0.02_25)]"
      >
        Delete recipe
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-2 sm:items-end">
      <p className="text-sm text-[oklch(0.42_0.03_305)] sm:text-right">
        Delete {label}? This cannot be undone.
      </p>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        <button
          type="button"
          onClick={handleDelete}
          disabled={pending}
          className="inline-flex h-11 items-center justify-center rounded-md bg-[oklch(0.48_0.18_25)] px-5 text-sm font-medium text-white transition-colors hover:bg-[oklch(0.42_0.18_25)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Deleting…" : "Yes, delete"}
        </button>
        <button
          type="button"
          onClick={cancelConfirm}
          disabled={pending}
          className="inline-flex h-11 items-center justify-center rounded-md border border-[oklch(0.32_0.05_305)/20] bg-white/70 px-5 text-sm font-medium text-[oklch(0.32_0.05_305)] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-[oklch(0.5_0.16_25)] sm:text-right">
          {error}
        </p>
      ) : null}
    </div>
  );
}
