"use client";
import { mapFrame, cancelMapFrame } from "./mapFrames";
import { gatePassage } from "./CityGates";
import { leaveMark } from "./trails";

import type { AudioScene } from "@/lib/city-audio";
import { useEffect, useRef } from "react";

// Road centre on the 1500px terrain preview. Pass between the palisade
// and the east tower, then pull up south of the fountain.
const road = "M1535 960 C1478 913 1440 914 1426 855 S1366 770 1332 737 Q1302 698 1281 680 L1262 660 C1245 638 1225 632 1205 625";
const scale = 4096 / 1500;

export default function MarketCart({scene,dust}:{dust:boolean;scene:AudioScene}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cart = ref.current;
    if (!cart) return;
    const passage = gatePassage(cart,scene);
    const curve = document.createElementNS("http://www.w3.org/2000/svg", "path");
    curve.setAttribute("d", road);
    const length = curve.getTotalLength();
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let distance = 0;
    let inbound = true;
    let last = 0;
    let request = 0;
    let timer = 0;

    function wait(seconds: number) {
      last = 0;
      timer = window.setTimeout(() => {
        request = mapFrame(tick);
      }, seconds * 1000);
    }

    function tick(now: number) {
      const dt = last ? Math.min(100, now - last) / 1000 : 0;
      last = now;
      // The wagon clears the gate about 100 road units from the market.
      // Use the same speed profile in both directions.
      const fromMarket = inbound ? length - distance : distance;
      const outside = Math.max(0, Math.min(1, (fromMarket - 100) / 120));
      const gallop = outside * outside * (3 - 2 * outside);
      const speed = 5 + 15 * Math.min(1, fromMarket / 75) + 30 * gallop;
      if (!inbound && cart!.dataset.followed && distance + speed * dt >= length - 40) {
        inbound = true;
        distance = length - distance;
      }
      distance = Math.min(length, distance + speed * dt);
      const point = curve.getPointAtLength(inbound ? distance : length - distance);
      passage(point.x*scale,point.y*scale);
      if (dust && Math.floor(distance*scale/10) !== Math.floor((distance-speed*dt)*scale/10) && dt>0) {
        const rear = curve.getPointAtLength(inbound ? distance-9 : length-distance+9);
        leaveMark(cart!,rear.x*scale,rear.y*scale,0,Math.random()*10-5,true);
      }
      scene.setCart(distance < length ? {
        sound:"cart", x:point.x*scale, y:point.y*scale, volume:.82, rate:.76+speed/90,
      } : undefined);
      const frame = distance === length ? 0 : Math.floor(distance * scale / 8) % 8;
      cart!.style.transform = `translate3d(${point.x * scale}px, ${point.y * scale}px, 0) scaleX(${inbound ? -1 : 1}) scale(1.3)`;
      cart!.style.zIndex = String(Math.round(point.y * scale));
      cart!.style.backgroundPosition = `${-frame * 84}px -165px`;
      if (distance < length) {
        request = mapFrame(tick);
        return;
      }
      distance = 0;
      inbound = !inbound;
      wait(inbound ? 12 + Math.random() * 23 : 5 + Math.random() * 6);
    }

    function stop() {
      passage();
      scene.setCart();
      cancelMapFrame(request);
      clearTimeout(timer);
    }
    function sync() {
      stop();
      if (!motion.matches) wait(1 + Math.random() * 4);
    }
    sync();
    motion.addEventListener("change", sync);
    return () => {
      motion.removeEventListener("change", sync);
      stop();
    };
  }, [scene,dust]);

  return (
    <div ref={ref} data-resident="market" aria-hidden="true" className="sprite-outline absolute pointer-events-none motion-reduce:hidden"
      style={{
        transformOrigin: "42px 57px", left: -42, top: -57, width: 84, height: 72, transform: "translateX(-100px)",
        background: "url(/sprites/buildings-workers/market.png) no-repeat 0 -165px / 672px 378px",
      }}>
      <div className="absolute inset-x-0 bottom-0 -z-10 h-8"
        style={{ background: "radial-gradient(ellipse, #1d130b70, transparent 70%)", transform: "rotate(18deg)" }} />
    </div>
  );
}
