import "dotenv/config";
import { desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { recipes } from "./db/schema";

const db = drizzle(process.env.DATABASE_URL!);

async function main() {
  const recentRecipes = await db
    .select()
    .from(recipes)
    .orderBy(desc(recipes.createdAt))
    .limit(5);

  console.log("Recent recipes:", recentRecipes);
}

main();
