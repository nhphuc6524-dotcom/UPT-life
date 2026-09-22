export type Student = {
  id: number;
  name: string;
  major: string;
  className: string;
  initials: string;
  color: string;
  online: boolean;
};

export const students: Student[] = [
  {
    id: 1,
    name: "Nguyễn Hoàng Nam",
    major: "Công nghệ thông tin",
    className: "D22CNTT01",
    initials: "NN",
    color: "#2563EB",
    online: true,
  },
  {
    id: 2,
    name: "Trần Minh Anh",
    major: "Kinh doanh quốc tế",
    className: "D22KDQT02",
    initials: "MA",
    color: "#7C3AED",
    online: true,
  },
  {
    id: 3,
    name: "Lê Quốc Bảo",
    major: "Công nghệ thông tin",
    className: "D22CNTT02",
    initials: "LB",
    color: "#059669",
    online: false,
  },
  {
    id: 4,
    name: "Phạm Thùy Linh",
    major: "Thiết kế đồ họa",
    className: "D22TKDH01",
    initials: "TL",
    color: "#DB2777",
    online: true,
  },
  {
    id: 5,
    name: "Đặng Minh Khang",
    major: "Kỹ thuật phần mềm",
    className: "D22PM01",
    initials: "MK",
    color: "#EA580C",
    online: false,
  },
  {
    id: 6,
    name: "Võ Ngọc Hân",
    major: "Ngôn ngữ Anh",
    className: "D22NNA02",
    initials: "NH",
    color: "#0891B2",
    online: true,
  },
];