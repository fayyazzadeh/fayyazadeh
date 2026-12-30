import test from "node:test";
import assert from "node:assert/strict";
import { normalizeOrganizationBackup, decodeOrganizationBackup } from "../lib/organization-backup.mjs";

test("maps ITAM v3 JSON into company equipment and printer records", () => {
  const result = normalizeOrganizationBackup({
    version: 3, companyName: "نوراتک",
    assets: [{ id: "asset-1", hostname: "PC-01", owner: "واحد مالی", internalUserId: "101", deviceType: "PC", hasCriticalNotes: true, criticalNotes: "مهم", motherboard: "B760", cpu: "i5", ram: "16GB", storage: "1TB", gpu: "Onboard", peripherals: "REMOTE:{}", monitor: "Dell", notes: "10.0.0.2" }],
    printers: [{ id: "printer-1", name: "PRN-01", model: "HP", cartridgeModel: "85A", deviceType: "پرینتر", connection: "شبکه", networkAddress: "10.0.0.8", hostComputer: "", sharing: "", printing: "فعال", scanning: "غیرفعال", notesEnabled: false, notes: "" }]
  });
  assert.equal(result.kind, "itam");
  assert.equal(result.assets[0].internal_user_id, "101");
  assert.equal(result.assets[0].critical_notes, "مهم");
  assert.equal(result.printers[0].cartridge_model, "85A");
  assert.equal(result.printers[0].network_address, "10.0.0.8");
});

test("maps Service Access v2 JSON into sheets, services and credential records", () => {
  const result = normalizeOrganizationBackup({
    version: 2, companyName: "نوراتک",
    sheets: [{ id: "sheet-1", name: "سرویس‌ها", hint: "اصلی" }],
    data: { "sheet-1": [{ id: "service-1", name: "ERP", address: "دفتر", url: "https://erp.example", ip: "10.0.0.5", owner: "IT", notes: "internal", accounts: [{ id: "account-1", username: "admin", password: "Secret-123", role: "admin", notes: "main" }] }] }
  });
  assert.equal(result.kind, "service-access");
  assert.equal(result.services[0].sheet_id, result.sheets[0].id);
  assert.equal(result.services[0].url, "https://erp.example");
  assert.equal(result.accounts[0].service_id, result.services[0].id);
  assert.equal(result.accounts[0].password, "Secret-123");
});

test("rejects malformed or unsupported backup structures", () => {
  assert.throws(() => normalizeOrganizationBackup({ version: 3, assets: {}, printers: [] }), /ساختار فایل پشتیبان/);
  assert.throws(() => normalizeOrganizationBackup({ version: 2, sheets: [], data: {} }), /شیت معتبر/);
  assert.throws(() => normalizeOrganizationBackup({ version: 99 }), /فرمت فایل پشتیبان/);
});

test("decrypts the existing SECURE-ARCHIVE-V1 backup envelope", async () => {
  const password = "Correct-Horse-Battery-2026";
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: 310000, hash: "SHA-256" }, material, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const clear = new TextEncoder().encode(JSON.stringify({ version: 2, companyName: "نوراتک", sheets: [{ id: "s1", name: "Main" }], data: { s1: [] } }));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, clear));
  const b64 = (bytes) => btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
  const envelope = { format: "SECURE-ARCHIVE-V1", version: 1, algorithm: "AES-256-GCM", kdf: "PBKDF2-SHA256", iterations: 310000, salt: b64(salt), iv: b64(iv), ciphertext: b64(ciphertext) };
  const result = await decodeOrganizationBackup(envelope, password);
  assert.equal(result.kind, "service-access");
  assert.equal(result.companyName, "نوراتک");
});

test("rejects an encrypted backup opened with the wrong password", async () => {
  const envelope = { format: "SECURE-ARCHIVE-V1", version: 1, algorithm: "AES-256-GCM", kdf: "PBKDF2-SHA256", iterations: 310000, salt: "AAAAAAAAAAAAAAAAAAAAAA==", iv: "AAAAAAAAAAAAAAAA", ciphertext: "AAAAAAAAAAAAAAAAAAAAAA==" };
  await assert.rejects(() => decodeOrganizationBackup(envelope, "wrong-password"));
});

test("supports the legacy root-array ITAM backup format", () => {
  const result = normalizeOrganizationBackup([{ hostname: "OLD-PC", owner: "IT", deviceType: "PC" }]);
  assert.equal(result.kind, "itam");
  assert.equal(result.assets.length, 1);
  assert.equal(result.assets[0].hostname, "OLD-PC");
  assert.deepEqual(result.printers, []);
});
