"use client";

// the income is in the database for expenses, so the goals still work when it cannot be reached
export default function IncomeError({ reset }: { reset: () => void }) {
  return (
    <>
      <h1>Income</h1>
      <p className="mt-6">Could not open your income. Check your connection and the settings of the expenses database.</p>
      <button onClick={reset} className="button mt-4">Try again</button>
    </>
  );
}
