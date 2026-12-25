import { useState, useTransition } from "react";

// runs a save action, keeps its error message, and calls onDone when it worked
export function useSave() {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function save(action: () => Promise<string | void>, onDone?: () => void) {
    startTransition(async () => {
      try {
        const message = await action();
        setError(message ?? "");
        if (!message) onDone?.();
      } catch {
        setError("Could not save. Check your connection and try again.");
      }
    });
  }

  return { error, pending, save };
}
