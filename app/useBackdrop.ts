import { useRef, type MouseEvent } from "react";

function outside(e: MouseEvent<HTMLDialogElement>) {
  if (e.target !== e.currentTarget) return false;
  const { left, right, top, bottom } = e.currentTarget.getBoundingClientRect();
  return (
    e.clientX < left ||
    e.clientX >= right ||
    e.clientY < top ||
    e.clientY >= bottom
  );
}

// Native dialogs retarget backdrop clicks to the dialog itself, including
// when another modal is underneath. Ignore padding and drags from inside.
export function useBackdrop(dismiss: () => void) {
  const startedOutside = useRef(false);
  return {
    onPointerDownCapture(e: React.PointerEvent<HTMLDialogElement>) {
      startedOutside.current = e.isPrimary && e.button === 0 && outside(e);
    },
    onClick(e: MouseEvent<HTMLDialogElement>) {
      const dismissHere = startedOutside.current && outside(e);
      startedOutside.current = false;
      if (dismissHere) dismiss();
    },
  };
}
