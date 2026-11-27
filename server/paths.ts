// server/paths.ts
// 路径与 URL 处理的纯函数：跨平台判断文件是否在根目录内、安全解码 URL。
import { isAbsolute, relative, SEPARATOR } from "@std/path";

/**
 * 判断 `absPath` 是否位于 `root` 内（含 root 本身）。
 *
 * 不能用 `startsWith(root + "/")`：Windows 的路径分隔符是反斜杠，
 * 那样会把所有子路径都判为越界。
 */
export const isInsideRoot = (root: string, absPath: string): boolean => {
  const rel = relative(root, absPath);
  if (rel === "") return true; // root 本身
  if (isAbsolute(rel)) return false; // 不同盘符
  return rel !== ".." && !rel.startsWith(".." + SEPARATOR);
};

/**
 * 解码 URL pathname；非法百分号编码返回 null，由调用方响应 400。
 */
export const decodePathname = (pathname: string): string | null => {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return null;
  }
};
