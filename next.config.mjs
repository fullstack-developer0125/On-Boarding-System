/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ["puppeteer", "handlebars", "better-sqlite3", "mysql2", "bcryptjs"]
  },
  serverRuntimeConfig: {
    bodyParser: { sizeLimit: "20mb" }
  }
};

export default nextConfig;
