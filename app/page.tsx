import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { categories, goals } from "@/lib/schema";

// a plain list to check the database, Phase 2 replaces it with the real Home page
export default async function Home() {
  const allGoals = await db.select().from(goals).orderBy(asc(goals.year), asc(goals.sortOrder));
  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="text-xl font-semibold">Yearline</h1>
      {allGoals.length === 0 && <p className="mt-4">No goals yet. Run npm run db:setup to load the 2027 goals.</p>}
      {categories.filter((c) => allGoals.some((g) => g.category === c)).map((category) => (
        <section key={category} className="mt-6">
          <h2 className="font-semibold">{category}</h2>
          <ul>{allGoals.filter((g) => g.category === category).map((g) => <li key={g.id}>{g.year}: {g.title}</li>)}</ul>
        </section>
      ))}
    </main>
  );
}
