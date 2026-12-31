import { isTouchPhone } from "@/lib/useMediaQuery";
import { AUTOMATIC, musicUrl, type AudioScene } from "@/lib/city-audio";

export async function preloadCity(root:HTMLElement, assets:string[], scene:AudioScene, track:string|null, cancelled:()=>boolean) {
  const rendered = Array.from(root.querySelectorAll<HTMLImageElement>("img:not([loading=lazy])"));
  // On phones decode only mounted artwork. The full catalogue includes every
  // building tier, weather overlay and walker sheet, even in list view.
  if (isTouchPhone()) {
    await Promise.allSettled([document.fonts.ready, ...rendered.map(img=>img.decode())]);
    return;
  }
  const seen = new Set(rendered.map(img=>img.getAttribute("src")));
  const mobile = window.matchMedia("(max-width: 767px)").matches;
  const queue = assets.filter(url=>!seen.has(url) && (!mobile || url.startsWith("/audio/") || url.startsWith("/sprites/buildings/")));
  if(track && track!==AUTOMATIC) queue.unshift(musicUrl(track));
  async function worker() {
    while(!cancelled() && queue.length) {
      const url=queue.shift()!;
      try {
        if(url.startsWith("/audio/")) await scene.audioFile(url);
        else if(url.startsWith("/api/music/")) {
          const player=new Audio();
          scene.preloadedMusic={url,player};
          await new Promise<void>(resolve=>{
            player.oncanplaythrough=player.onerror=()=>resolve();
            player.preload="auto";
            player.src=url;
          });
        } else {
          const img=new Image();
          img.src=url;
          await img.decode();
        }
      } catch { /* Missing optional artwork must not block the map. */ }
    }
  }
  await Promise.allSettled([document.fonts.ready,...rendered.map(img=>img.decode()),...Array.from({length:6},worker)]);
}
