"use client";

import { startTransition, useId, useRef, useState } from "react";
import Link from "next/link";
import heic2any from "heic2any";
import {
  createRecipeFromText,
  extractRecipeFromImage,
  type ExtractRecipeFromImageResult,
} from "@/actions/recipes";
import {
  RecipeTagsEditor,
  type RecipeTag,
} from "@/app/recipes/[id]/recipe-tags-editor";

const ACCEPTED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".heic", ".heif"] as const;
const ACCEPT_ATTR = ".jpg,.jpeg,.png,.heic,.heif,image/jpeg,image/png,image/heic,image/heif";
const MAX_FILE_BYTES = 12 * 1024 * 1024;
const MAX_DIMENSION = 2048;

type PreparedImage = {
  imageBase64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  previewUrl: string;
  fileName: string;
};

function isHeicFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    file.type === "image/heic" ||
    file.type === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

function isAllowedFile(file: File): boolean {
  const name = file.name.toLowerCase();
  const byExt = ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext));
  const byType =
    file.type === "image/jpeg" ||
    file.type === "image/png" ||
    file.type === "image/heic" ||
    file.type === "image/heif" ||
    file.type === "";
  return byExt || byType;
}

async function fileToPreparedImage(file: File): Promise<PreparedImage> {
  let working: Blob = file;
  let mimeType: "image/jpeg" | "image/png" | "image/webp" =
    file.type === "image/png" ? "image/png" : "image/jpeg";

  if (isHeicFile(file)) {
    const converted = await heic2any({
      blob: file,
      toType: "image/jpeg",
      quality: 0.9,
    });
    working = Array.isArray(converted) ? converted[0]! : converted;
    mimeType = "image/jpeg";
  } else if (file.type === "image/png") {
    mimeType = "image/png";
  } else {
    mimeType = "image/jpeg";
  }

  const compressed = await compressImage(working, mimeType);
  const imageBase64 = await blobToBase64(compressed.blob);

  return {
    imageBase64,
    mimeType: compressed.mimeType,
    previewUrl: URL.createObjectURL(compressed.blob),
    fileName: file.name,
  };
}

async function compressImage(
  blob: Blob,
  preferredMime: "image/jpeg" | "image/png" | "image/webp",
): Promise<{ blob: Blob; mimeType: "image/jpeg" | "image/png" | "image/webp" }> {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Could not process the image.");
  }

  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const outputMime =
    preferredMime === "image/png" ? "image/png" : "image/jpeg";
  const quality = outputMime === "image/jpeg" ? 0.85 : undefined;

  const result = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (next) => {
        if (!next) reject(new Error("Could not compress the image."));
        else resolve(next);
      },
      outputMime,
      quality,
    );
  });

  return { blob: result, mimeType: outputMime };
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Could not read the image."));
        return;
      }
      const base64 = result.split(",")[1];
      if (!base64) {
        reject(new Error("Could not encode the image."));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Could not read the image."));
    reader.readAsDataURL(blob);
  });
}

type UploadRecipeFormProps = {
  availableTags: RecipeTag[];
};

type InputMode = "image" | "text";

type SavedRecipe = Extract<
  ExtractRecipeFromImageResult,
  { ok: true }
>["recipe"];

