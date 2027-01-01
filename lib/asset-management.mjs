export function chunkAssets(assets, pageSize = 8) {
  if (!Array.isArray(assets)) throw new TypeError("assets must be an array");
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new RangeError("pageSize must be a positive integer");
  }
  const pages = [];
  for (let index = 0; index < assets.length; index += pageSize) {
    pages.push(assets.slice(index, index + pageSize));
  }
  return pages;
}

export function getCriticalNotesPageNumber(criticalAssets, assetId, firstPageNumber, pageSize = 8) {
  if (!Array.isArray(criticalAssets)) throw new TypeError("criticalAssets must be an array");
  if (!Number.isInteger(firstPageNumber) || firstPageNumber < 1) {
    throw new RangeError("firstPageNumber must be a positive integer");
  }
  if (!Number.isInteger(pageSize) || pageSize < 1) {
    throw new RangeError("pageSize must be a positive integer");
  }
  const index = criticalAssets.findIndex((asset) => asset.id === assetId);
  return index < 0 ? null : firstPageNumber + Math.floor(index / pageSize);
}

export function companyInventoryTitle(companyName) {
  const name = typeof companyName === "string" ? companyName.trim() : "";
  if (!name) return "مدیریت دارایی IT";
  return name.startsWith("شرکت ") ? `مدیریت دارایی IT ${name}` : `مدیریت دارایی IT شرکت ${name}`;
}

export function moveItem(items, fromIndex, toIndex) {
  if (!Array.isArray(items)) throw new TypeError("items must be an array");
  if (!Number.isInteger(fromIndex) || !Number.isInteger(toIndex) ||
      fromIndex < 0 || fromIndex >= items.length ||
      toIndex < 0 || toIndex >= items.length) {
    return items.slice();
  }
  const reordered = items.slice();
  const [item] = reordered.splice(fromIndex, 1);
  reordered.splice(toIndex, 0, item);
  return reordered;
}


export function searchAssets(items, query) {
  if (!Array.isArray(items)) throw new TypeError("items must be an array");
  const needle = typeof query === "string" ? query.trim().toLocaleLowerCase() : "";
  if (!needle) return items.slice();
  return items.filter((item) =>
    Object.entries(item ?? {}).some(([key, value]) =>
      key !== "id" &&
      value !== null &&
      value !== undefined &&
      String(value).toLocaleLowerCase().includes(needle)
    )
  );
}


const assetDefaults = {
  updatedAt: "",
  owner: "",
  internalUserId: "",
  deviceType: "PC",
  hasCriticalNotes: false,
  criticalNotes: "",
  hostname: "",
  motherboard: "",
  cpu: "",
  ram: "",
  storage: "",
  gpu: "",
  peripherals: "",
  monitor: "",
  notes: "",
};

const printerDefaults = {
  updatedAt: "",
  registeredAt: "",
  name: "",
  model: "",
  cartridgeModel: "",
  deviceType: "پرینتر",
  connection: "USB",
  networkAddress: "",
  hostComputer: "",
  sharing: "غیرفعال",
  printing: "فعال",
  scanning: "غیرفعال",
  notesEnabled: false,
  notes: "",
};

function defaultId(prefix) {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeRecords(records, defaults, kind, report, makeId) {
  const seenIds = new Set();
  return records.map((record, index) => {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      throw new TypeError(`Invalid ${kind} record at index ${index}`);
    }

    const item = { ...defaults, ...record };
    for (const key of Object.keys(defaults)) {
      if (record[key] === undefined || record[key] === null) {
        report.defaultedFields += 1;
      }
    }

    if (kind === "asset") {
      item.internalUserId = item.internalUserId == null ? "" : String(item.internalUserId);
      item.hostname = String(item.hostname ?? "").toUpperCase();
      item.hasCriticalNotes = Boolean(item.hasCriticalNotes);
      item.criticalNotes = String(item.criticalNotes ?? "");
    } else {
      item.notesEnabled = record.notesEnabled == null ? Boolean(item.notes) : Boolean(record.notesEnabled);
    }

    const currentId = typeof item.id === "string" ? item.id.trim() : "";
    if (!currentId || seenIds.has(currentId)) {
      item.id = makeId(kind);
      report.replacedIds += 1;
    } else {
      item.id = currentId;
    }
    seenIds.add(item.id);
    return item;
  });
}

/**
 * Converts supported historical ITAM JSON backups into the current in-memory shape.
 * The input object is never mutated and no data is persisted or transmitted.
 */
export function prepareBackupImport(parsed, makeId = defaultId) {
  const isLegacyArray = Array.isArray(parsed);
  if (!isLegacyArray && (!parsed || typeof parsed !== "object")) {
    throw new TypeError("Invalid backup root");
  }

  const rawAssets = isLegacyArray ? parsed : parsed.assets;
  if (!Array.isArray(rawAssets)) throw new TypeError("Backup does not contain an assets array");
  const rawPrinters = !isLegacyArray && Array.isArray(parsed.printers) ? parsed.printers : [];
  const report = { defaultedFields: 0, replacedIds: 0 };

  const assets = normalizeRecords(rawAssets, assetDefaults, "asset", report, makeId);
  const printers = normalizeRecords(rawPrinters, printerDefaults, "printer", report, makeId);
  const sourceVersion = isLegacyArray
    ? "legacy"
    : (Number.isInteger(parsed.version) ? parsed.version : "unspecified");

  return {
    assets,
    printers,
    companyName: !isLegacyArray && typeof parsed.companyName === "string" ? parsed.companyName : undefined,
    sourceVersion,
    report,
  };
}

/** Builds a collision-resistant JSON backup filename using the browser's local time. */
export function createBackupFilename(companyName, date = new Date()) {
  const trimmedCompanyName = typeof companyName === "string" ? companyName.trim() : "";
  if (!trimmedCompanyName) throw new TypeError("Company name is required");

  const safeCompanyName = trimmedCompanyName
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "-")
    .replace(/[. ]+$/g, "")
    .trim();
  if (!safeCompanyName) throw new TypeError("Company name is not valid for a filename");

  const pad = (value) => String(value).padStart(2, "0");
  const timestamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}-${pad(date.getMilliseconds(), 3)}`;
  return `${safeCompanyName}_${timestamp}.json`;
}
