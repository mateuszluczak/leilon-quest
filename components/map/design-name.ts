import { rebuildNames, designAt, type Design, type Land } from "@/lib/plots";

const names:Record<Design,[string,string]>={
  ...rebuildNames,house:["Mały dom","Small house"],houseM:["Średni dom","Medium house"],houseL:["Duży dom","Large house"],
  farm:["Mała farma","Small farm"],farmM:["Średnia farma","Medium farm"],farmL:["Duża farma","Large farm"],
  yard:["Stocznia","Barge yard"],
};
export function designName(key:Design,pl:boolean){return names[key][pl?0:1]}

export function houseName(id:string,land:Land,pl:boolean){
  return designName(designAt(land,id),pl);
}
