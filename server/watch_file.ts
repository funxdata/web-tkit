// server/watch_file.ts
import { normalize, SEPARATOR } from "@std/path";
import { invalidate_realtime } from "./realtime.ts";
import { invalidate_view_css } from "./parsecss.ts";

const IGNORED_DIRS = new Set([
  "node_modules",
  "plugin",
  "dist",
  ".git",
  ".vscode",
  ".cache",
  // 工具元数据目录：Reasonix 会持续写入 .reasonix/tasks，触发前端无意义刷新
  ".reasonix",
  ".deno",
]);

const isIgnored = (filePath: string): boolean => {
  const parts = normalize(filePath).split(SEPARATOR);
  for (const part of parts) {
    if (IGNORED_DIRS.has(part)) return true;
  }
  return false;
};

const DEBOUNCE_MS = 100;

export interface WatcherHandle {
  stop: () => void;
}

export const Watch_Files = (
  clients: Set<WebSocket>,
  onReload?: (paths: string[]) => void,
): WatcherHandle => {
  const watcher = Deno.watchFs(["./"]);

  const pending = new Set<string>();
  let timer: number | null = null;

  const flush = (): void => {
    timer = null;
    if (pending.size === 0) return;
    const paths = [...pending];
    pending.clear();

    // 文件被改写后必须让编译缓存失效，否则 mtime 精度低时可能返回旧产物
    for (const filePath of paths) {
      if (filePath.endsWith(".ts") || filePath.endsWith(".js")) {
        invalidate_realtime(filePath);
      } else if (filePath.endsWith(".css")) {
        invalidate_view_css(filePath);
      }
    }

    console.log(`[watch] ${paths.length} file(s) changed, reload`);
    onReload?.(paths);

    for (const client of clients) {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send("reload");
        } catch (err) {
          console.error("[watch] send failed:", err);
          clients.delete(client);
        }
      }
    }
  };

  (async (): Promise<void> => {
    for await (const event of watcher) {
      if (!["modify", "create", "remove"].includes(event.kind)) continue;

      const relevant = event.paths.filter((p) => !isIgnored(p));
      if (relevant.length === 0) continue;

      for (const p of relevant) pending.add(p);
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(flush, DEBOUNCE_MS);
    }
  })();

  return {
    stop: (): void => {
      if (timer !== null) clearTimeout(timer);
      watcher.close();
    },
  };
};

