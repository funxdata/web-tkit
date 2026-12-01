// server/server.ts
import { getLocalIPs } from "./localip.ts";
import { isWildcardHost, parseServeOptions, SERVE_USAGE, HelpRequested } from "./options.ts";
import { ReqHandler } from "./handler.ts";
import { Watch_Files } from "./watch_file.ts";

const options = (() => {
  try {
    return parseServeOptions(Deno.args, Deno.env.toObject());
  } catch (err) {
    if (err instanceof HelpRequested) {
      console.log(SERVE_USAGE);
      Deno.exit(0);
    }
    console.error(err instanceof Error ? err.message : String(err));
    console.error(SERVE_USAGE);
    Deno.exit(1);
  }
})();

const SocketConns = new Set<WebSocket>();
const handler = ReqHandler(SocketConns);

// 异步启动文件监听，不阻塞主线程
Watch_Files(SocketConns);

// 通配监听时打印所有可用地址，便于选择（VPN / 多网卡场景）
const displayHosts = isWildcardHost(options.host)
  ? ["127.0.0.1", ...getLocalIPs()]
  : [options.host];
const urls = displayHosts.map((host) =>
  `http://${formatHost(host)}:${options.port}`
);

let server: Deno.HttpServer;
try {
  server = Deno.serve(
    { hostname: options.host, port: options.port, onListen: () => {} },
    handler,
  );
} catch (err) {
  if (err instanceof Deno.errors.AddrInUse) {
    console.error(
      `端口 ${options.port} 已被占用，请用 --port 指定其他端口（或设置 PORT）。`,
    );
    Deno.exit(1);
  }
  throw err;
}

console.log(`[web-tkit] 监听 ${options.host}:${options.port}`);
for (const url of urls) console.log(`  ${url}`);

// 自动打开浏览器（--no-open 或 NO_OPEN=1 可关闭）
if (options.open) {
  openBrowser(urls[0]);
}

function formatHost(host: string): string {
  return host.includes(":") ? `[${host}]` : host;
}

function openBrowser(url: string): void {
  const [cmd, ...args] = Deno.build.os === "windows"
    ? ["cmd", "/c", "start", "", url]
    : Deno.build.os === "darwin"
    ? ["open", url]
    : ["xdg-open", url];

  try {
    // 桌面启动器 / 浏览器的诊断输出（例如 Chromium 在已有实例上打开新标签时，
    // zygote 退出打印的 "Broken pipe"）与开发服务器无关，不应污染终端日志。
    const child = new Deno.Command(cmd, {
      args,
      stdin: "null",
      stdout: "null",
      stderr: "null",
    }).spawn();

    child.status.then(({ code }) => {
      if (code !== 0) {
        console.warn(
          `[web-tkit] 自动打开浏览器失败（退出码 ${code}），请手动访问 ${url}`,
        );
      }
    }).catch((err) => {
      console.warn(
        `[web-tkit] 无法自动打开浏览器：${
          err instanceof Error ? err.message : err
        }，请手动访问 ${url}`,
      );
    });
  } catch (err) {
    console.warn(
      `[web-tkit] 无法自动打开浏览器：${
        err instanceof Error ? err.message : err
      }，请手动访问 ${url}`,
    );
  }
}

// 显式保持 server 引用，避免 future 重构时被误判为未使用
void server;
