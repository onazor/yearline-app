import { useEffect, useRef, type RefObject } from "react";

// leaving a row that is being changed saves it, as in Notion. An empty onLeave is for a new row, which stays open
export function useLeaveRow(form: RefObject<HTMLFormElement | null>, pending: boolean, onLeave?: (byKeyboard: boolean) => void) {
  const first = useRef("");
  const left = useRef(false);
  const text = () => JSON.stringify([...new FormData(form.current!)]);
  useEffect(() => { first.current = text(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function leave() {
    if (!onLeave || pending || !form.current) return;
    if (text() === first.current) return onLeave(false);
    left.current = true;
    form.current.requestSubmit();
  }
  useEffect(() => {
    if (!onLeave) return;
    const handlePress = (event: PointerEvent) => { if (!form.current?.contains(event.target as Node)) leave(); };
    window.addEventListener("pointerdown", handlePress);
    return () => window.removeEventListener("pointerdown", handlePress);
  });

  // true once when the save was started by leaving the row
  function takeLeft() { const was = left.current; left.current = false; return was; }
  return { leave, takeLeft };
}
