import { useEffect, type RefObject } from "react";

export function useFlicker(light: RefObject<HTMLElement | null>, fire: boolean, enabled = true) {
  useEffect(() => {
    const element = light.current;
    if (!element || !enabled) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let animation: Animation | undefined;

    function updateMotion() {
      animation?.cancel();
      if (motion.matches) return;

      // Slow changes in the flame with shorter, occasional dips in brightness.
      const frames = [];
      let strength = 0.7;
      for (let i = 0; i < 160; i++) {
        strength = strength * 0.8 + Math.random() * 0.2;
        const dip = Math.random() < 0.1 ? 0.28 : 0;
        const intensity = strength * 0.7 + Math.random() * 0.3 - dip;
        frames.push({
          opacity: Math.max(0.55, 1 - (1 - intensity) * (fire ? 0.46 : 0.24)),
          easing: "ease-in-out",
        });
      }
      frames.push(frames[0]);
      animation = element!.animate(frames, {
        duration: (fire ? 14500 : 23000) + Math.random() * 4000,
        iterations: Infinity,
      });
    }

    updateMotion();
    motion.addEventListener("change", updateMotion);
    return () => {
      motion.removeEventListener("change", updateMotion);
      animation?.cancel();
    };
  }, [light, fire, enabled]);
}
