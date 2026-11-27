// server/handler.ts
import { extname, normalize, resolve } from "@std/path";
import { contentType } from "@std/media-types";
import { real_time_info } from "./realtime.ts";
import { view_tailwindcss } from "./parsecss.ts";
import { decodePathname, isInsideRoot } from "./paths.ts";

const ROOT = resolve(".");

// 开发服务器不应把版本库元数据、环境变量和密钥文件暴露到局域网。
const BLOCKED_SEGMENTS = new Set([
  ".git",
  ".env",
  ".vscode",
  ".idea",
  "node_modules",
]);
const BLOCKED_SUFFIXES = [".pem", ".key", ".p12", ".pfx"];

const isSensitivePath = (pathname: string): boolean => {
  const parts = pathname.split(/[\\/]+/).filter(Boolean);
  if (
    parts.some((part) =>
      BLOCKED_SEGMENTS.has(part) || part.startsWith(".env.")
    )
  ) return true;

  const lower = pathname.toLowerCase();
  return BLOCKED_SUFFIXES.some((suffix) => lower.endsWith(suffix));
};

const text = (body: string, status = 200): Response =>
  new Response(body, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });

export const ReqHandler = (
  clients: Set<WebSocket>,
): (req: Request) => Promise<Response> => {
  return async function req_Handler(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const pathname = decodePathname(url.pathname);
    if (pathname === null) {
      return text("Bad Request", 400);
    }

    const absPath = normalize(resolve(ROOT, "." + pathname));

    if (!isInsideRoot(ROOT, absPath)) {
      return text("Forbidden", 403);
    }

    // 敏感文件统一按不存在处理，避免泄露 .git / .env / 私钥
    if (isSensitivePath(pathname)) {
      return text("Not found", 404);
    }

    // WebSocket live reload
    if (pathname === "/live") {
      const origin = req.headers.get("origin");
      if (origin) {
        try {
          if (new URL(origin).host !== url.host) {
            return text("Forbidden", 403);
          }
        } catch {
          return text("Forbidden", 403);
        }
      }

      const { socket, response } = Deno.upgradeWebSocket(req);
      socket.onopen = () => clients.add(socket);
      socket.onclose = () => clients.delete(socket);
      socket.onerror = () => clients.delete(socket);
      return response;
    }

    // .ts / .js
    if (pathname.endsWith(".ts") || pathname.endsWith(".js")) {
      try {
        const code = await real_time_info(absPath);
        return new Response(code, {
          headers: { "Content-Type": "application/javascript; charset=utf-8" },
        });
      } catch (err) {
        console.error("[handler] ts:", err);
        return text("TS file not found", 404);
      }
    }

    // .css
    if (pathname.endsWith(".css")) {
      try {
        const css = await view_tailwindcss(absPath);
        return new Response(css, {
          headers: { "Content-Type": "text/css; charset=utf-8" },
        });
      } catch (err) {
        console.error("[handler] css:", err);
        return text("CSS compile error", 500);
      }
    }

    // 静态文件
    try {
      const stat = await Deno.stat(absPath);
      if (stat.isFile) {
        const mime = contentType(extname(pathname)) ??
          "application/octet-stream";
        const content = await Deno.readFile(absPath);
        return new Response(content, {
          headers: { "Content-Type": mime },
        });
      }
    } catch {
      // fallthrough
    }

    // 带扩展名但未命中静态文件：直接 404，避免把 index.html 返回给 JS/CSS/图片
    if (extname(pathname)) {
      return text("Not found", 404);
    }

    // 兜底：index.html + LiveReload 注入
    try {
      let html = await Deno.readTextFile(resolve(ROOT, "index.html"));
      // 端口/主机取自页面自身，不再硬编码 8864，便于 --port 与反向代理。
      const reloadScript = `
<script defer>
(() => {
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(proto + "//" + location.host + "/live");
  ws.onmessage = (e) => { if (e.data === "reload") location.reload(); };
})();
</script>
</body>`;
      html = html.replace("</body>", reloadScript);
      return new Response(html, {
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    } catch (err) {
      console.error("[handler] index.html:", err);
      return text("index.html not found", 500);
    }
  };
};
