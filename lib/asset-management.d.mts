export function chunkAssets<T>(assets: T[], pageSize?: number): T[][];
export function getCriticalNotesPageNumber<T extends { id: string }>(criticalAssets: T[], assetId: string, firstPageNumber: number, pageSize?: number): number | null;
export function companyInventoryTitle(companyName: string): string;
export function moveItem<T>(items: T[], fromIndex: number, toIndex: number): T[];
export function searchAssets<T>(items: T[], query: string): T[];