export function UploadRecipeForm({ availableTags }: UploadRecipeFormProps) {
  const inputId = useId();
  const titleId = useId();
  const contentId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<InputMode>("image");
  const [prepared, setPrepared] = useState<PreparedImage | null>(null);
  const [title, setTitle] = useState("");
  const [pastedText, setPastedText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [result, setResult] = useState<SavedRecipe | null>(null);

  function resetPreview() {
    if (prepared?.previewUrl) URL.revokeObjectURL(prepared.previewUrl);
    setPrepared(null);
  }

  async function handleFileChange(fileList: FileList | null) {
    setError(null);
    setResult(null);
    resetPreview();

    const file = fileList?.[0];
    if (!file) return;

    if (!isAllowedFile(file)) {
      setError("Please choose a JPG, JPEG, PNG, or HEIC image.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError("Image must be 12MB or smaller.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    setIsPreparing(true);
    try {
      const next = await fileToPreparedImage(file);
      setPrepared(next);
    } catch {
      setError(
        "Could not open that image. If it’s a HEIC file, try exporting it as JPG first.",
      );
      if (inputRef.current) inputRef.current.value = "";
    } finally {
      setIsPreparing(false);
    }
  }

  function handleExtract() {
    if (!prepared) return;
    setError(null);
    setIsExtracting(true);

    startTransition(async () => {
      try {
        const trimmedTitle = title.trim();
        const response = await extractRecipeFromImage({
          imageBase64: prepared.imageBase64,
          mimeType: prepared.mimeType,
          fileName: prepared.fileName,
          ...(trimmedTitle ? { title: trimmedTitle } : {}),
        });

        if (!response.ok) {
          setError(response.error);
          return;
        }

        setResult(response.recipe);
      } catch {
        setError("Something went wrong while extracting text from the image.");
      } finally {
        setIsExtracting(false);
      }
    });
  }

  function handleSaveText() {
    const trimmedContent = pastedText.trim();
    if (!trimmedContent) {
      setError("Paste your recipe text before saving.");
      return;
    }

    setError(null);
    setIsSaving(true);

    startTransition(async () => {
      try {
        const trimmedTitle = title.trim();
        const response = await createRecipeFromText({
          content: trimmedContent,
          ...(trimmedTitle ? { title: trimmedTitle } : {}),
        });

        if (!response.ok) {
          setError(response.error);
          return;
        }

        setResult(response.recipe);
      } catch {
        setError("Something went wrong while saving the recipe.");
      } finally {
        setIsSaving(false);
      }
    });
  }

  function handleModeChange(nextMode: InputMode) {
    if (nextMode === mode) return;
    setError(null);
    setMode(nextMode);
  }

  function handleReset() {
    setError(null);
    setResult(null);
    setTitle("");
    setPastedText("");
    resetPreview();
    if (inputRef.current) inputRef.current.value = "";
  }

  if (result) {
    return (
      <div className="flex w-full max-w-2xl flex-col gap-6 rounded-3xl border border-white/60 bg-white/90 p-6 shadow-xl shadow-black/10 backdrop-blur-xl animate-[fade-in_0.6s_ease-out_both] sm:p-8">
        <div className="space-y-2 text-left">
          <p className="text-sm font-medium uppercase tracking-wide text-[oklch(0.45_0.04_305)]">
            Text version
          </p>
          <h2 className="text-2xl font-semibold text-[oklch(0.28_0.04_305)]">
            {result.title ?? "Untitled recipe"}
          </h2>
          {(result.bookTitle || result.bookAuthor) && (
            <p className="text-sm text-[oklch(0.42_0.03_305)]">
              {[result.bookTitle, result.bookAuthor].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>

        <RecipeTagsEditor
          recipeId={result.id}
          initialTags={[]}
          availableTags={availableTags}
        />

        <pre className="max-h-[min(60vh,32rem)] overflow-auto whitespace-pre-wrap rounded-md border border-[oklch(0.32_0.05_305)/15] bg-white/80 p-4 text-left text-sm leading-relaxed text-[oklch(0.28_0.03_305)]">
          {result.content}
        </pre>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Link
            href="/recipes"
            className="inline-flex h-11 items-center justify-center rounded-md bg-[oklch(0.32_0.05_305)] px-6 text-sm font-medium text-white transition-colors hover:bg-[oklch(0.28_0.05_305)]"
          >
            View recipes
          </Link>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-11 items-center justify-center rounded-md border border-[oklch(0.32_0.05_305)/20] bg-white/70 px-6 text-sm font-medium text-[oklch(0.32_0.05_305)] transition-colors hover:bg-white"
          >
            Add another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-xl flex-col gap-6 rounded-3xl border border-white/60 bg-white/90 p-6 shadow-xl shadow-black/10 backdrop-blur-xl animate-[fade-in_0.6s_ease-out_both] sm:p-8">
      <div className="space-y-2 text-center sm:text-left">
        <h1 className="font-[family-name:var(--font-racing-sans-one)] text-3xl font-semibold tracking-tight text-[oklch(0.28_0.04_305)] sm:text-4xl">
          Add New Recipe
        </h1>
        <p className="text-base text-[oklch(0.42_0.03_305)]">
          Upload a photo of a recipe page or paste the text directly. We’ll save
          a text version for you.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Recipe input method"
        className="flex rounded-md border border-[oklch(0.32_0.05_305)/20] bg-white/50 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "image"}
          onClick={() => handleModeChange("image")}
          className={`flex-1 rounded-sm px-4 py-2 text-sm font-medium transition-colors ${
            mode === "image"
              ? "bg-white text-[oklch(0.28_0.04_305)] shadow-sm"
              : "text-[oklch(0.45_0.03_305)] hover:text-[oklch(0.32_0.05_305)]"
          }`}
        >
          Upload image
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "text"}
          onClick={() => handleModeChange("text")}
          className={`flex-1 rounded-sm px-4 py-2 text-sm font-medium transition-colors ${
            mode === "text"
              ? "bg-white text-[oklch(0.28_0.04_305)] shadow-sm"
              : "text-[oklch(0.45_0.03_305)] hover:text-[oklch(0.32_0.05_305)]"
          }`}
        >
          Paste text
        </button>
      </div>

      <div className="flex flex-col gap-4">
        <div className="space-y-2 text-left">
          <label
            htmlFor={titleId}
            className="block text-sm font-medium text-[oklch(0.32_0.05_305)]"
          >
            Title{" "}
            <span className="font-normal text-[oklch(0.5_0.02_305)]">
              (optional)
            </span>
          </label>
          <input
            id={titleId}
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={500}
            placeholder={
              mode === "image"
                ? "Leave blank to use the title from the image"
                : "Leave blank if the title is in the pasted text"
            }
            className="h-11 w-full rounded-md border border-[oklch(0.32_0.05_305)/20] bg-white/80 px-3 text-sm text-[oklch(0.28_0.04_305)] placeholder:text-[oklch(0.55_0.02_305)] outline-none transition-colors focus:border-[oklch(0.32_0.05_305)/45]"
          />
        </div>

        <div className="min-h-[22rem]">
          {mode === "image" ? (
            <>
              <label
                htmlFor={inputId}
                className="flex min-h-[22rem] cursor-pointer flex-col items-center justify-center gap-3 rounded-md border border-dashed border-[oklch(0.32_0.05_305)/30] bg-white/60 px-6 py-10 text-center transition-colors hover:border-[oklch(0.32_0.05_305)/50] hover:bg-white/80"
              >
              <span className="text-sm font-medium text-[oklch(0.32_0.05_305)]">
                {prepared ? "Choose a different image" : "Select JPG, PNG, or HEIC"}
              </span>
              <span className="text-xs text-[oklch(0.5_0.02_305)]">
                Up to 12MB · phone photos and screenshots work best
              </span>
              <input
                ref={inputRef}
                id={inputId}
                type="file"
                accept={ACCEPT_ATTR}
                className="sr-only"
                onChange={(event) => void handleFileChange(event.target.files)}
              />
            </label>

            {isPreparing && (
              <p className="text-sm text-[oklch(0.42_0.03_305)]">Preparing image…</p>
            )}

            {prepared && (
              <div className="overflow-hidden rounded-md border border-[oklch(0.32_0.05_305)/15] bg-white/70">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={prepared.previewUrl}
                  alt="Selected recipe"
                  className="mx-auto max-h-72 w-full object-contain"
                />
              </div>
            )}
          </>
        ) : (
          <div className="flex h-[22rem] flex-col space-y-2 text-left">
            <label
              htmlFor={contentId}
              className="block shrink-0 text-sm font-medium text-[oklch(0.32_0.05_305)]"
            >
              Recipe text
            </label>
            <textarea
              id={contentId}
              value={pastedText}
              onChange={(event) => setPastedText(event.target.value)}
              maxLength={50_000}
              placeholder="Paste ingredients, instructions, and any notes here…"
              className="min-h-0 flex-1 resize-none overflow-y-auto rounded-md border border-[oklch(0.32_0.05_305)/20] bg-white/80 px-3 py-3 text-sm leading-relaxed text-[oklch(0.28_0.04_305)] placeholder:text-[oklch(0.55_0.02_305)] outline-none transition-colors focus:border-[oklch(0.32_0.05_305)/45]"
            />
            <p className="shrink-0 text-xs text-[oklch(0.5_0.02_305)]">
              {pastedText.length.toLocaleString()} / 50,000 characters
            </p>
          </div>
        )}
        </div>

        {error && (
          <p
            role="alert"
            className="text-sm text-[oklch(0.5_0.16_25)]"
          >
            {error}
          </p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {mode === "image" ? (
            <button
              type="button"
              disabled={!prepared || isPreparing || isExtracting}
              onClick={handleExtract}
              className="inline-flex h-11 items-center justify-center rounded-md bg-[oklch(0.32_0.05_305)] px-6 text-sm font-medium text-white transition-colors hover:bg-[oklch(0.28_0.05_305)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isExtracting ? "Reading text…" : "Extract text"}
            </button>
          ) : (
            <button
              type="button"
              disabled={!pastedText.trim() || isSaving}
              onClick={handleSaveText}
              className="inline-flex h-11 items-center justify-center rounded-md bg-[oklch(0.32_0.05_305)] px-6 text-sm font-medium text-white transition-colors hover:bg-[oklch(0.28_0.05_305)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSaving ? "Saving…" : "Save recipe"}
            </button>
          )}
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-md border border-[oklch(0.32_0.05_305)/20] bg-white/70 px-6 text-sm font-medium text-[oklch(0.32_0.05_305)] transition-colors hover:bg-white"
          >
            Cancel
          </Link>
        </div>
      </div>
    </div>
  );
}
