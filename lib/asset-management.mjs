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

export function companyInventoryTitle(companyName) {
  const name = typeof companyName === "string" ? companyName.trim() : "";
  if (!name) return "مدیریت دارایی IT";
  return name.startsWith("شرکت ") ? `مدیریت دارایی IT ${name}` : `مدیریت دارایی IT شرکت ${name}`;
}


export function chunkInventory(assets, printers, pageSize = 8) {
  if (!Array.isArray(assets) || !Array.isArray(printers)) {
    throw new TypeError("assets and printers must be arrays");
  }
  const combined = [
    ...assets.map((asset, index) => ({ kind: "system", asset, number: index + 1 })),
    ...printers.map((printer, index) => ({ kind: "printer", printer, number: index + 1 })),
  ];
  return chunkAssets(combined, pageSize);
}
