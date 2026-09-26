import "dotenv/config";

import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

const adapter = new PrismaMariaDb({
  host: "127.0.0.1",
  port: 3306,
  user: "root",
  password: "123456",
  database: "upt_life",

  connectionLimit: 1,
  acquireTimeout: 10000,
  connectTimeout: 10000,
    allowPublicKeyRetrieval: true,

});

const prisma = new PrismaClient({
  adapter,
  log: ["error", "warn"],
});

async function main() {
  console.log("1. Testing connection...");

  await prisma.$connect();

  console.log("2. Connected!");

  const result = await prisma.$queryRaw`
    SELECT 1 AS test;
  `;

  console.log("3. Query result:", result);

  const user = await prisma.user.findUnique({
    where: {
      email: "nguyenhoangphuc.23.k14@stu.upt.edu.vn",
    },
    select: {
      id: true,
      fullName: true,
      email: true,
    },
  });

  console.log("4. User:", user);

  await prisma.$disconnect();

  console.log("5. Disconnected.");
}

main()
  .catch(async (error) => {
    console.error("DATABASE TEST ERROR:");
    console.error(error);

    await prisma.$disconnect();
  });