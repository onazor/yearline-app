import { eq } from "drizzle-orm";
import type { db as Db } from "./db.ts";
import { goals, steps, targets, type categories } from "./schema.ts";

type SeedStep = string | { title: string; quarter?: number; subs?: string[] };
type SeedGoal = { category: (typeof categories)[number]; title: string; notes?: string; steps?: SeedStep[]; repeat?: { amount: number; unit: string; period: "week" | "month" | "quarter" } };

const examSteps = ["Finish study material", "Take practice exams", "Book the exam", "Pass the exam"];

export const goals2027: SeedGoal[] = [
  { category: "Learning", title: "Finish two technical books", steps: [
    { title: "Hands-On Machine Learning", subs: ["Chapter 10: Introduction to Artificial Neural Networks with Keras", "Chapter 11: Training Deep Neural Networks", "Chapter 12: Custom Models and Training with TensorFlow"] },
    "Forecasting: Principles and Practice, the Pythonic Way",
  ] },
  { category: "Learning", title: "Read a journal article on data science, ML, or AI", repeat: { amount: 1, unit: "articles", period: "quarter" } },
  { category: "Learning", title: "Enroll in a master's program", notes: "Options: Ateneo MS Data Science, or UP Diliman Master of Engineering in AI", steps: ["Compare requirements, cost, and schedule", "List application deadlines", "Prepare documents", "Submit application", "Enroll"] },
  { category: "Learning", title: "Read one book each month", repeat: { amount: 1, unit: "books", period: "month" } },

  { category: "Career", title: "Find another part-time job in AI engineering, data science, or software engineering", steps: ["Update resume and portfolio", "List target companies", "Send applications", "Do interviews", "Accept an offer"] },
  { category: "Career", title: "Get new certifications every quarter", steps: [
    { title: "Databricks Machine Learning Associate", quarter: 1, subs: examSteps },
    { title: "Databricks Data Engineer Associate", quarter: 1, subs: examSteps },
    { title: "Azure AI Apps and Agents Developer Associate", quarter: 2, subs: examSteps },
    { title: "Google Professional Cloud Architect", quarter: 3, subs: examSteps },
    { title: "AWS Solutions Architect", quarter: 4, subs: examSteps },
  ] },
  { category: "Career", title: "Restart Get CET Ready, an app that helps students prepare for college entrance tests", steps: ["Review the current code", "Choose features for the first release", "Fix the UI/UX", "Test with a few students", "Release"] },
  { category: "Career", title: "Train and deploy a Filipino-language Voice AI agent for customer service", steps: ["Choose one use case", "Collect or find speech data", "Build a first version", "Connect it to one outside system", "Deploy"] },
  { category: "Career", title: "Create an end-to-end ML pipeline in Databricks and Azure", steps: ["Choose a dataset and problem", "Build data ingestion", "Train and track the model", "Deploy the model", "Add monitoring", "Write it up for my portfolio"] },

  { category: "Health", title: "Run", notes: "Write the distance in km in the note of each log.", repeat: { amount: 12, unit: "runs", period: "month" } },
  { category: "Health", title: "Play badminton", repeat: { amount: 5, unit: "sessions", period: "month" } },
  { category: "Health", title: "Prepare a veggie and fruit salad for breakfast", repeat: { amount: 7, unit: "days", period: "week" } },
  { category: "Health", title: "Eat at least one type of fruit", repeat: { amount: 4, unit: "days", period: "week" } },

  { category: "Finance", title: "Save money", repeat: { amount: 20000, unit: "PHP", period: "month" } },

  { category: "Relationship", title: "Hike mountains with my girlfriend", repeat: { amount: 2, unit: "hikes", period: "quarter" }, steps: ["Mt. Pulag", "Mt. Ulap", "Dingalan, Aurora", "Mt. 387 and Aloha Falls", "Mt. Sembrano", "Mt. Makiling", "Mt. Batulao"] },
  { category: "Relationship", title: "Find a new apartment or condo near our workplace", notes: "Areas: Taguig, Mandaluyong, Pasig", steps: ["Set a budget", "Shortlist places", "Visit places", "Sign the lease", "Move in"] },
  { category: "Relationship", title: "Try a new restaurant with my girlfriend", repeat: { amount: 1, unit: "restaurants", period: "quarter" } },
  { category: "Relationship", title: "Go on vacation with family", steps: ["Trip to Baguio or Bulacan", "Trip to a beach"] },

  { category: "Personal", title: "Buy an ADV 160, second-hand or brand new", steps: ["Compare brand new and second-hand prices", "Set a budget", "Buy"] },
  { category: "Personal", title: "Buy a Fujifilm X-M5 as my first photography camera", steps: ["Compare prices", "Set a budget", "Buy"] },
  { category: "Personal", title: "Buy a new desktop PC", steps: ["List what I need it for", "Choose the parts or model", "Set a budget", "Buy"] },
];

// does nothing when 2027 already has goals, so it never copies goals or undoes edits
export async function seed(db: typeof Db) {
  return db.transaction(async (tx) => {
    if (await tx.$count(goals, eq(goals.year, 2027))) return 0;
    for (const [i, g] of goals2027.entries()) {
      const [goal] = await tx.insert(goals).values({ year: 2027, category: g.category, title: g.title, type: g.repeat ? "repeating" : "steps", unit: g.repeat?.unit, period: g.repeat?.period, notes: g.notes, sortOrder: i }).returning();
      if (g.repeat) await tx.insert(targets).values({ goalId: goal.id, startDate: "2027-01-01", amount: g.repeat.amount });
      for (const [j, item] of (g.steps ?? []).entries()) {
        const s = typeof item === "string" ? { title: item } : item;
        const [step] = await tx.insert(steps).values({ goalId: goal.id, title: s.title, plannedQuarter: s.quarter, sortOrder: j }).returning();
        if (s.subs) await tx.insert(steps).values(s.subs.map((title, k) => ({ goalId: goal.id, parentId: step.id, title, sortOrder: k })));
      }
    }
    return goals2027.length;
  });
}
