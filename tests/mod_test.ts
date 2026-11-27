import {
  assert,
  assertEquals,
  assertFalse,
  assertThrows,
} from "jsr:@std/assert@^1";
import { join, resolve } from "@std/path";
import { decodePathname, isInsideRoot } from "../server/paths.ts";
import {
  HelpRequested,
  isWildcardHost,
  parseServeOptions,
} from "../server/options.ts";
import { buildRemoteDir } from "../server/release_path.ts";

Deno.test("isInsideRoot: 根目录与子路径", () => {
  const root = resolve("fixtures", "root");
  assert(isInsideRoot(root, root));
  assert(isInsideRoot(root, join(root, "index.html")));
  assert(isInsideRoot(root, join(root, "src", "app.ts")));
});

Deno.test("isInsideRoot: 拒绝越界路径", () => {
  const root = resolve("fixtures", "root");
  assertFalse(isInsideRoot(root, join(root, "..", "secret.env")));
  assertFalse(isInsideRoot(root, join(root, "..")));
  assertFalse(isInsideRoot(root, resolve("fixtures", "other", "x")));
});

Deno.test("decodePathname: 合法与非法编码", () => {
  assertEquals(decodePathname("/src/app.ts"), "/src/app.ts");
  assertEquals(decodePathname("/a%20b.css"), "/a b.css");
  assertEquals(decodePathname("/%E0%A4%A"), null);
});

Deno.test("parseServeOptions: 默认值", () => {
  assertEquals(parseServeOptions([], {}), {
    host: "0.0.0.0",
    port: 8864,
    open: true,
  });
});

Deno.test("parseServeOptions: 命令行与环境变量", () => {
  assertEquals(
    parseServeOptions(
      ["--host", "172.10.5.20", "--port=9000", "--no-open"],
      {},
    ),
    { host: "172.10.5.20", port: 9000, open: false },
  );
  assertEquals(
    parseServeOptions([], {
      HOST: "127.0.0.1",
      PORT: "7000",
      NO_OPEN: "1",
    }),
    { host: "127.0.0.1", port: 7000, open: false },
  );
  // 命令行优先于环境变量
  assertEquals(
    parseServeOptions(["--port", "9001"], { PORT: "7000" }).port,
    9001,
  );
});

Deno.test("parseServeOptions: 非法输入", () => {
  assertThrows(() => parseServeOptions(["--port", "70000"], {}), Error);
  assertThrows(() => parseServeOptions(["--port", "abc"], {}), Error);
  assertThrows(() => parseServeOptions(["--host", "a/b"], {}), Error);
  assertThrows(() => parseServeOptions(["--unknown"], {}), Error);
  assertThrows(() => parseServeOptions(["--host"], {}), Error);
});

Deno.test("parseServeOptions: --help", () => {
  assertThrows(() => parseServeOptions(["--help"], {}), HelpRequested);
});

Deno.test("isWildcardHost", () => {
  assert(isWildcardHost("0.0.0.0"));
  assert(isWildcardHost("::"));
  assertFalse(isWildcardHost("127.0.0.1"));
  assertFalse(isWildcardHost("172.10.5.20"));
});

Deno.test("buildRemoteDir: 结尾斜杠与分隔符", () => {
  assertEquals(buildRemoteDir("release", "1.1.8"), "release/1.1.8");
  assertEquals(buildRemoteDir("release/", "1.1.8"), "release/1.1.8");
  assertEquals(buildRemoteDir("a/b", "2.0.0"), "a/b/2.0.0");
  assertEquals(buildRemoteDir("./out", "0.2.22"), "out/0.2.22");
});
