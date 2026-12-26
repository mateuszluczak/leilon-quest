import { memo, type CSSProperties } from "react";

// Work points along the base and scaffolds, as percentages of the artwork.
const sites: Record<string, number[][]> = {
  market: [[16,76],[40,73],[80,57],[91,82]],
  graveyard: [[17,64],[43,86],[78,76]],
  tower_of_talivar: [[17,84],[56,94],[85,87]],
  palisade: [[9,70],[45,61],[84,53]],
};
const base = [[17,72],[46,89],[82,73]];

export default memo(function ConstructionDust({id, night}: {id:string; night:boolean}) {
  if (night) return null;
  const anchors = sites[id] ?? base;
  return <div aria-hidden="true" className="work-dust absolute inset-0 pointer-events-none motion-reduce:hidden">
    {anchors.map(([left,top],j) => (
      <div key={j} className="absolute" style={{left:left+"%",top:top+"%"}}>
        {[-1,1,-.28,.6,-.65].map((spread,i) => (
          <span key={i} style={{
            "--dx": spread*(24+j*5)+"px", "--rise": -(15+i*4)+"px",
            "--size": (i%2 ? 52 : 42)+"px",
            animationDuration: 2.1 + j*.18+"s",
            animationDelay: -(j*.76+.36)+i*.052+"s",
          } as CSSProperties}/>
        ))}
      </div>
    ))}
  </div>;
});
