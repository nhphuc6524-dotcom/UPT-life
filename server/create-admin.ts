import "dotenv/config";

import bcrypt from "bcryptjs";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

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

  allowPublicKeyRetrieval: true,
});

const prisma = new PrismaClient({
  adapter,
});

async function main() {
  const email = "admin@upt.edu.vn";
  const password = "123456";

  const hashedPassword = await bcrypt.hash(password, 10);

  const admin = await prisma.user.upsert({
    where: {
      email,
    },

    update: {
      role: "ADMIN",
      password: hashedPassword,
      isOnline: false,
    },

    create: {
      fullName: "Quản trị viên UPT Life",
      studentId: "ADMIN001",
      email,
      password: hashedPassword,
      role: "ADMIN",
      isOnline: false,
    },
  });

  console.log("");
  console.log("================================");
  console.log("      ADMIN CREATED");
  console.log("================================");
  console.log("ID       :", admin.id);
  console.log("Email    :", admin.email);
  console.log("Role     :", admin.role);
  console.log("Password : 123456");
  console.log("================================");
  console.log("");
}

main()
  .catch((error) => {
    console.error("CREATE ADMIN ERROR:");
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });