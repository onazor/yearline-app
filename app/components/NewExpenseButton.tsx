"use client";

// goes to the empty row of the table
export const NewExpenseButton = () => <button onClick={() => document.getElementById("new-expense")?.focus()} className="button button-primary">New</button>;
