import { auth } from "@clerk/nextjs/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { tags } from "@/db/schema";
import { UploadRecipeForm } from "./upload-recipe-form";

export default async function NewRecipePage() {
  const { userId } = await auth.protect();

  const availableTags = await db
    .select({ id: tags.id, name: tags.name })
    .from(tags)
    .where(eq(tags.clerkUserId, userId))
    .orderBy(asc(tags.name));

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-[#fefefe]">
      <main className="relative z-10 mx-auto flex w-full flex-1 flex-col items-center px-6 py-10 sm:py-14">
        <UploadRecipeForm availableTags={availableTags} />
      </main>
    </div>
  );
}
