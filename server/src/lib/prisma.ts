import "dotenv/config";

import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const adapter = new PrismaMariaDb({
    host: "127.0.0.1",
    port: 3306,

    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "upt_life",

    connectionLimit: 5,

    acquireTimeout: 30000,
    connectTimeout: 10000,
    idleTimeout: 60000,

    // Cho phép MySQL gửi RSA public key
    allowPublicKeyRetrieval: true,
  });

  return new PrismaClient({
    adapter,

    log:
      process.env.NODE_ENV === "development"
        ? ["error", "warn"]
        : ["error"],
  });
}

export const prisma =
  globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}