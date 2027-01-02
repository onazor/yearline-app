"use client";

import { PlusIcon } from "./Icon";

// goes to the empty row of the table
export const NewExpenseButton = ({ text = "Add expense" }: { text?: string }) => <button onClick={() => document.getElementById("new-row")?.focus()} className="button button-primary"><PlusIcon />{text}</button>;
