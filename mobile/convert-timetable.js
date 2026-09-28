const fs = require("fs");

const csvPath =
  "./assets/data/ThoiKhoaBieu_Full.csv";

const jsonPath =
  "./assets/data/ThoiKhoaBieu_Full.json";

const text =
  fs.readFileSync(csvPath, "utf8")
    .replace(/^\uFEFF/, "");

function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];

    if (c === '"') {
      if (quoted && next === '"') {
        cell += '"';
        i++;
      } else {
        quoted = !quoted;
      }

      continue;
    }

    if (c === "," && !quoted) {
      row.push(cell.trim());
      cell = "";
      continue;
    }

    if (
      (c === "\n" || c === "\r") &&
      !quoted
    ) {
      if (c === "\r" && next === "\n") {
        i++;
      }

      row.push(cell.trim());
      cell = "";

      if (row.some((v) => v !== "")) {
        rows.push(row);
      }

      row = [];
      continue;
    }

    cell += c;
  }

  if (cell || row.length) {
    row.push(cell.trim());

    if (row.some((v) => v !== "")) {
      rows.push(row);
    }
  }

  return rows;
}

const rows = parseCSV(text);

const records = [];

for (let i = 1; i < rows.length; i++) {
  const row = rows[i];

  // Bảng TKB chính có đúng 11 cột
  if (row.length !== 11) {
    continue;
  }

  const [
    className,
    subjectName,
    lecturer,
    day1,
    periods1,
    room1,
    day2,
    periods2,
    room2,
    startDate,
    note,
  ] = row;

  // Bỏ dòng tiêu đề lặp nếu có
  if (
    className === "Lớp" ||
    subjectName === "Tên môn học"
  ) {
    continue;
  }

  if (!className || !subjectName) {
    continue;
  }

  const sessions = [];

  if (day1 || periods1 || room1) {
    sessions.push({
      day: day1 || "",
      periods: periods1 || "",
      room: room1 || "",
    });
  }

  if (day2 || periods2 || room2) {
    sessions.push({
      day: day2 || "",
      periods: periods2 || "",
      room: room2 || "",
    });
  }

  records.push({
    className,
    subjectName,
    lecturer: lecturer || "",
    sessions,
    startDate: startDate || "",
    note: note || "",
  });
}

const classes =
  [...new Set(
    records.map((x) => x.className)
  )].sort();

const output = {
  source: "ThoiKhoaBieu_Full.csv",
  count: records.length,
  classes,
  data: records,
};

fs.writeFileSync(
  jsonPath,
  JSON.stringify(output, null, 2),
  "utf8"
);

console.log("Đã tạo JSON thành công");
console.log("Số học phần:", records.length);
console.log("Số lớp:", classes.length);
