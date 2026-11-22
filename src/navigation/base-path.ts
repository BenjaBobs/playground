export const APP_BASE_PATH = "/playground";

export function isAppPath(pathname: string): boolean {
  return pathname === APP_BASE_PATH || pathname.startsWith(APP_BASE_PATH + "/");
}
