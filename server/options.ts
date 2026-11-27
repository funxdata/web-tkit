// server/options.ts

export interface ServeOptions {
  /** 监听地址，默认 0.0.0.0（所有 IPv4 网卡）。 */
  host: string;
  /** 监听端口，默认 8864。 */
  port: number;
  /** 是否自动打开浏览器，默认 true。 */
  open: boolean;
}

const DEFAULT_HOST = "0.0.0.0";
const DEFAULT_PORT = 8864;

export const SERVE_USAGE = `用法: deno task view [选项]

选项:
  --host <addr>   监听地址，默认 ${DEFAULT_HOST}
  --port <port>   监听端口，默认 ${DEFAULT_PORT}（1-65535）
  --no-open       不自动打开浏览器
  --help          显示帮助

环境变量: HOST、PORT、NO_OPEN=1`;

/**
 * 解析 `deno task view` 的参数。
 *
 * 优先级：命令行 > 环境变量 > 默认值。
 */
export const parseServeOptions = (
  args: string[],
  env: Record<string, string | undefined> = {},
): ServeOptions => {
  let host = env.HOST?.trim() || DEFAULT_HOST;
  let portRaw: string | undefined = env.PORT?.trim() || undefined;
  let open = !isTruthy(env.NO_OPEN);

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === "--no-open") {
      open = false;
      continue;
    }
    if (arg === "--help") {
      throw new HelpRequested();
    }
    if (arg === "--host" || arg === "--port") {
      const value = args[i + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`${arg} 需要一个值`);
      }
      if (arg === "--host") host = value.trim();
      else portRaw = value.trim();
      i++;
      continue;
    }
    if (arg.startsWith("--host=")) {
      host = arg.slice("--host=".length).trim();
      continue;
    }
    if (arg.startsWith("--port=")) {
      portRaw = arg.slice("--port=".length).trim();
      continue;
    }

    throw new Error(`未知参数：${arg}`);
  }

  if (!host) throw new Error("host 不能为空");
  if (/[/\s]/.test(host)) throw new Error(`无效的 host：${host}`);

  const port = portRaw === undefined ? DEFAULT_PORT : Number(portRaw);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`无效的端口：${portRaw}（需为 1-65535 的整数）`);
  }

  return { host, port, open };
};

/** 用于区分 `--help`：调用方打印用法后正常退出。 */
export class HelpRequested extends Error {
  constructor() {
    super("help requested");
    this.name = "HelpRequested";
  }
}

/** 是否为“监听全部地址”的通配 host。 */
export const isWildcardHost = (host: string): boolean =>
  host === "0.0.0.0" || host === "::";

const isTruthy = (value: string | undefined): boolean =>
  value !== undefined && /^(1|true|yes|on)$/i.test(value.trim());
