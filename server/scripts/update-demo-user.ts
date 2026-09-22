
import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma.js";

async function main() {
  const newPassword = "123456";

  const hashedPassword = await bcrypt.hash(newPassword, 10);

  const user = await prisma.user.update({
    where: {
      id: 1,
    },
    data: {
      fullName: "NGUYỄN HOÀNG PHÚC",
      studentId: "K14THO0023",
      email: "nguyenhoangphuc.23.k14@stu.upt.edu.vn",
      birthDate: new Date("2004-05-06T00:00:00.000Z"),
      major: "Công nghệ thông tin",
      className: "K15THO2",
      educationType: "Đại học",
      password: hashedPassword,
    },
  });

  console.log("");
  console.log("================================");
  console.log("       DEMO USER UPDATED");
  console.log("================================");
  console.log(`ID: ${user.id}`);
  console.log(`Name: ${user.fullName}`);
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
