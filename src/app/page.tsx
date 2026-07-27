import { Show, SignInButton, SignUpButton } from "@clerk/nextjs";
import Image from "next/image";
import Link from "next/link";

const PAGE_BG = "#fefefe";

export default function Home() {
  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden"
      style={{ backgroundColor: PAGE_BG }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div className="relative aspect-square w-[min(63vw,57vh,420px)]">
          <Image
            src="/lemon-olive-oil.png"
            alt=""
            fill
            priority
            sizes="420px"
            className="object-contain object-center"
          />
        </div>
      </div>

      <main className="relative z-10 flex flex-1 flex-col items-center justify-between px-6 py-10 text-center sm:py-14">
        <h1 className="text-5xl font-semibold tracking-tight text-[oklch(0.28_0.04_145)] sm:text-6xl">
          Recipe Database
        </h1>

        <Show when="signed-out">
          <div className="flex flex-col items-center gap-4 animate-[fade-in_1s_ease-out_0.15s_both]">
            <p className="text-base text-[oklch(0.42_0.03_145)]">
              Sign in to browse and save your recipes
            </p>
            <div className="flex items-center gap-3">
              <SignInButton mode="modal">
                <button
                  type="button"
                  className="inline-flex h-11 items-center justify-center rounded-md bg-[oklch(0.32_0.05_145)] px-6 text-sm font-medium text-white transition-colors hover:bg-[oklch(0.28_0.05_145)]"
                >
                  Sign in
                </button>
              </SignInButton>
              <SignUpButton mode="modal">
                <button
                  type="button"
                  className="inline-flex h-11 items-center justify-center rounded-md border border-[oklch(0.32_0.05_145)/20] bg-white/70 px-6 text-sm font-medium text-[oklch(0.32_0.05_145)] backdrop-blur-sm transition-colors hover:bg-white"
                >
                  Sign up
                </button>
              </SignUpButton>
            </div>
          </div>
        </Show>

        <Show when="signed-in">
          <div className="flex flex-col items-center gap-4 animate-[fade-in_1s_ease-out_0.15s_both]">
            <p className="text-base text-[oklch(0.42_0.03_145)]">
              Welcome back — your recipes are ready when you are.
            </p>
            <div className="flex w-full max-w-sm flex-col items-stretch gap-3 sm:max-w-none sm:w-auto sm:flex-row sm:items-center">
              <Link
                href="/recipes/new"
                className="inline-flex h-11 items-center justify-center rounded-md bg-[oklch(0.32_0.05_145)] px-6 text-sm font-medium text-white transition-colors hover:bg-[oklch(0.28_0.05_145)]"
              >
                Upload New Recipe
              </Link>
              <Link
                href="/recipes"
                className="inline-flex h-11 items-center justify-center rounded-md border border-[oklch(0.32_0.05_145)/20] bg-white/70 px-6 text-sm font-medium text-[oklch(0.32_0.05_145)] backdrop-blur-sm transition-colors hover:bg-white"
              >
                See recipes
              </Link>
            </div>
          </div>
        </Show>
      </main>
    </div>
  );
}
