import { useRef } from "react";
import { useFlicker } from "./useFlicker";

// Window centres on a normalized 150 × 150 view of each atlas sprite.
// The rebuilt house set is bottom-aligned inside a taller plot box.
const windows: Record<string, number[][]> = {
  "11":[[26,79],[63,96],[110,89]],
  "18":[[43,90],[98,72],[115,63]],
  "25":[[27,82],[104,59]],
  "35":[[25,90],[69,111],[113,94]],
  "36":[[43,90],[68,102]],
  "13":[[64,108],[121,88]],
  "21":[[37,66],[60,104],[128,82]],
  "22":[[31,76],[53,106],[88,86],[98,119]],
  "37":[[25,111],[83,60]],
  "42":[[74,100],[107,50],[121,86]],
  "43":[[32,91],[59,73],[86,107]],
  "90":[[45,74],[87,91]],
  "34":[[20,94],[66,108],[114,66]],
  "38":[[23,77],[59,99],[117,81]],
  "82":[[22,108],[81,108],[108,103]],
  "23":[[43,98],[78,72],[114,100]],
  "24":[[16,66],[46,85],[92,79]],
  "32":[[20,102],[79,92],[121,71]],
  "33":[[28,78],[76,99],[112,110]],
  "31":[[32,54],[70,71],[94,116],[115,75]],
  "26":[[20,65],[48,85],[77,101]],
  "87":[[42,99],[111,98]],
  "72":[[21,109],[42,116],[100,119]],
  "85":[[23,92],[80,111]],
  "0-1":[[28,98],[59,115]], "0-2":[[28,95],[55,109],[76,123]],
  "0-3":[[26,77],[60,92],[61,122],[110,94]],
  "1-1":[[78,113],[109,98]], "1-2":[[72,117],[110,99]],
  "1-3":[[31,89],[78,93],[112,78],[78,122]],
  "2-1":[[28,99],[59,115]], "2-2":[[26,94],[55,109],[76,123]],
  "2-3":[[26,76],[60,93],[62,123],[110,96]],
};
const heights: Record<string, number> = {
  "0-1":232,"0-2":228,"0-3":262,"1-1":233,"1-2":223,"1-3":266,"2-1":233,"2-2":224,"2-3":267,
};

export function HouseLights({ asset, flicker }: { asset: string; flicker: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useFlicker(ref, false, flicker);
  const points = windows[asset];
  if (!points) return null;
  const height = heights[asset];
  const ratio = asset.endsWith("-3") ? 1.12 : 1;
  return <div ref={ref} aria-hidden className="absolute inset-x-0 bottom-0 pointer-events-none" style={{
    height: height ? 100 * height / (245 * ratio) + "%" : "100%",
    backgroundImage: points.map(([x,y]) =>
      `radial-gradient(ellipse 10% 12% at ${x/1.5}% ${y/1.5}%, #ffdf97 0%, #ffbd60dc 13%, #ff9c3855 28%, #ff8a201c 56%, transparent 100%)`
    ).join(","),
  }}/>;
}
