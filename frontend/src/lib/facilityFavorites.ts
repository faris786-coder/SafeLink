const STORAGE_KEY = "safelink.favoriteFacilities";

function read(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function write(ids: Set<string>): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...ids]));
}

export function getFavoriteIds(): Set<string> {
  return read();
}

export function isFavorite(id: string): boolean {
  return read().has(id);
}

export function toggleFavorite(id: string): boolean {
  const ids = read();
  const nowFavorite = !ids.has(id);
  if (nowFavorite) ids.add(id);
  else ids.delete(id);
  write(ids);
  return nowFavorite;
}
