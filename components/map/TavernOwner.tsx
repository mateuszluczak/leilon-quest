"use client";

import { memo, useEffect, useRef } from "react";

// One pour per visit. Hold the bucket upright before and after the throw,
// then tip it back using the dry frame instead of reversing the falling water.
const pour = [
  [0, 780], [1, 260], [2, 220], [3, 145], [4, 170], [5, 245],
  [2, 180], [1, 210], [6, 630], [7, 3370],
] as const;

export default memo(function TavernOwner({width, height}: {width:number; height:number}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const owner = ref.current;
    if (!owner) return;
    let timer = 0;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    function play(index: number) {
      if (!owner) return;
      if (index === pour.length) {
        if (owner.querySelector("[data-followed]")) { timer = window.setTimeout(() => play(index), 750); return; }
        owner.style.opacity = "0";
        timer = window.setTimeout(() => play(0), 12000 + Math.random()*18000);
        return;
      }
      const [frame, delay] = pour[index];
      owner.style.setProperty("--bucket", -26*frame+"px");
      owner.style.opacity = "1";
      timer = window.setTimeout(() => play(index+1), delay);
    }
    function sync() {
      clearTimeout(timer);
      if (!owner) return;
      if (owner.querySelector("[data-followed]")) { if (!document.hidden) play(0); return; }
      owner.style.opacity = "0";
      if (!motion.matches && !document.hidden) timer = window.setTimeout(() => play(0), 1500 + Math.random()*3800);
    }
    sync();
    motion.addEventListener("change",sync);
    document.addEventListener("visibilitychange",sync);
    return () => {
      clearTimeout(timer);
      motion.removeEventListener("change",sync);
      document.removeEventListener("visibilitychange",sync);
    };
  },[]);

  // The door is on the right facade of the 308×274 tavern artwork.
  const scale = Math.min(width/308,height/274);
  const pose = {
    background:"url(/sprites/walking/ailon.png) no-repeat var(--bucket, 0px) -41px / 208px 117px",
    transformOrigin:"50% 38px",
  };
  return <div ref={ref} data-pedestrian aria-hidden="true" className="absolute pointer-events-none transition-opacity duration-300 motion-reduce:hidden"
    style={{opacity:0, left:width/2+90*scale-13, top:height/2+81*scale-38,
      width:26,height:41,transformOrigin:"50% 38px",transform:`scale(${scale}) scale(var(--stature, 1))`}}>
    <div className="absolute inset-0" style={{...pose,transform:"matrix(1,0,-.22,-.4,0,0)",filter:"brightness(0) blur(1.2px)",opacity:.25}} />
    <div data-walker="ailon" className="sprite-outline absolute inset-0" style={pose} />
  </div>;
});
