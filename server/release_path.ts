// server/release_path.ts
import { join } from "@std/path";

/**
 * 拼接又拍云的远端目录：`<cloudDir>/<version>`。
 *
 * 不再直接用 `cloudDir + version`，避免得到 `release1.1.8` 这类错误前缀。
 */
export const buildRemoteDir = (cloudDir: string, version: string): string =>
  join(cloudDir, version).replaceAll("\\", "/").replace(/\/+$/, "");
