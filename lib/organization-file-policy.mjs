export const ORGANIZATION_FILE_MAX_BYTES = 50 * 1024 * 1024;

const allowedMimeByExtension = {
  json: ["application/json", "text/json"],
  xlsx: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  xls: ["application/vnd.ms-excel", "application/octet-stream"],
  csv: ["text/csv", "application/csv", "application/vnd.ms-excel"],
  pdf: ["application/pdf"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  doc: ["application/msword", "application/octet-stream"],
  pptx: ["application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  ppt: ["application/vnd.ms-powerpoint", "application/octet-stream"],
  txt: ["text/plain"],
  png: ["image/png"],
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
};

export function sanitizeOrganizationFileName(value) {
  const name = String(value ?? "").replace(/\\/g, "/").split("/").pop() ?? "";
  return name
    .replace(/[\\u0000-\\u001f\\u007f]/g, "")
    .replace(/[<>:"|?*]/g, "_")
    .trim()
    .slice(0, 160);
}

export function validateOrganizationFile(file) {
  if (!file || typeof file.name !== "string" || !file.name.trim()) {
    return { valid: false, error: "نام فایل معتبر نیست." };
  }
  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { valid: false, error: "فایل خالی است." };
  }
  if (file.size > ORGANIZATION_FILE_MAX_BYTES) {
    return { valid: false, error: "حجم فایل از سقف مجاز ۵۰ مگابایت بیشتر است." };
  }
  const name = sanitizeOrganizationFileName(file.name);
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  const allowedTypes = allowedMimeByExtension[extension];
  if (!allowedTypes) return { valid: false, error: "نوع این فایل پشتیبانی نمی‌شود." };
  const mime = String(file.type ?? "").toLowerCase();
  if (mime && !allowedTypes.includes(mime)) {
    return { valid: false, error: "پسوند و نوع محتوای فایل با یکدیگر مطابقت ندارند." };
  }
  return { valid: true };
}
