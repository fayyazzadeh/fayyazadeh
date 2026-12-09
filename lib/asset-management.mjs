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
