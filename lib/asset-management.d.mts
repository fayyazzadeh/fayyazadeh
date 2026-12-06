export function chunkAssets<T>(assets: T[], pageSize?: number): T[][];
export function companyInventoryTitle(companyName: string): string;
export type InventoryPrintItem<A, P> =
  | { kind: "system"; asset: A; number: number }
  | { kind: "printer"; printer: P; number: number };
export function chunkInventory<A, P>(
  assets: A[],
  printers: P[],
  pageSize?: number,
): InventoryPrintItem<A, P>[][];
