import SeasonalTrees from "./SeasonalTrees";
import { memo, useRef, useEffect } from "react";
import type { Weather } from "@/lib/weather";
import { crowns } from "@/lib/tree-crowns";

export const hollows = [
  [60,49,7], [113,68,4], [169,92,9], [196,117,6], [258,167,5],
  [301,204,7], [357,230,8], [388,237,5], [412,219,6], [473,194,5],
  [507,186,8], [553,170,4], [579,177,6], [653,208,8], [696,247,6],
  [752,265,5], [738,305,5], [783,309,6], [799,267,5], [798,231,4],
  [771,307,4], [544,133,5], [566,131,5], [489,131,5], [400,150,6],
  [621,302,6], [566,322,7], [494,331,9], [519,342,4], [623,370,8],
  [698,387,7], [749,363,6], [786,422,9], [830,454,7], [864,517,10],
];

// Uneven edges, broken highlights and smaller satellite pools vary by site.
// Keep the water itself unfiltered so it stays sharp when the map is magnified.
export const pools = [
  "M-9 .15 Q-8 -.6 -5.3 -.75 L-4.1 -1.32 Q-2 -1.7 -.8 -1.5 L.6 -1.94 Q3 -2.13 4.1 -1.48 L6 -1.3 5.38 -.95 Q10 -.75 8.3 .08 L6.7 .43 Q5.7 .42 5.2 1.24 L3 1.55 1.9 1.42 .9 1.86 Q-2.4 2.26 -3.4 1.48 L-5.8 1.25 -5.3 .95 -8 .64Z",
  "M-9.6 -.6 L-8 -1 -4.8 -.9 Q-3.8 -1.8 -1.1 -2 L1 -1.7 2 -1.8 Q4 -1.2 3.4 -.73 L6.9 -.44 Q9 -.3 9.5 .29 L8 .82 5.3 .73 4.4 1.2 Q3.8 2.2 .8 1.88 L-1.6 1.32 -3.6 1.54 -4.17 .92 Q-7.9 .96 -6.8 .33 L-8.6 .18Z",
  "M-7.9 -.26 L-6.7 -.93 -4.5 -.8 Q-3 -1.8 .5 -1.4 L2 -2.1 4.8 -2.3 Q6.8 -2 6.1 -1.22 L7 -1.08 6.6 -.48 Q10 .12 7.6 .47 L4.9 .51 3.4 1.05 2.3 .94 Q-.08 1.88 -1.6 1.25 L-4 1.65 Q-7 1.71 -6.14 .84 L-8.7 .45Z",
];

function Puddle({index,animated}: {animated:boolean;index: number}) {
  const shape = pools[index % pools.length];
  const shift = index % 4 - 1.5;
  return <>
    <path d={shape} transform="translate(-.3 .08) scale(1.34 1.51)" fill="#332c24" opacity=".09" />
    <path d={shape} transform="scale(1.14 1.23)" fill="#302b24" opacity=".17" />
    <path d={shape} fill="url(#wet-sky)" />
    <g transform={`translate(${shift} 0)`}>
      <path d="M-5 -.26l2.4 -.06 1.2 .1 -2.2 .08z M.3 -.62l3.8 -.12 -1 .2z M-2.8 .52l3.7 -.14 1.5 .13 -2.8 .12z"
        fill="#d0d5c9" opacity=".48" />
      <path d="M-3.8 .85l1.97 .14 1.13 -.06 -.92 .17 -1.45 -.02Z M2 -.1l2 -.03 -.26 .14Z"
        fill="#e1dfc8" opacity=".61" />
      {animated && <ellipse className="puddle-ring" style={{animationDelay:-index*.63+"s"}} rx="2.4" ry=".93"
        fill="none" stroke="#e0eeee" strokeWidth=".15" strokeOpacity=".73" />}
    </g>
    {index%2 === 0 && <path d="M-10.7 -.28l.7 -.16 1 .09 -.8 .29 -.79 -.02Z M5 1.9l1 -.28 1.56 .07 -.87 .28Z" fill="#9ea8a5" opacity=".52"/>}
  </>;
}

export default memo(function TerrainWeather({animated=true, weather, autumn, spring, winter}: {animated?:boolean; spring:boolean; winter:boolean; weather: Weather; autumn:boolean}) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if (!animated || !layer.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(entries=>{
      for (const entry of entries) entry.target.toggleAttribute("data-offscreen",!entry.isIntersecting);
    }, {rootMargin:"80px"});
    layer.current.querySelectorAll(".tree-crown,.leilon-leaf,.road-puddles > svg[viewBox]").forEach(node=>observer.observe(node));
    return ()=>observer.disconnect();
  }, [animated,weather,autumn,spring]);
  const storm = weather === "storm";
  const background = "url(/sprites/map-background.webp)";
  return <div ref={layer} className="contents">
    {(autumn || spring) && <SeasonalTrees animated={animated} spring={spring} weather={weather} />}
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden motion-reduce:hidden">
      {animated && !autumn && !spring && crowns.map(([x,y,w,h],i) =>
        <div key={i} className="tree-crown absolute origin-bottom" style={{
          left: (x-w/2)/9+"%", top: (y-h/2)/617*100+"%", width: w/9+"%", height: h/617*100+"%",
          backgroundImage: winter || weather === "snow" ? "url(/sprites/terrain-snow.webp), "+background : background,
          backgroundSize: 900/w*100+"% "+617/h*100+"%",
          backgroundPosition: (x-w/2)/(900-w)*100+"% "+(y-h/2)/(617-h)*100+"%",
          backgroundRepeat: "no-repeat",
          maskImage: "radial-gradient(ellipse 52% 52%, black 57%, transparent 99%)",
          animationDuration: ((storm ? 1.65 : 4.7) + i%4*.19)+"s", animationDelay: -x/215+"s",
          "--gust": storm ? "-10deg" : weather === "rain" ? "-4deg" : "2.6deg",
        } as React.CSSProperties} />
      )}
    </div>
    {(storm || weather === "rain") && (
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none road-puddles">
        <svg width="0" height="0"><defs>
          <linearGradient id="wet-sky" x2="0" y2="1">
            <stop stopColor="#383832" stopOpacity=".58" />
            <stop offset=".31" stopColor="#656b69" stopOpacity=".43" />
            <stop offset=".58" stopColor="#909d9c" stopOpacity=".66" />
            <stop offset=".9" stopColor="#abb7b5" stopOpacity=".66" />
            <stop offset="1" stopColor="#979e98" stopOpacity=".49" />
          </linearGradient>
        </defs></svg>
        {/* Small local surfaces keep detail at high zoom without a city-sized bitmap. */}
        {hollows.map(([x,y,r],i) => (
          <svg key={i} viewBox="-20 -7 40 14" width="182.4" height="63.84" className="absolute"
            style={{left:x/9+"%",top:y/617*100+"%",transform:"translate(-50%, -50%)"}}>
            <g transform={`rotate(${i%5*2-4}) scale(${(i%2?-1:1)*r/9*(storm?1.18:.91)} ${.64+(i%5)*.11})`}>
              <Puddle animated={animated} index={i} />
            </g>
          </svg>
        ))}
      </div>
    )}
  </div>;
});
