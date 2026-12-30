import type { Metadata } from "next";
import { PlanCell } from "@/app/components/PlanCell";
import { Tick } from "@/app/components/FoodTags";
import { requireLogin } from "@/lib/auth";
import { db } from "@/lib/db";
import { findItems, firstFoodMonday, foodWeeks, habits, mainMeals, targetText, weekdayOf } from "@/lib/food";
import { formatDate } from "@/lib/format";
import { addDays, periodStart, today } from "@/lib/progress";
import { foodEntries, foodPlan, foodTargets } from "@/lib/schema";

export const metadata: Metadata = { title: "Meal plan" };

const planMeals = [...mainMeals, "Fruits"];

export default async function MealPlanPage() {
  await requireLogin();
  const now = today();
  const monday = periodStart(now, "week");
  const [plan, entries, targets] = await Promise.all([db.select().from(foodPlan), db.select().from(foodEntries), db.select().from(foodTargets)]);
  const dish = (weekday: number, meal: string) => plan.find((p) => p.weekday === weekday && p.meal === meal)?.dish ?? "";

  // counts the plan like a logged week, with one cup of rice for each meal without other carbs. The targets are the ones of next week, because a plan is made for the days to come
  const nextWeek = addDays(monday, 7);
  const asLogged = plan.filter((p) => p.weekday > 0).map((p) => ({ date: addDays(nextWeek, p.weekday - 1), meal: p.meal, rice: mainMeals.includes(p.meal) ? 1 : 0, items: findItems(p.dish, p.meal) }));
  const planned = foodWeeks([...entries.filter((e) => e.date < nextWeek), ...asLogged], targets, firstFoodMonday(entries, targets, nextWeek), nextWeek).weeks.at(-1)!.results;
  const checked = habits.filter((h) => planned[h.key].target !== null);

  return (
    <>
      <h1>Meal plan</h1>
      <p className="mt-1 text-sm text-muted">One usual week. The food log shows the planned dish of the day, and you can add it with one click. Changes are saved when you leave a field.</p>
      <div aria-hidden className="plan-row table-head mt-4">{["Day", ...planMeals].map((name) => <span key={name} className="px-2 py-1">{name}</span>)}</div>
      <ul aria-label="Meal plan" className="max-lg:mt-4">
        {Array.from({ length: 7 }, (_, i) => i + 1).map((weekday) => {
          const day = formatDate(addDays(monday, weekday - 1), { weekday: "long" });
          return (
            <li key={weekday} className="plan-row row gap-y-2 max-lg:py-3">
              <h2 className="text-sm lg:px-2 lg:py-2">{day}{weekday === weekdayOf(now) && <span className="font-normal text-muted">, today</span>}</h2>
              {planMeals.map((meal) => <div key={meal} className="lg:border-l lg:border-line"><PlanCell weekday={weekday} meal={meal} dish={dish(weekday, meal)} label={`${meal}, ${day}`} /></div>)}
            </li>
          );
        })}
      </ul>

      <div className="mt-8 grid grid-cols-1 gap-x-12 gap-y-8 lg:grid-cols-2">
        <section aria-label="Shopping list"><h2 className="row pb-1.5">Weekly shopping list</h2><PlanCell weekday={0} meal="Shopping list" dish={dish(0, "Shopping list")} label="Shopping list" rows={8} /></section>
        {checked.length > 0 && asLogged.length > 0 && (
          <section aria-label="If you follow this plan">
            <h2 className="row pb-1.5">If you follow this plan</h2>
            <ul className="text-sm">
              {checked.map((habit) => {
                const { total, target, met } = planned[habit.key];
                return <li key={habit.key} className="row flex items-center gap-3 py-1.5"><span className="flex-1 font-medium">{habit.name}</span><span>{total} {total === 1 ? habit.unit.slice(0, -1) : habit.unit}</span><span className="w-40 text-right text-muted">{met ? <span className="inline-flex items-center gap-1 rounded-sm bg-(--tag-green) px-1.5 text-(--tag-green-ink)"><Tick />{targetText(habit, target)}</span> : `needs ${targetText(habit, target)}`}</span></li>;
              })}
            </ul>
            <p className="mt-2 text-xs text-muted">Compared with the targets of next week, with one cup of rice for each meal.</p>
          </section>
        )}
      </div>
    </>
  );
}
