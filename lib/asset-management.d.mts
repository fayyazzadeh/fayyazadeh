export function chunkAssets<T>(assets: T[], pageSize?: number): T[][];
export function getCriticalNotesPageNumber<T extends { id: string }>(criticalAssets: T[], assetId: string, firstPageNumber: number, pageSize?: number): number | null;
export function companyInventoryTitle(companyName: string): string;
export function moveItem<T>(items: T[], fromIndex: number, toIndex: number): T[];
export function searchAssets<T>(items: T[], query: string): T[];

export type BackupImportPreview = {
  assets: Array<{ id: string; [key: string]: any }>;
  printers: Array<{ id: string; [key: string]: any }>;
  companyName?: string;
  sourceVersion: number | "legacy" | "unspecified";
  report: {
    defaultedFields: number;
    replacedIds: number;
  };
};
export function prepareBackupImport(
  parsed: unknown,
  makeId?: (kind: "asset" | "printer") => string
): BackupImportPreview;
export function createBackupFilename(companyName: string, date?: Date): string;

export function createItamExcelBlob(input: { assets: Array<Record<string, any>>; printers: Array<Record<string, any>>; companyName: string; generatedAt?: Date }): Blob;
