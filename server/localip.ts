// server/localip.ts

/** 返回本机所有可用的非回环 IPv4 地址（去重、跳过链路本地）。 */
export const getLocalIPs = (): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const iface of Deno.networkInterfaces()) {
    if (iface.family !== "IPv4") continue;
    const address = iface.address;
    if (address === "127.0.0.1") continue;
    // 169.254.0.0/16 是链路本地地址，通常不可路由
    if (address.startsWith("169.254.")) continue;
    if (seen.has(address)) continue;
    seen.add(address);
    result.push(address);
  }

  return result;
};

/** 兼容旧接口：返回第一个可用地址，没有则回退到回环地址。 */
export const getLocalIP = (): string => getLocalIPs()[0] ?? "127.0.0.1";
