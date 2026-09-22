
import { prisma } from "../src/lib/prisma.js";

async function main() {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      fullName: true,
      studentId: true,
      email: true,
    },
  });

  console.log("");
  console.log("========== USERS ==========");

  for (const user of users) {
    console.log(
      `ID: ${user.id} | Name: ${user.fullName} | StudentID: ${user.studentId} | Email: ${user.email}`
    );
  }

  console.log("===========================");
  console.log(`Total: ${users.length}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
