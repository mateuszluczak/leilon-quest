"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

function createStack() {
  const buttons = new Set<HTMLButtonElement>();
  return { buttons, sync: () => {} };
}
const BackContext = createContext<ReturnType<typeof createStack> | null>(null);

// The OS can consume the edge gesture before the page receives any touches.
// Mirror modal depth, not tab changes, so switching registers stays one step deep.
export function MobileBackProvider({ mobile, children }: { mobile: boolean; children: ReactNode }) {
  const [stack] = useState(createStack);
  useEffect(() => {
    if (!mobile) return;
    const { buttons } = stack;
    let depth = 0;
    let returning = false;
    const session = performance.timeOrigin + performance.now();
    function sync() {
      if (returning || stack.sync !== sync) return;
      if (depth > buttons.size) {
        returning = true;
        history.go(buttons.size - depth);
      } else {
        while (depth < buttons.size) {
          history.pushState({ leilonSession: session, leilonDepth: depth + 1 }, "");
          depth++;
        }
      }
    }
    function onPop(event: PopStateEvent) {
      depth = event.state?.leilonSession === session ? event.state.leilonDepth : 0;
      if (!returning && buttons.size > depth) {
        const closing = Array.from(buttons).slice(depth).reverse();
        for (const button of closing) button.click();
      }
      if (returning) {
        returning = false;
        sync();
      }
    }

    // Batch React's unmount/mount pairs (tab changes, profile changes and Strict Mode).
    stack.sync = sync;
    window.addEventListener("popstate", onPop);
    queueMicrotask(sync);
    return () => {
      stack.sync = () => {};
      window.removeEventListener("popstate", onPop);
      if (!window.matchMedia("(max-width: 767px)").matches && depth && !returning && history.state?.leilonSession === session) history.go(-depth);
    };
  }, [stack, mobile]);
  return <BackContext.Provider value={mobile ? stack : null}>{children}</BackContext.Provider>;
}

export function useSwipeBack() {
  const ref = useRef<HTMLButtonElement>(null);
  const stack = useContext(BackContext);
  useEffect(() => {
    if (!stack || !ref.current) return;
    const button = ref.current;
    const panel = button.closest<HTMLElement>("dialog, [role=dialog]");
    if (!panel) return;
    stack.buttons.add(button);
    queueMicrotask(stack.sync);

    let start: Touch | undefined;
    let edgeTap: HTMLElement | null = null;
    function cancel() {
      start = undefined;
      edgeTap = null;
      button.removeAttribute("data-swiping");
    }
    function begin(event: TouchEvent) {
      cancel();
      const target = event.target;
      if (!(target instanceof Element) || target.closest("dialog, [role=dialog]") !== panel) return;
      const touch = event.touches[0];
      if (event.touches.length !== 1 || touch.clientX > 56) return;
      if (target.closest("input, textarea, select, [contenteditable=true]")) return;

      // WebKit can start page navigation before the first touchmove. Reserve
      // only the outer edge, and only while a dismissible panel is open.
      if (touch.clientX <= 20 && event.cancelable) {
        event.preventDefault();
        edgeTap = target.closest<HTMLElement>("button, a[href], label, [role=button], summary");
      } else {
        for (let node: Element | null = target; node && node !== panel; node = node.parentElement) {
          if (node.scrollLeft > 0) return;
        }
      }
      start = touch;
    }
    function move(event: TouchEvent) {
      if (!start) return;
      if (event.touches.length !== 1) return cancel();
      const dx = event.touches[0].clientX - start.clientX;
      const dy = Math.abs(event.touches[0].clientY - start.clientY);
      if (Math.abs(dx) > 8 || dy > 8) edgeTap = null;
      if (dx < -8 || (dy > 10 && dy > dx * .65)) return cancel();
      if (dx > 10) {
        if (event.cancelable) event.preventDefault();
        button.toggleAttribute("data-swiping", dx >= 72);
      }
    }
    function end(event: TouchEvent) {
      if (!start) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - start.clientX;
      const dy = Math.abs(touch.clientY - start.clientY);
      // Cancelling touchstart also suppresses the browser's synthetic click.
      const tap = edgeTap;
      cancel();
      if (tap && Math.abs(dx) <= 8 && dy <= 8 && !event.touches.length) {
        tap.click();
      } else if (dx >= 72 && dy < dx * .65 && !event.touches.length) {
        if (event.cancelable) event.preventDefault();
        button.click();
      }
    }
    panel.addEventListener("touchstart", begin, {capture: true, passive: false});
    panel.addEventListener("touchmove", move, {passive: false});
    panel.addEventListener("touchend", end, {passive: false});
    panel.addEventListener("touchcancel", cancel);
    return () => {
      cancel();
      stack.buttons.delete(button);
      queueMicrotask(stack.sync);
      panel.removeEventListener("touchstart", begin, true);
      panel.removeEventListener("touchmove", move);
      panel.removeEventListener("touchend", end);
      panel.removeEventListener("touchcancel", cancel);
    };
  }, [stack]);
  return ref;
}
