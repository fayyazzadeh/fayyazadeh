export function chunkAssets<T>(assets: T[], pageSize?: number): T[][];
export function companyInventoryTitle(companyName: string): string;
export function moveItem<T>(items: T[], fromIndex: number, toIndex: number): T[];
export function searchAssets<T extends Record<string, unknown>>(items: T[], query: string): T[];
