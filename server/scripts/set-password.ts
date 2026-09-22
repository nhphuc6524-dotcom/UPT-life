import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";

async function main() {
  const studentId = "K14THO0023";
  const newPassword = "123456";

  const hashedPassword = await bcrypt.hash(newPassword, 10);

  const user = await prisma.user.update({
    where: {
      studentId,
    },
    data: {
      password: hashedPassword,
    },
  });

  console.log("");
  console.log("================================");
  console.log("       PASSWORD UPDATED");
  console.log("================================");
  console.log(`User: ${user.fullName}`);
  console.log(`Student ID: ${user.studentId}`);
  console.log(`Email: ${user.email}`);
  console.log(`Password: ${newPassword}`);
  console.log("================================");
  console.log("");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
