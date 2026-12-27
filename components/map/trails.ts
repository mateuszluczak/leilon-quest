// Marks stay in world space after their sprite moves. Replacing the layer on
// weather changes clears all old marks without restarting pedestrian routes.
export function leaveMark(actor: HTMLElement, x:number, y:number, angle:number, side:number, dust=false) {
  const layer = actor.closest("[data-map-world]")?.querySelector<HTMLElement>("[data-trails]");
  if (!layer || layer.dataset.trails !== (dust ? "clear" : "snow")) return;
  const mark = document.createElement("i");
  mark.className = dust ? "cart-dust" : "boot-print";
  mark.style.left = (x - Math.sin(angle)*side)+"px";
  mark.style.top = (y + Math.cos(angle)*side)+"px";
  mark.style.rotate = angle+"rad";
  mark.onanimationend = () => mark.remove();
  if (layer.childElementCount >= 320) layer.firstElementChild?.remove();
  layer.append(mark);
}
