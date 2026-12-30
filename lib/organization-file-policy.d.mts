export const ORGANIZATION_FILE_MAX_BYTES: number;
export function sanitizeOrganizationFileName(value: string): string;
export function validateOrganizationFile(file: { name: string; type?: string; size: number }): { valid: true } | { valid: false; error: string };
