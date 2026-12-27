import { useLayoutEffect, useRef } from "react";

type Kind = "builder" | "lumberyard" | "ailon";

// All three sheets have 100px cells. Keep the visible bitmap stable while
// WebKit decodes a different sheet, including the builder's return journey.
export default function WorkerFrame({ kind }: { kind: Kind }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const shadow = useRef<HTMLCanvasElement>(null);
  const wood = kind === "lumberyard";
  const owner = kind === "ailon";
  const width = wood ? 125 : 100;
  const height = owner ? 158 : wood ? 170 : 173;
  useLayoutEffect(() => {
    const canvas = ref.current;
    const actor = canvas?.closest<HTMLElement>("[data-pedestrian]");
    const ctx = canvas?.getContext("2d");
    const shade = shadow.current?.getContext("2d");
    if (!canvas || !actor || !ctx || !shade) return;
    const sheets = new Map<string, HTMLImageElement>();
    function paint() {
      if (!actor || !ctx || !canvas || !shade) return;
      const female = actor.hasAttribute("data-female-worker") ? "-female" : "";
      const empty = actor.hasAttribute("data-empty") ? "-empty" : "";
      const file = owner ? "walking/ailon" : "buildings-workers/" + kind + female + empty;
      let sheet = sheets.get(file);
      if (!sheet) {
        sheet = new Image();
        sheets.set(file, sheet);
        sheet.onload = paint;
        sheet.src = "/sprites/" + file + ".png";
        return;
      }
      if (!sheet.complete || !sheet.naturalWidth) return;
      const frame = Number(actor.dataset.pose ?? (wood ? 1 : 0));
      const y = owner ? 158 : 135 - Number(actor.dataset.lift ?? 0);
      const x = frame * 100;
      // Prepare the silhouette off the visible frame, then tint it for the shadow.
      shade.clearRect(0, 0, width, height);
      shade.drawImage(sheet, x, y, 100, height, wood ? 25 : 0, 0, 100, height);
      // The swinging axe crosses the boundary between cells 4 and 5.
      if (wood && frame === 4) shade.clearRect(99, 75, 26, 35);
      if (wood && frame === 5) shade.drawImage(sheet, x-25, y+75, 25, 35, 0, 75, 25, 35);
      ctx.clearRect(0, 0, width, height);
      ctx.shadowColor = "rgba(34,19,9,.85)";
      ctx.shadowBlur = 2.8;
      ctx.drawImage(shade.canvas, 0, 0);
      shade.globalCompositeOperation = "source-in";
      shade.fillStyle = "black";
      shade.fillRect(0, 0, width, height);
      shade.globalCompositeOperation = "source-over";
    }
    const observer = new MutationObserver(paint);
    observer.observe(actor, { attributeFilter: ["data-pose", "data-lift", "data-empty", "data-female-worker"] });
    paint();
    return () => {
      observer.disconnect();
      for (const sheet of sheets.values()) sheet.onload = null;
    };
  }, [kind, wood, owner, width, height]);

  const pose = {
    position: "absolute", left: owner ? 0 : wood ? -19.5 : -13, top: owner ? 0 : wood ? -43.42 : -44,
    width: width * .26, height: owner ? 41 : wood ? 44.2 : 45,
    transformOrigin: owner ? "13px 38px" : wood ? "19.5px 43.42px" : "13px 44px",
    transform: kind === "builder" ? "scaleX(var(--chat-facing, var(--facing, 1)))" : "none",
  } as const;
  const skew = wood ? "var(--shadow-x, -.22)" : "-.22";
  return <>
    <canvas ref={shadow} width={width} height={height} style={{...pose, opacity:.25,
      transform: `matrix(1,0,${skew},-.4,0,0) ${kind === "builder" ? pose.transform : ""}`}} />
    <canvas ref={ref} width={width} height={height} style={pose}
      data-walker={owner ? "ailon" : undefined}
      data-resident={owner ? undefined : wood ? "lumberyard" : "builders_guild"} />
  </>;
}
