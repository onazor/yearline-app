"use client";

import { Icon } from "./Icon";

// goes to the empty row of the table
export const NewExpenseButton = () => <button onClick={() => document.getElementById("new-expense")?.focus()} className="button button-primary"><Icon path="M12 5v14M5 12h14" className="size-4" />Add expense</button>;
