export const warehouseLimits: Record<string,number> = {
  // Emergency supplies must cover rebuilding both the Guild and warehouse.
  ruined: 100, level_1: 500, level_2: 1000, level_3: 1500,
};

export function storageLimit(sites: readonly {id:string; level:string}[]) {
  const warehouse = sites.find(b => b.id === "warehouse");
  return warehouse ? warehouseLimits[warehouse.level] ?? 500 : Infinity;
}

// A downgrade or migration must never destroy already stored goods.
export function storeBalance(before:number, after:number, limit:number) {
  return Math.min(after, Math.max(before, limit));
}
