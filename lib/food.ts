import { isReady, periodDates, type Filter, type FilterSet } from "./filters.ts";
import { parsePeso } from "./format.ts";
import { addDays, periodStart, yearOf } from "./progress.ts";

// all food rules live here as plain functions, with no database or screen code

export const meals = ["Breakfast", "Lunch", "Dinner", "Snack", "Fruits", "Drink"];
export const mainMeals = meals.slice(0, 3);
export type Food = { date: string; meal: string; rice: number; items: string[] };

// a meal that was added in the app is only stored with its entries, so one that no entry uses is gone
export const ownMeals = (entries: { meal: string }[]) => [...new Set(entries.map((e) => e.meal))].filter((meal) => !meals.includes(meal)).sort();

// reads a typed meal. One that is already there keeps its spelling
export function readMeal(text: string, own: string[]) {
  const name = text.trim().replace(/\s+/g, " ");
  return [...meals, ...own].find((meal) => meal.toLowerCase() === name.toLowerCase()) ?? name.charAt(0).toUpperCase() + name.slice(1);
}

// what an entry can have in it, in the order of the tags
export const itemGroups = {
  "Eat more": ["Vegetables", "Fruit"],
  Limit: ["Fried or fast food", "Sugary drink", "Processed meat", "Sweets"],
  Protein: ["Pork", "Beef", "Chicken", "Egg", "Fish", "Tofu", "Other meat"],
  Carbs: ["Noodles", "Bread", "Pasta", "Potato", "Pizza", "Pastry", "Other carbs"],
  Drink: ["Water", "Coffee", "Tea", "Soft drink", "Juice", "Milk", "Milk tea", "Shake", "Yogurt", "Fruit drink", "Alcohol"],
  Where: ["Meal prep", "Eating out"],
};
export const allItems: string[] = Object.values(itemGroups).flat();

