"use client";

// goes to the empty row of the food log
export const NewFoodButton = () => <button onClick={() => document.getElementById("new-food")?.focus()} className="button button-primary">New</button>;
