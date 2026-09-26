import "dotenv/config";
import mariadb from "mariadb";

const pool = mariadb.createPool({
  host: "127.0.0.1",
  port: 3306,
  user: "root",
  password: "123456",
  database: "upt_life",

  connectionLimit: 1,

  connectTimeout: 10000,
  acquireTimeout: 10000,

  allowPublicKeyRetrieval: true,
});

async function main() {
  let connection;

  try {
    console.log("1. Đang kết nối MariaDB driver...");

    connection = await pool.getConnection();

    console.log("2. MariaDB driver CONNECTED!");

    const result = await connection.query(
      "SELECT 1 AS test"
    );

    console.log("3. SELECT 1:", result);

    const users = await connection.query(
      `
      SELECT id, fullName, email
      FROM User
      WHERE email = ?
      LIMIT 1
      `,
      ["nguyenhoangphuc.23.k14@stu.upt.edu.vn"]
    );

    console.log("4. USER:", users);

  } catch (error) {
    console.error("MARIADB DRIVER ERROR:");
    console.error(error);
  } finally {
    if (connection) {
      connection.release();
    }

    await pool.end();

    console.log("5. Connection closed.");
  }
}

main();