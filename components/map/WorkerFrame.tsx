import { useLayoutEffect, useRef } from "react";

type Kind = "builder" | "lumberyard" | "ailon";

// Finite set of bundled poses, shared by every worker. Bake both blurs once,
// then copy the outlined sprite and its soft silhouette on each pose change.
const poses = new Map<string, HTMLCanvasElement>();
function bakePose(sheet:HTMLImageElement, frame:number, y:number, width:number, height:number, wood:boolean) {
  const tile = document.createElement("canvas");
  tile.width = width * 2;
  tile.height = height;
  const ink = tile.getContext("2d");
  if (!ink) return;
  const x = frame * 100;
  const raw = document.createElement("canvas");
  raw.width = width;
  raw.height = height;
  const cell = raw.getContext("2d");
  if (!cell) return;
  cell.drawImage(sheet, x, y, 100, height, wood ? 25 : 0, 0, 100, height);
  // The swinging axe crosses the boundary between cells 4 and 5.
  if (wood && frame === 4) cell.clearRect(99, 75, 26, 35);
  if (wood && frame === 5) cell.drawImage(sheet, x-25, y+75, 25, 35, 0, 75, 25, 35);
  ink.shadowColor = "black";
  ink.shadowBlur = wood ? 8 : 10;
  ink.shadowOffsetX = width;
  ink.drawImage(raw, 0, 0);
  ink.clearRect(0, 0, width, height);
  ink.beginPath();
  ink.rect(0, 0, width, height);
  ink.clip();
  ink.shadowColor = "rgba(34,19,9,.85)";
  ink.shadowBlur = 2.8;
  ink.shadowOffsetX = 0;
  ink.drawImage(raw, 0, 0);
  return tile;
}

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
      const key = file + ":" + frame + ":" + y;
      let tile = poses.get(key);
      if (!tile) {
        tile = bakePose(sheet, frame, y, width, height, wood);
        if (!tile) return;
        poses.set(key, tile);
      }
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(tile, 0, 0, width, height, 0, 0, width, height);
      shade.clearRect(0, 0, width, height);
      shade.drawImage(tile, width, 0, width, height, 0, 0, width, height);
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
