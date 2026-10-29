import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    const pairs: Array<[string, string]> = [
      ["/privacy", "/legal/privacy"],
      ["/terms", "/legal/terms"],
      ["/refund-policy", "/legal/refund"],
      ["/cancellation-policy", "/legal/cancellation"],
      ["/tools/fire-calculator", "/tools"],
      ["/tools/sip-calculator", "/tools"],
      ["/tools/step-up-sip-calculator", "/tools"],
      ["/tools/financial-health-check", "/tools"],
      ["/tools/goal-calculator", "/tools"],
      ["/tools/emi-calculator", "/tools"],
      ["/tools/net-worth-calculator", "/tools"],
      ["/tools/emergency-fund-calculator", "/tools"],
      ["/tools/asset-allocation-calculator", "/tools"],
      ["/tools/retirement-calculator", "/tools"],
      ["/app", "/"],
      ["/app/overview", "/"],
      ["/app/login", "/"],
      ["/app/signup", "/"],
      ["/login", "/"],
      ["/signup", "/"],
    ];
    return pairs.map(([source, destination]) => ({ source, destination, permanent: false }));
  },
};

export default nextConfig;
