import type { WrappedFacts } from "@/lib/wrapped";

// which picture in public/wrapped belongs to a name. A name that is not here gets a general one

const categories: Record<string, string> = {
  Food: "burger", Personal: "shirt", Home: "house", Technology: "laptop", Transportation: "bus", "Family Support": "heart", Health: "pill", Grocery: "cart", Entertainment: "film", Dating: "heart", Shopping: "bags", Gift: "gift",
  Fitness: "shoe", Work: "briefcase", Birthday: "party", Learning: "cap", Book: "books", Coffee: "coffee", Bills: "receipt", Electricity: "bulb", Clothes: "shirt", Shoes: "shoe", Travel: "airplane",
};
export const categoryPicture = (name: string) => categories[name] ?? "receipt";

const foods: Record<string, string> = { Pork: "pork", Beef: "beef", Chicken: "chicken", Egg: "egg", Fish: "fish", Tofu: "beans", "Other meat": "meat", Vegetables: "vegetables", Fruit: "fruit", "Sugary drink": "soda", "Fried or fast food": "fries" };
export const foodPicture = (name: string) => foods[name] ?? "plate";

// looks for a word in the name and the unit of a goal
const goals: [RegExp, string][] = [[/badminton/, "badminton"], [/\bruns?\b|running|jog|walk|gym|workout/, "shoe"], [/restaurant|eat out/, "plate"], [/leetcode|problem|code|coding/, "laptop"], [/article|journal|newspaper/, "newspaper"], [/book|read/, "books"], [/salad|vegetable/, "vegetables"], [/fruit/, "fruit"], [/movie|film/, "film"], [/coffee/, "coffee"], [/trip|travel/, "airplane"], [/course|class|study/, "cap"]];
export const goalPicture = (goal: { title: string; unit: string }) => goals.find(([word]) => word.test(`${goal.title} ${goal.unit}`.toLowerCase()))?.[1] ?? "star";

// up to six pictures that tell this year, for the picture to save
export function yearPictures({ goals, food, money, jobs }: WrappedFacts) {
  const names = [goals.done.length > 0 && "trophy", ...goals.totals.map(goalPicture), food && food.rice >= 1 && "rice", food?.proteins[0] && foodPicture(food.proteins[0].name), goals.saved && "pig", jobs.length > 0 && "briefcase", money && "purse"];
  return [...new Set(names.filter((n) => !!n))].slice(0, 6) as string[];
}

// the ones above, and those that belong to one page
export const allPictures = [...new Set([...Object.values(categories), ...Object.values(foods), ...goals.map(([, name]) => name), "ball", "calendar", "card", "chopsticks", "coin", "noodles", "party", "pencil", "pig", "pizza", "purse", "rice", "sleep", "star", "sushi", "trophy"])];
