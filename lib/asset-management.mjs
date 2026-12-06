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
