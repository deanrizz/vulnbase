import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // middleware.ts needs the `postgres` client + node:crypto for a live
  // per-request user lookup (instant revocation on delete/role-change) —
  // neither works in the default Edge middleware runtime. Not yet in this
  // Next.js version's experimental-config types, though it's a supported,
  // working runtime flag (confirmed via the "Experiments" banner + live
  // requests) — hence the suppression rather than an `any` cast.
  experimental: {
    // @ts-expect-error -- nodeMiddleware isn't in ExperimentalConfig's types yet
    nodeMiddleware: true,
  },
};

export default nextConfig;
