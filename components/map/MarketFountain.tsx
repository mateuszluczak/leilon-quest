// Stream endpoints in the 553 × 397 market sprite, from each lip to the pool below.
const streams = [
  [193.5, 236, 193, 255],
  [247, 236, 247.5, 255],
  [219.5, 247, 219.5, 271],
  [179, 255, 178.5, 274],
  [259.5, 255, 260, 274],
  [219.5, 276, 221, 294],
];

export default function MarketFountain({ night, sprite }: { night: boolean; sprite?: string }) {
  const offset = sprite === "market-level_2" ? "translate(6 5)"
    : sprite === "market-level_3" ? "translate(22 2) scale(.9 .89)" : undefined;
  return (
    <svg aria-hidden="true" viewBox="0 0 553 397" className="market-fountain absolute inset-0 w-full h-full pointer-events-none motion-reduce:hidden"
      opacity={night ? 0.32 : 0.86} fill="none" strokeLinecap="round">
      <g transform={offset}>
      <g transform="translate(219.5 232)">
        <ellipse className="fountain-wave" rx="20" ry="11" />
        <ellipse className="fountain-wave" rx="20" ry="11" style={{ animationDelay: "-1.2s" }} />
      </g>
      {streams.map(([x, y, endX, endY], i) => {
        const d = `M${x} ${y} Q${endX} ${y + 3} ${endX} ${endY}`;
        return (
          <g key={x + "-" + y}>
            <path d={d} stroke="#ace2ee" strokeWidth="1.8" opacity=".42" />
            <path d={d} className="fountain-flow" style={{ animationDelay: `-${i * 0.17}s` }} />
            <g transform={`translate(${endX} ${endY})`}>
              <ellipse rx="2.6" ry="1" fill="#d2f3ff" opacity=".48" />
              <ellipse className="fountain-wave" rx="6" ry="2.4"
                style={{ animationDuration: "1.1s", animationDelay: `-${i * 0.31}s` }} />
            </g>
          </g>
        );
      })}
      </g>
    </svg>
  );
}
