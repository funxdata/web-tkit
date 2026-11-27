// server/init.ts
// 生成最小可运行项目骨架。
// 所有写入都使用当前目录下的相对路径，避免写到磁盘根目录（/ 或 D:\）。
import { exists } from "@std/fs";

const app_html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>web-toolkit</title>
  <link rel="stylesheet" href="/assets/css/base.css" />
</head>
<body>
  <div id="app">
    <h1>web-ToolKit from index.html!</h1>
  </div>
</body>
<script type="module" src="/src/app.ts"></script>
</html>`;

const app_info = `
  console.log("this web-kit is info");
  const app_doc = document.getElementById("app") as HTMLElement;
  app_doc.innerHTML = "<h1>web-ToolKit from index.html!</h1>";
  `;

const base_css_info = `
  @import "tailwindcss";
  .my-button {
    @apply p-4 bg-blue-500 text-white rounded-lg;
  }
  `;

const deno_cfg = `
{
    "version": "0.0.1",
    "tasks": {
        "view": "deno run --allow-net --allow-read --allow-write --allow-run --allow-env --allow-ffi --allow-sys jsr:@funxdata/toolkit/view",
        "pack": "deno run --allow-net --allow-read --allow-write --allow-run --allow-env --allow-ffi --allow-sys jsr:@funxdata/toolkit/pack"
    },
    "imports": {
        "@funxdata/toolkit": "jsr:@funxdata/toolkit"
    },
    "compilerOptions": {
      "lib": ["dom", "dom.iterable", "esnext","deno.ns"]
    },
    "nodeModulesDir": "auto"
}
`;

const targets = [
  "./index.html",
  "./src/app.ts",
  "./assets/css/base.css",
  "./deno.json",
];

for (const target of targets) {
  if (await exists(target)) {
    console.warn(`⚠️ 将覆盖已存在的 ${target}`);
  }
}

await Deno.mkdir("src", { recursive: true });
await Deno.mkdir("assets/css", { recursive: true });

await Deno.writeTextFile("./index.html", app_html);
await Deno.writeTextFile("./src/app.ts", app_info);
await Deno.writeTextFile("./assets/css/base.css", base_css_info);
await Deno.writeTextFile("./deno.json", deno_cfg);

const cmd = new Deno.Command("deno", {
  args: ["update", "--latest"],
  stdout: "inherit",
  stderr: "inherit",
});
const status = await cmd.spawn().status;
console.log("deno update code:", status.code);

// Tailwind v4 的原生依赖（@tailwindcss/oxide）会在首次 `deno task view`
// 编译 CSS 时由 tailwindcss 自动准备；`deno run npm:@tailwindcss/oxide` 会因
// 该包没有 bin 而报 "Failed resolving binary export"，因此这里不再执行。
console.log("完成。运行 `deno task view` 启动开发服务器。");