// the words to look for in a dish, and the phrases to ignore because they would give a wrong match
const words: Record<string, [RegExp, RegExp?]> = {
  Vegetables: [/gulay|veg|lettuce|cucumber|tomato|cabbage|kangkong|talong|eggplant|okra|togue|toge|carrot|zucchini|pak ?choy|bok choy|pechay|kalabasa|sitaw|baguio beans|ampalaya|labanos|singkamas|langka|puso ng saging|gising|chopseuy|broc+oll?i|spinach|patola|talbos|sh?akshuka|chakshuka|salad/, /carrot cake|cucumber juice|tomato penne|langka turon|potato salad|salad dressing|spinach pizza|creamy spinach/g],
  Fruit: [/watermelon|orange|dalandan|papaya|pomelo|mango|grapes|kiat|apple|pears|dragonfruit|melon|avocado|strawberry|rambutan|kiwi|blueberry|fruits|lychee|banana/, /avocadoria|orange curry|orange juice|(dalandan|pomelo) soft drink|pomelo soda|watermelon (drink|shake)|peach mango pie|mango (pie|grahams?|gummy)|mango,|apple pie|banana (cue|bread|chips)/g],
  Pork: [/pork|sisig|liempo|tonkatsu|chashu|katsudon|bicol express|dinakdakan|humba|menudo|lechong|lechon|spam|longganiza|hungarian|bacon|\bham\b|hotdog|\bbbq|baboy|shanghai|siomai|dumpling|gyoza|mandu|butao|kakuni|bopis|igado|pepperoni|bacsilog|tonkotsu|menchi|rosu|charsiew|koor moo yang|bulaklak|sausage|adobo\b|xiao long bao/, /(chicken|tuna|tofu) sisig|sisig hooray|chicken spam|chicken bbq|reyes bbq|chicken bopis|fish sausage|kangkong adobo|chicken (breast )?adobo|gizzard adobo|chicken siomai|siomai wrapper|pork floss|beef lechon/g],
  Beef: [/beef|steak|pares|bulalo|kare-?kare|gyudon|tapa\b|kebab|kofta|baka|nilaga\b|burger|whopper|sukiyaki|caldereta|kaldereta|shawarma|birria|mechado/, /pork (chop )?(steak|caldereta|kaldereta|kare-kare|bulalo|nilaga|sukiyaki)|pork ribs nilaga|chicken (caldereta|fillet burger|tapa)|yellowfin steak|burger king|minute burger|omelette burger|dokito burger/g],
  Chicken: [/chicken|inasal|wings|karaage|tinola|manok|pecho|balunbalunan|gizzard|cordon bleu|dokito/, /chicken noodles|chicken broth/g],
  Egg: [/\beggs?\b|omelette|eggdesal|sh?akshuka|chakshuka|bacsilog|balut/, /salted egg chicken|salted and egg/g],
  Fish: [/fish|bangus|daing|tuna|mackerel|isda|shrimp|pusit|squid|tahong|crab|salmon|tulingan|tuyo|tilapia|tanigue|calamar|prawn|sushi|scampi|yellowfin/, /squid ball|fishball|imitation crab|crab stick|fish cake|sushi pizza/g],
  Tofu: [/tofu|tokwa|munggo|hummus/],
  "Other meat": [/\bmeats?\b/],
  "Fried or fast food": [/frankies|jollibee|mcdo|popeyes|chowking|burger king|minute burger|taco bell|potato corner|mang inasal|andok|chooks to go|lawson|24 chicken|pizza|supreme burger steak|burger|fries|poptato|nuggets|fried|tonkatsu|katsu|karaage|lumpia|shanghai|spring roll|calamar|cordon bleu|wings|kwek|tokneneng|kikiam|fishball|squid ball|chicharon|pritong|poppers|chicken strips|chicken tenders|cheese ?s?ticks|empanada|turon|kawali|hash brown|yabu/, /fried rice|fried eggs?\b|fried noodles|pizza bread/g],
  Sweets: [/donut|doughnut|glazed|\bcake|cheesecake|cookie|ice cream|gumm|chips|lay's|popcorn|cheetos|cheezy|marty|dingdong|crispy nuts|junk food|sitk-o|churros|churos|butterscotch|crinkles|leche flan|mango pie|apple pie|lava puff|j pops|danish|grahams|biscuits|halo-halo|avocadoria|ube bar|pudding|maja blanca|custart|cokefloat|crema de leche|ilao|chocolate/, /hot chocolate|fish cake|cheezy af|pancake|cake bar|dunkin donuts|panda cheesecake|chips and salad/g],
  "Processed meat": [/hungarian|spam|longganiza|hotdog|bacon|\bham\b|sausage|corned beef|pepperoni|meatloaf|bacsilog/, /fish sausage/g],
  "Sugary drink": [/coke|coca-cola|cola\b|royal|sprite|pepsi|mountain dew|gatorade|pocari|sting|popple|soda|soft drink|iced tea|nestea|lemonade|juice|shake|milk ?tea|tuki panda|fruitas|frappe|spanish latte|oreo latte|butter cream latte|hot chocolate|oldtown|goldtown|malaysian coffee|vanilla coffee|hazelnut|mango coco|watermelon drink|matcha cloud|strawberry milk/],
  Noodles: [/noodle|ramen|ramyun|palabok|pansit|pancit|udon|mami\b|buldak/],
  Bread: [/bread|pita|pandesal|eggdesal|sandwich|toast|burger|whopper/, /burger king|minute burger|burger steak/g],
  Pasta: [/pasta|spaghetti|carbonara|lasagna/],
  Potato: [/potato|fries|hash brown/, /potato corner/g],
  Pizza: [/pizza/, /pizza bread/g],
  Pastry: [/donut|doughnut|\bcake|pastry|croissant|cookie/, /fish cake/g],
  Water: [/\bwater\b/],
  Coffee: [/coffee|nescafe|latte|americano|cappuccino|espresso|frappe/, /coffee ?mate/g],
  Tea: [/\btea\b|matcha/, /milk ?tea/g],
  "Soft drink": [/coke|coca-cola|cola\b|royal|sprite|pepsi|mountain dew|soda|soft drink/],
  Juice: [/juice|lemonade/],
  Milk: [/\bmilk\b|oatside/, /milk ?tea/g],
  "Milk tea": [/milk ?tea/],
  Shake: [/shake/],
  Yogurt: [/yakult|yogh?urt/],
  Alcohol: [/alcohol|beer|wine|soju|margarita|cocktail/],
  "Meal prep": [/meal ?prep|pita wrap ?[-,;:]/],
  "Eating out": [/frankies|jollibee|mcdo|popeyes|chowking|burger king|minute burger|taco bell|potato corner|mang inasal|andok|chooks to go|24 chicken|yabu|starbucks|zus coffee|krispy kreme|\bjco\b|italianni|ramen nagi|ippudo|manam/],
};

// finds what is in a dish from its name
export function findItems(dish: string, meal: string) {
  const text = dish.toLowerCase().replaceAll("’", "'").replace(/\s+/g, " ");
  const has = (item: string) => words[item][0].test(words[item][1] ? text.replace(words[item][1], " ") : text);
  const isDrink = meal === "Drink";
  // sugar counts only in a drink, and sweetener tablets do not count
  const sugar = (isDrink || has("Coffee") || has("Tea")) && /sugar/.test(text.replace(/artificial (tablet )?sugar|[12] tablets? of sugar|(no|without|w\/o) sugar/g, " "));
  return Object.keys(words).filter((item) => (item === "Sugary drink" ? has(item) || sugar : has(item) && !(isDrink && (item === "Fruit" || item === "Fried or fast food"))));
}

export const inOrder = (items: string[]) => allItems.filter((item) => items.includes(item));

// a word that was added in the app is stored with its group, such as "Protein: Lamb". The first ones had no group
export const itemName = (item: string) => item.split(": ").at(-1)!;
export const itemGroup = (item: string) => (item.includes(": ") ? item.split(": ")[0] : Object.entries(itemGroups).find(([, names]) => names.includes(item))?.[0]);
export const isSameWord = (a: string, b: string) => itemName(a).toLowerCase() === itemName(b).toLowerCase();

// words that the owner removed from the list. Entries that have one keep it. They are rows of food_habits with a key such as "hidden:pork"
export const hiddenKey = (item: string) => `hidden:${itemName(item).trim().toLowerCase()}`;
export const hiddenItems = (rows: { key: string }[]) => rows.filter((r) => r.key.startsWith("hidden:")).map((r) => r.key.slice(7));
export const isHidden = (item: string, hidden: string[]) => hidden.includes(itemName(item).toLowerCase());

// own words are only stored with the entries, so a word that no entry uses is gone
export const ownItems = (entries: { items: string[] }[]) => [...new Set(entries.flatMap((e) => e.items))].filter((item) => !allItems.includes(item)).sort((a, b) => itemName(a).localeCompare(itemName(b)));

// reads the words typed in a group, with commas between them. A ready word stays in its own group
export function readItems(text: string, group: string) {
  return text.replaceAll(":", " ").split(",").map((word) => word.trim().replace(/\s+/g, " ")).filter(Boolean).map((word) => allItems.find((item) => isSameWord(item, word)) ?? `${group}: ${word.charAt(0).toUpperCase()}${word.slice(1)}`);
}

// all groups with their ready and own words, and own words without a group at the end
export function withOwn(own: string[]): [string, string[]][] {
  const noGroup = own.filter((item) => !itemGroup(item));
  return [...Object.entries(itemGroups).map(([group, names]): [string, string[]] => [group, [...names, ...own.filter((item) => itemGroup(item) === group)]]), ...(noGroup.length ? [["No category", noGroup] as [string, string[]]] : [])];
}

const hasAny = (entries: Food[], items: string[]) => entries.some((e) => e.items.some((item) => items.includes(item)));
const hasGroup = (entries: Food[], group: string) => entries.some((e) => e.items.some((item) => itemGroup(item) === group));

// a main meal is everything logged under the same day and the same breakfast, lunch, or dinner
export function mealParts(entries: Food[]) {
  return { carbs: entries.some((e) => e.rice > 0) || hasGroup(entries, "Carbs"), protein: hasGroup(entries, "Protein"), vegetables: hasAny(entries, ["Vegetables"]) };
}
export const isBalanced = (entries: Food[]) => Object.values(mealParts(entries)).every(Boolean);

// weekly habits

export type Habit = { key: string; name: string; rule: "at least" | "at most"; unit: "days" | "meals"; focus?: boolean; isOwn?: boolean; tip: string; count: (day: Food[], dayMeals: Food[][]) => number };

const dayWith = (item: string) => (day: Food[]) => Number(hasAny(day, [item]));
const mealsWith = (...items: string[]) => (_: Food[], dayMeals: Food[][]) => dayMeals.filter((meal) => hasAny(meal, items)).length;

// the ready habits. Pages use allHabits, which also has the ones that were added in the app
export const readyHabits: Habit[] = [
  { key: "vegetables", name: "Vegetables", rule: "at least", unit: "days", focus: true, tip: "No plate without a vegetable. Cucumber, tomato, or leftover togue is enough.", count: dayWith("Vegetables") },
  { key: "sugary", name: "Sugary drinks", rule: "at most", unit: "days", focus: true, tip: "No sugar in homemade coffee, and water with meals outside.", count: dayWith("Sugary drink") },
  { key: "fruit", name: "Fruit", rule: "at least", unit: "days", focus: true, tip: "Buy fruit with the weekly groceries, and eat it with lunch.", count: dayWith("Fruit") },
  { key: "balanced", name: "Balanced meals", rule: "at least", unit: "meals", tip: "Carbs, protein, and vegetables. Prepare food on Sunday for at least 3 days.", count: (_, dayMeals) => dayMeals.filter(isBalanced).length },
  { key: "fried", name: "Fried or fast food", rule: "at most", unit: "days", tip: "Pick the days before the week starts.", count: dayWith("Fried or fast food") },
  { key: "pork", name: "Pork", rule: "at most", unit: "meals", tip: "Replace one pork meal with tofu, and another with fish.", count: mealsWith("Pork") },
  { key: "processed", name: "Processed meat", rule: "at most", unit: "days", tip: "Buy sausage only once or twice a month.", count: dayWith("Processed meat") },
  { key: "tofu", name: "Tofu and plants", rule: "at least", unit: "meals", tip: "", count: mealsWith("Tofu") },
  { key: "fish", name: "Fish and seafood", rule: "at least", unit: "meals", tip: "", count: mealsWith("Fish") },
  { key: "rice", name: "High-rice days", rule: "at most", unit: "days", tip: "4 or more cups of rice in one day.", count: (day) => Number(day.reduce((sum, e) => sum + e.rice, 0) >= 4) },
  { key: "chicken", name: "Chicken or egg", rule: "at least", unit: "meals", tip: "", count: mealsWith("Chicken", "Egg") },
];

// a row without an item only says if a ready habit is in Focus
export type HabitRow = { key: string; isFocus: boolean; name: string | null; item: string | null; rule: Habit["rule"] | null; unit: Habit["unit"] | null };

export function allHabits(rows: HabitRow[]): Habit[] {
  const ready = readyHabits.map((habit) => ({ ...habit, focus: rows.find((r) => r.key === habit.key)?.isFocus ?? habit.focus }));
  const own = rows.filter((r) => r.item).map((r) => ({ key: r.key, name: r.name!, rule: r.rule!, unit: r.unit!, focus: r.isFocus, tip: "", isOwn: true, count: r.unit === "days" ? dayWith(r.item!) : mealsWith(r.item!) }));
  return [...ready, ...own];
}

export type FoodTarget = { habit: string; startDate: string; amount: number | null; isStep: boolean };
export type HabitWeek = { target: number | null; total: number; byDay: number[]; met: boolean };
// weeks start on Monday, but a year starts on January 1. So the week around New Year is split in two short ones, which only show what was eaten and have no targets
export type FoodWeek = { start: string; loggedDays: number; results: Record<string, HabitWeek> };
// weeksMet is empty for a target that starts on its date in any case
export type NextStep = { amount: number | null; startDate: string; weeksMet: number | null };

// a limit is easy to keep in a week that was not logged, so it needs at least 4 days with entries
const isMet = (habit: Habit, total: number, target: number | null, loggedDays: number) => target !== null && (habit.rule === "at least" ? total >= target : loggedDays >= 4 && total <= target);

export const targetText = (habit: Pick<Habit, "rule" | "unit">, amount: number | null) => (amount === null ? "No target" : `${habit.rule} ${amount} ${amount === 1 ? habit.unit.slice(0, -1) : habit.unit}`);

export function weekStart(date: string) {
  const [monday, newYear] = [periodStart(date, "week"), `${yearOf(date)}-01-01`];
  return monday < newYear ? newYear : monday;
}
export const weekDays = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((date) => weekStart(date) === start);
export const isShortWeek = (start: string) => weekDays(start).length < 7;
// the Monday from which a changed target counts: this week, or the first full week after a short one
export const targetStart = (date: string) => addDays(periodStart(date, "week"), isShortWeek(weekStart(date)) ? 7 : 0);

// the week of the first entry or target, but never later than the given week
export function firstFoodWeek(entries: { date: string }[], targets: { startDate: string }[], latest: string) {
  const first = [...entries.map((e) => e.date), ...targets.map((t) => t.startDate)].reduce((a, b) => (a < b ? a : b), latest);
  return weekStart(first);
}

// goes through all weeks from the first one to the last one. The next step of a target starts on its date, but only after the target before it was met in 3 of the last 4 weeks
export function foodWeeks(entries: Food[], targets: FoodTarget[], first: string, last: string, habits = readyHabits) {
  const days = Map.groupBy(entries, (e) => e.date);
  const weeks: FoodWeek[] = [];
  for (let start = first; start <= last; start = addDays(weekDays(start).at(-1)!, 1)) {
    const dates = weekDays(start).map((date) => days.get(date) ?? []);
    weeks.push({ start, loggedDays: dates.filter((d) => d.length).length, results: {} });
    const dayMeals = dates.map((day) => mainMeals.map((name) => day.filter((e) => e.meal === name)).filter((meal) => meal.length));
    for (const habit of habits) {
      const byDay = dates.map((day, i) => habit.count(day, dayMeals[i]));
      weeks.at(-1)!.results[habit.key] = { target: null, total: byDay.reduce((a, b) => a + b, 0), byDay, met: false };
    }
  }

  const next: Record<string, NextStep | undefined> = {};
  for (const habit of habits) {
    const own = targets.filter((t) => t.habit === habit.key).sort((a, b) => a.startDate.localeCompare(b.startDate));
    let at = -1;
    let amount: number | null = null;
    // the weeks since the target changed, true when it was met
    let since: boolean[] = [];
    const weeksMet = () => since.slice(-4).filter(Boolean).length;
    for (const { start, loggedDays, results } of weeks.filter((w) => !isShortWeek(w.start))) {
      const chosen = own.findLastIndex((t) => !t.isStep && t.startDate <= start);
      if (chosen > at) {
        if (own[chosen].amount !== amount) since = [];
        [at, amount] = [chosen, own[chosen].amount];
      }
      while (own[at + 1]?.isStep && own[at + 1].startDate <= start) {
        const step = own[at + 1].amount!;
        const isHarder = amount === null || (habit.rule === "at least" ? step > amount : step < amount);
        if (isHarder && amount !== null && weeksMet() < 3) break;
        if (isHarder) [amount, since] = [step, []];
        at++;
      }
      const result = results[habit.key];
      result.target = amount;
      result.met = isMet(habit, result.total, amount, loggedDays);
      since.push(result.met);
    }
    const later = own.slice(at + 1).find((t) => t.amount !== amount);
    if (later) next[habit.key] = { amount: later.amount, startDate: later.startDate, weeksMet: later.isStep ? weeksMet() : null };
  }
  return { weeks, next };
}

// the result of a habit in words, isOver means that the week is finished
export function resultWords(habit: Habit, { target, total, met }: HabitWeek, loggedDays: number, isOver: boolean) {
  if (target === null) return "";
  if (!loggedDays) return isOver ? "No entries" : habit.rule === "at least" ? `${target} to go` : `${target} left`;
  if (habit.rule === "at least") return met ? "Met" : isOver ? "Not met" : `${target - total} to go`;
  if (total > target) return "Over";
  if (isOver) return met ? "Met" : "Too few logs";
  return total === target ? "At the limit" : `${target - total} left`;
}

// the meal to start with: by the hour for today, or else the first main meal that is not logged yet
export function nextMeal(isToday: boolean, hour: number, logged: string[]) {
  if (isToday) return hour < 11 ? "Breakfast" : hour < 15 ? "Lunch" : hour < 18 ? "Snack" : "Dinner";
  return mainMeals.find((meal) => !logged.includes(meal)) ?? "Snack";
}

// a week belongs to the month with most of its days, which is the month of its middle day
export const weekMonth = (start: string) => weekDays(start)[Math.floor(weekDays(start).length / 2)].slice(0, 7);

// the first days of the 4 or 5 weeks of a month
export const monthWeeks = (month: string) => [...new Set(Array.from({ length: 31 }, (_, i) => weekStart(addDays(`${month}-01`, i))))].filter((start) => weekMonth(start) === month);

// one habit in the finished weeks of a month. The average leaves out short weeks and weeks without entries, and the month is met with at least 3 weeks, the same rule as for the next step
export function habitMonth(weeks: FoodWeek[], habit: string, month: string, thisWeek: string) {
  const finished = weeks.filter((w) => w.start < thisWeek && weekMonth(w.start) === month);
  const logged = finished.filter((w) => w.loggedDays && !isShortWeek(w.start));
  const met = finished.filter((w) => w.results[habit].met).length;
  return { average: logged.length ? logged.reduce((sum, w) => sum + w.results[habit].total, 0) / logged.length : null, met, weeks: finished.filter((w) => w.results[habit].target !== null).length, isMet: met >= 3 };
}

// filters of the food log

function fits(entry: Food & { dish: string }, { property, operator, value }: Filter, today: string): boolean {
  if (property === "date") {
    const { date } = entry;
    if (operator === "in" && (value === "this-week" || value === "last-week")) return weekStart(date) === weekStart(value === "this-week" ? today : addDays(weekStart(today), -1));
    if (operator === "in" || operator === "between") {
      const { from, to } = operator === "in" ? periodDates(value, today)! : { from: value.split("~")[0], to: value.split("~")[1] };
      return date >= from && date <= to;
    }
    return { on: date === value, before: date < value, after: date > value, until: date <= value, from: date >= value }[operator] ?? false;
  }
  if (property === "rice") {
    const [rice, cups] = [entry.rice, parsePeso(value)];
    return { is: rice === cups, not: rice !== cups, above: rice > cups, below: rice < cups, least: rice >= cups, most: rice <= cups }[operator]!;
  }
  if (property === "dish") {
    const [dish, text] = [entry.dish.toLowerCase(), value.trim().toLowerCase()];
    return { contains: dish.includes(text), without: !dish.includes(text), is: dish === text, not: dish !== text, starts: dish.startsWith(text), ends: dish.endsWith(text) }[operator]!;
  }
  const own = property === "meal" ? [entry.meal] : entry.items;
  const chosen = value.split(",");
  return operator === "all" ? chosen.every((name) => own.includes(name)) : chosen.some((name) => own.includes(name)) === (operator === "is");
}

export function matchingFood<T extends Food & { dish: string }>(entries: T[], { filters, any }: FilterSet, today: string) {
  const ready = filters.filter(isReady);
  if (!ready.length) return entries;
  return entries.filter((e) => (any ? ready.some((f) => fits(e, f, today)) : ready.every((f) => fits(e, f, today))));
}

// every word of the search has to be in the name or in what is in the food
export const searchFood = <T extends Food & { dish: string }>(entries: T[], search: string) => entries.filter((e) => search.toLowerCase().split(/\s+/).every((word) => [e.dish, ...e.items.map(itemName)].some((text) => text.toLowerCase().includes(word))));
