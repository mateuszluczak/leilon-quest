import { useTranslation } from "@/lib/i18n";

// Solid shapes and a double rim keep the symbols legible on parchment and dark wood.
const symbols = {
  gold: ["Gold", "#4d2a0b", "#ffd468", <>
    <path d="M5 10v7c0 4 14 4 14 0v-7z"/>
    <path d="M5 13q7 4 14 0M5 16q7 4 14 0" fill="none" stroke="#79430d" strokeWidth="1.25"/>
    <ellipse cx="12" cy="9" rx="7" ry="3.5" stroke="#79430d" strokeWidth="1.2"/>
    <path d="M8 9l4-2 4 2-4 2z" fill="#a66412"/>
  </>],
  materials: ["Materials", "#183342", "#9fd8ee", <>
    <g transform="rotate(-25 12 12)" stroke="#183342" strokeWidth="1">
      <rect x="4" y="6" width="16" height="6" rx="2.7"/>
      <rect x="4" y="12" width="16" height="6" rx="2.7"/>
      <ellipse cx="7" cy="9" rx="2.6" ry="3"/>
      <ellipse cx="7" cy="15" rx="2.6" ry="3"/>
      <path d="M11 9h6m-6 6h5" strokeLinecap="round"/>
    </g>
  </>],
  food: ["Food", "#582b12", "#ffba6f",
    <path d="M12 3q-4 4 0 7 4-3 0-7M5 7q0 5 6 6 0-5-6-6m14 0q0 5-6 6 0-5 6-6M5 13q0 5 6 5v3h2v-3q6 0 6-5-5 0-7 4-2-4-7-4"/>],
  days: ["Construction time", "#39263e", "#efd8ff",
    <path fillRule="evenodd" d="M5.5 4h13v2H17v1q0 3-3.5 5Q17 14 17 17v1h1.5v2h-13v-2H7v-1q0-3 3.5-5Q7 10 7 7V6H5.5ZM9 6v1h6V6Zm0 11 3-2 3 2q0-2-3-4-3 2-3 4"/>],
  crew: ["Required builders", "#143a34", "#a9ead2", <>
    <circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/>
    <path d="M3.5 17q.5-5 4.5-4.5 4 0 4 6H5Zm9-3q5-4 8 3l-1.5 1.5h-5q0-3-1.5-4.5"/>
    <path d="M4 9h8m0 0h8" stroke="#a9ead2" strokeWidth="1.8"/>
  </>],
  population: ["Citizens", "#203820", "#bfdf95", <>
    <circle cx="12" cy="8" r="3.7"/><path d="M5 17q1-5 7-5t7 5q-7 6-14 0"/>
  </>],
  buildings: ["Buildings", "#493421", "#efd3a1",
    <path d="M5 8h3V5h2v3h4V5h2v3h3v3l-2 2v6h-3v-3a2 2 0 0 0-4 0v3H7v-6l-2-2z"/>],
  ruins: ["Ruins", "#502d21", "#ffba8d",
    <path d="M5 17V8h3V5h4l-2 6 2 1-3 5zm7 0 3-6h4v6zm-5 1h10v2H7z"/>],
  guards: ["Guards", "#183342", "#9fd8ee",
    <path fillRule="evenodd" d="M12 4q3 2 7 2v5q0 6-7 10-7-4-7-10V6q4 0 7-2zm0 3v11q5-3 5-7V8q-3 0-5-1z"/>],
  housing: ["Housing", "#493421", "#efd3a1",
    <path d="m3 12 9-8 9 8h-3v7h-5v-5h-2v5H6v-7z"/>],
  morale: ["Morale", "#541f24", "#ffaaa4",
    <path d="M12 19 5 12C1 6 9 3 12 8c3-5 11-2 7 4Z"/>],
} as const;

type Props = { size?:number; className?:string; label?:string };
function medallion(key:keyof typeof symbols) {
  const [name,base,ink,glyph]=symbols[key];
  return function CityIcon({size=19,className,label}:Props){
    const tr=useTranslation();
    const title=label??tr(name);
    return <svg viewBox="0 0 24 24" width={size} height={size} className={className}
      style={{flexShrink:0,verticalAlign:"middle"}} role="img" aria-label={title}>
      <title>{title}</title>
      <circle cx="12" cy="12" r="11.5" fill={base} stroke="#382414"/>
      <circle cx="12" cy="12" r="10.5" fill="none" stroke={ink} strokeOpacity=".78"/>
      <g fill={ink}>{glyph}</g>
    </svg>;
  };
}

export const GoldIcon=medallion("gold");
export const MaterialsIcon=medallion("materials");
export const FoodIcon=medallion("food");
export const DaysIcon=medallion("days");
export const CrewIcon=medallion("crew");
export const PopulationIcon=medallion("population");
export const BuildingsIcon=medallion("buildings");
export const RuinsIcon=medallion("ruins");
export const GuardsIcon=medallion("guards");
export const HousingIcon=medallion("housing");
export const MoraleIcon=medallion("morale");

export function ResourceIcon({resource,size=16}:{resource:string;size?:number}){
  if(resource==="gold")return <GoldIcon size={size}/>;
  if(resource==="materials")return <MaterialsIcon size={size}/>;
  if(resource==="food")return <FoodIcon size={size}/>;
  return null;
}
