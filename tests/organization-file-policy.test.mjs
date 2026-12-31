import test from "node:test";
import assert from "node:assert/strict";
import { validateOrganizationFile, sanitizeOrganizationFileName } from "../lib/organization-file-policy.mjs";

test("rejects executable or unsupported company uploads before requesting storage access", () => {
  assert.deepEqual(validateOrganizationFile({ name: "payload.exe", type: "application/x-msdownload", size: 120 }), {
    valid: false, error: "نوع این فایل پشتیبانی نمی‌شود."
  });
});

test("accepts a supported workbook within the configured upload limit", () => {
  assert.deepEqual(validateOrganizationFile({
    name: "inventory.xlsx",
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    size: 1024
  }), { valid: true });
});

test("rejects empty and oversized files", () => {
  assert.equal(validateOrganizationFile({ name: "empty.pdf", type: "application/pdf", size: 0 }).error, "فایل خالی است.");
  assert.equal(validateOrganizationFile({ name: "large.pdf", type: "application/pdf", size: 52 * 1024 * 1024 }).error, "حجم فایل از سقف مجاز ۵۰ مگابایت بیشتر است.");
});

test("sanitizes path characters without losing a useful Persian filename", () => {
  assert.equal(sanitizeOrganizationFileName("../گزارش شبکه ۱۴۰۵.xlsx"), "گزارش شبکه ۱۴۰۵.xlsx");
});

test("rejects a MIME type that does not match the filename extension", () => {
  assert.equal(validateOrganizationFile({ name: "inventory.xlsx", type: "application/pdf", size: 1024 }).valid, false);
});

test("sanitizes Windows path separators before storing a filename", () => {
  assert.equal(sanitizeOrganizationFileName("..\\\\private\\\\backup.json"), "backup.json");
});
