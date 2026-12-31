export type DailyOutput = {
  lost?: {food:number; materials:number};
  percent: number;
  gross: number[];
  net: number[];
  shortage: number;
  debt: number;
};
export type MorningNotice = { journal?:ReportDay[]; date: string; previousDate?: string; weather?: import("./weather").Weather; output?: DailyOutput; event?: {gameDate?:string; pl:string; en:string} };

export type ReportDay = Pick<MorningNotice,"date"|"weather"|"event"> & {output:DailyOutput};

export function summarize(days:ReportDay[]):DailyOutput|undefined {
  const last=days.at(-1);
  if (!last || days.length===1) return last?.output;
  const sum=(field:"gross"|"net")=>[0,1,2].map(i=>days.reduce((n,d)=>n+d.output[field][i],0));
  const lost = days.reduce((total,d)=>({
    materials:total.materials+(d.output.lost?.materials??0),
    food:total.food+(d.output.lost?.food??0),
  }), {food:0,materials:0});
  return { ...(lost.food || lost.materials ? {lost} : {}), percent:100,gross:sum("gross"),net:sum("net"),
    shortage:days.reduce((n,d)=>n+d.output.shortage,0),debt:last.output.debt};
}
