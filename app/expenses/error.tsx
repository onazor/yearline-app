"use client";

// the expenses have their own database, so the goals still work when it cannot be reached
export default function ExpensesError({ reset }: { reset: () => void }) {
  return (
    <>
      <h1>Expenses</h1>
      <p className="mt-6">Could not open your expenses. Check your connection and the settings of the expenses database.</p>
      <button onClick={reset} className="button mt-4">Try again</button>
    </>
  );
}
