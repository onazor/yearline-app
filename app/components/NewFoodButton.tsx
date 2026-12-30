"use client";

import { Icon } from "./Icon";

// goes to the empty row of the food log
export const NewFoodButton = () => <button onClick={() => document.getElementById("new-food")?.focus()} className="button button-primary"><Icon path="M12 5v14M5 12h14" className="size-4" />Log food</button>;
