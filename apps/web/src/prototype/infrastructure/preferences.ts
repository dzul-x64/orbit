export type PrefKey = "orbit-motion" | "orbit-ambient";

export function getPref(key: PrefKey): boolean {
  try {
    if (typeof localStorage === "undefined") {
      return false;
    }
    return localStorage.getItem(key) === "true";
  } catch {
    return false;
  }
}

export function setPref(key: PrefKey, value: boolean): void {
  try {
    if (typeof localStorage === "undefined") {
      return;
    }
    localStorage.setItem(key, String(value));
  } catch {}
}
