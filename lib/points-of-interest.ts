export interface PointOfInterest {
  id: string;
  name: string;
  description: string;
  // Centre and clickable area in the 4096 × 2806 map canvas.
  x: number;
  y: number;
  width: number;
  height: number;
}

export const POINTS_OF_INTEREST: readonly PointOfInterest[] = [
  {
    id: "idol_island",
    name: "Idol Island",
    description: "Three stone figures stand among the low shrubs on this rocky islet. From the docks of Leilon, their silhouettes rise above the water.",
    x: 1005, y: 2120, width: 640, height: 360,
  },
];
