"use client";

import { PlusIcon } from "./Icon";

// goes to the empty row of the food log
export const NewFoodButton = () => <button onClick={() => document.getElementById("new-food")?.focus()} className="button button-primary"><PlusIcon />Log food</button>;
