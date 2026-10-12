# UPT Life

**UPT Life** là ứng dụng di động hỗ trợ kết nối và tương tác giữa sinh viên Trường Đại học Phan Thiết (UPT).

**Slogan:** *Kết nối – Chia sẻ – Trải nghiệm*

Ứng dụng được phát triển bằng React Native/Expo, sử dụng Web API Node.js/Express, Prisma ORM, MySQL/MariaDB và Socket.IO cho chức năng nhắn tin thời gian thực.

---

## 1. Kiến trúc hệ thống

```text
Mobile App (React Native / Expo)
            |
            | HTTP API + JWT
            v
Node.js / Express Web Server
            |
            +------ Prisma ORM ------> MySQL / MariaDB
            |
            +------ Socket.IO -------> Realtime Chat
            |
            +------ SMTP ------------> OTP Email

Admin Web (React / Vite)
            |
            +------ HTTP API + JWT --> Web Server
```

Trong buổi demo sản phẩm, phần trình bày chính là **Mobile App**. Backend và Database chạy local để cung cấp API và dữ liệu thật cho ứng dụng.

---

## 2. Cấu trúc project

```text
D:\StudentConnect
│
├── mobile
│   └── React Native + Expo Router
│
├── server
│   ├── prisma
│   │   ├── schema.prisma
│   │   ├── demo-seed.ts
│   │   └── demo-cleanup.ts
│   └── src
│       ├── routes
│       ├── middleware
│       ├── lib
│       └── server.ts
│
└── admin-web
    └── React + Vite
```

---

## 3. Công nghệ sử dụng

### Mobile

- React Native
- Expo
- Expo Router
- TypeScript
- Socket.IO Client
- AsyncStorage/Secure session storage theo cấu hình của project
- React Native Safe Area Context

### Backend

- Node.js
- Express 5
- TypeScript
- Prisma ORM 7.10
- MySQL / MariaDB
- JWT Authentication
- bcryptjs
- Socket.IO
- Multer
- Nodemailer
- Validation + Rate Limit

### Admin Web

- React
- TypeScript
- Vite
- React Router

---

## 4. Yêu cầu môi trường

Máy chạy project cần có:

- Windows 10/11
- Node.js 24.x hoặc phiên bản tương thích với project
- npm
- MySQL hoặc MariaDB
- Android Studio/Android Emulator hoặc điện thoại Android có Expo Go
- Git nếu quản lý source bằng Git

Kiểm tra Node.js và npm:

```powershell
node -v
npm -v
```

Project đã được phát triển và kiểm thử với Node.js 24.x.

---

# 5. Cài đặt lần đầu

## 5.1 Backend

Mở PowerShell:

```powershell
cd D:\StudentConnect\server
npm install
```

Kiểm tra TypeScript:

```powershell
npm run typecheck
```

Kết quả đạt yêu cầu khi lệnh kết thúc mà không xuất hiện lỗi TypeScript.

---

## 5.2 Mobile

```powershell
cd D:\StudentConnect\mobile
npm install
```

Kiểm tra TypeScript:

```powershell
npx tsc --noEmit
```

---

## 5.3 Admin Web

Admin Web không bắt buộc phải mở trong phần demo Mobile.

Nếu cần sử dụng:

```powershell
cd D:\StudentConnect\admin-web
npm install
```

Kiểm tra build:

```powershell
npm run build
```

---

# 6. Cấu hình Database và biến môi trường

Backend sử dụng MySQL/MariaDB thông qua Prisma.

File cấu hình môi trường:

```text
D:\StudentConnect\server\.env
```

**Không đưa file `.env` thật lên Git hoặc gửi kèm source công khai**, vì file này có thể chứa mật khẩu Database, JWT secret và thông tin SMTP.

Các nhóm biến môi trường của hệ thống gồm:

```env
# Database
# Giữ đúng các biến kết nối hiện được src/lib/prisma.ts
# và prisma.config.ts sử dụng.

# JWT
JWT_SECRET=your_jwt_secret

# SMTP / OTP
SMTP_HOST=your_smtp_host
SMTP_PORT=587
SMTP_USER=your_email
SMTP_PASS=your_email_password_or_app_password
SMTP_FROM=your_from_address

# Demo data
DEMO_STUDENT_PASSWORD=UPTLife@123
```

Khi bàn giao project, nên tạo `.env.example` chỉ chứa **tên biến**, không chứa secret thật.

---

# 7. Prisma

Schema database:

```text
D:\StudentConnect\server\prisma\schema.prisma
```

Generate Prisma Client:

```powershell
cd D:\StudentConnect\server
npx prisma generate
```

Nếu project có sẵn thư mục migration và cần dựng một database mới:

```powershell
npx prisma migrate deploy
```

Trong môi trường development, chỉ tạo migration mới khi thực sự thay đổi schema.

**Không chạy lệnh sau trên database demo hiện tại nếu không muốn mất dữ liệu:**

```powershell
npx prisma migrate reset
```

Lệnh `migrate reset` có thể xóa toàn bộ dữ liệu trong database.

---

# 8. Demo Data & Seed

Project có bộ dữ liệu demo phục vụ trình bày sản phẩm.

Các script trong `server/package.json`:

```json
"demo:seed": "tsx prisma/demo-seed.ts",
"demo:cleanup": "tsx prisma/demo-cleanup.ts"
```

## Tạo hoặc khôi phục dữ liệu demo

```powershell
cd D:\StudentConnect\server
npm run demo:seed
```

Seed hiện chuẩn bị dữ liệu như:

- Sinh viên
- Bài viết
- Confession
- Bình luận
- Like
- Kết nối
- Cuộc trò chuyện
- Tin nhắn
- Notification
- Thành viên CLB
- Report

Script được thiết kế để có thể chạy lại mà không nhân đôi bộ dữ liệu demo.

## Xóa dữ liệu demo

Chỉ sử dụng khi thực sự muốn dọn dữ liệu mẫu:

```powershell
cd D:\StudentConnect\server
npm run demo:cleanup
```

Cleanup không reset toàn bộ database và không xóa tài khoản chính Nguyễn Hoàng Phúc.

---

# 9. Tài khoản demo

## Tài khoản Mobile chính

```text
Họ tên: Nguyễn Hoàng Phúc
MSSV: K14THO0023
Email: nguyenhoangphuc.23.k14@stu.upt.edu.vn
Ngành: Công nghệ thông tin
Lớp hiện tại: K15THO2
Khóa: K14
```

MSSV thuộc khóa K14 nhưng lớp hiện tại là K15THO2 do sinh viên bảo lưu một năm. Vì vậy `studentId`, `cohort` và `className` là các thông tin độc lập.

Mật khẩu tài khoản chính sử dụng mật khẩu đã đăng ký trong database hiện tại.

## Tài khoản demo phụ

```text
K15THO9001
tranminhanh.9001.k15@stu.upt.edu.vn

K15THO9002
phamthuylinh.9002.k15@stu.upt.edu.vn

K15THO9003
lequocbao.9003.k15@stu.upt.edu.vn

K15THO9004
dangminhkhang.9004.k15@stu.upt.edu.vn

K15THO9005
nguyengiahan.9005.k15@stu.upt.edu.vn
```

Mật khẩu mặc định nếu `.env` không ghi đè:

```text
UPTLife@123
```

Có thể thay đổi bằng:

```env
DEMO_STUDENT_PASSWORD=mat_khau_demo_moi
```

sau đó chạy lại:

```powershell
npm run demo:seed
```

---

# 10. Cấu hình địa chỉ API cho Mobile

File:

```text
D:\StudentConnect\mobile\src\services\api.ts
```

Mobile phải gọi tới IP LAN của máy tính đang chạy Backend.

Ví dụ:

```ts
export const API_URL = "http://192.168.1.16:3000";
```

IP này chỉ là ví dụ và có thể thay đổi khi đổi Wi-Fi.

Kiểm tra IPv4 của máy:

```powershell
ipconfig
```

Tìm dòng:

```text
IPv4 Address
```

Sau đó cập nhật `API_URL` bằng IP hiện tại.

Ví dụ nếu IPv4 là:

```text
192.168.1.20
```

thì:

```ts
export const API_URL = "http://192.168.1.20:3000";
```

### Khi dùng điện thoại thật

Điện thoại và laptop phải:

- kết nối cùng Wi-Fi;
- truy cập được cùng mạng LAN;
- Windows Firewall không chặn Node.js/port của server.

Không dùng `localhost` trên điện thoại thật vì `localhost` khi đó chính là điện thoại, không phải laptop.

---

# 11. Chạy Backend

Mở Terminal 1:

```powershell
cd D:\StudentConnect\server
npm run dev
```

Backend chạy bằng:

```text
tsx watch src/server.ts
```

Server phải được bật trước Mobile.

Nếu chỉnh sửa source Backend, `tsx watch` sẽ tự khởi động lại server.

---

# 12. Chạy Mobile

Mở Terminal 2:

```powershell
cd D:\StudentConnect\mobile
npx expo start
```

Sau đó có thể:

- quét QR bằng Expo Go trên điện thoại;
- dùng Android Emulator;
- dùng thiết bị phù hợp với Expo.

Nếu Metro cache gây lỗi:

```powershell
npx expo start -c
```

---

# 13. Chạy Admin Web (tùy chọn)

Admin Web không cần mở trong phần trình bày Mobile.

Nếu cần kiểm tra Dashboard/Moderation:

```powershell
cd D:\StudentConnect\admin-web
npm run dev
```

Sau đó mở địa chỉ Vite hiển thị trong Terminal.

---

# 14. Trình tự khởi động nhanh trước buổi demo

## Terminal 1 – Backend

```powershell
cd D:\StudentConnect\server

npm run typecheck
npm run demo:seed
npm run dev
```

## Terminal 2 – Mobile

```powershell
cd D:\StudentConnect\mobile

npx tsc --noEmit
npx expo start
```

## Terminal 3 – Admin Web

Chỉ mở nếu cần:

```powershell
cd D:\StudentConnect\admin-web
npm run dev
```

Sau khi Mobile kết nối thành công:

```text
Login
→ Trang chủ
→ Bài viết
→ Like / Comment
→ Sinh viên
→ Kết nối
→ Tin nhắn realtime
→ Notification
→ Confession
→ CLB
→ Report
→ Profile
→ Logout
```

---

# 15. Checklist trước buổi demo

Kiểm tra theo thứ tự:

```text
[ ] MySQL/MariaDB đang chạy
[ ] Backend typecheck PASS
[ ] Demo seed PASS
[ ] Backend chạy trên port cấu hình
[ ] Laptop và điện thoại cùng Wi-Fi
[ ] API_URL dùng đúng IPv4 của laptop
[ ] Mobile TypeScript PASS
[ ] Expo/Metro chạy
[ ] Login thành công
[ ] Trang chủ tải dữ liệu từ API
[ ] Có bài viết, comment và like
[ ] Danh sách sinh viên có dữ liệu
[ ] Kết nối sinh viên hoạt động
[ ] Chat có lịch sử tin nhắn
[ ] Chat realtime hoạt động
[ ] Notification hiển thị
[ ] Confession hiển thị ẩn danh
[ ] CLB có dữ liệu
[ ] Report hoạt động
[ ] Profile đúng thông tin
[ ] Logout hoạt động
[ ] Ứng dụng không crash trong core flow
```

---

# 16. Kiểm tra kỹ thuật

## Backend

```powershell
cd D:\StudentConnect\server
npm run typecheck
```

Mong đợi:

```text
Không có TypeScript error
```

## Mobile

```powershell
cd D:\StudentConnect\mobile
npx tsc --noEmit
```

Mong đợi:

```text
Không có TypeScript error
```

## Admin Web

```powershell
cd D:\StudentConnect\admin-web
npm run build
```

Mong đợi:

```text
Build thành công
```

---

# 17. Lỗi thường gặp

## `java.net.NoRouteToHostException` / `Host unreachable`

Nguyên nhân phổ biến:

- điện thoại và laptop không cùng mạng;
- `API_URL` đang dùng IP cũ;
- server chưa chạy;
- Windows Firewall chặn kết nối.

Kiểm tra:

```powershell
ipconfig
```

Sau đó sửa IP trong:

```text
mobile\src\services\api.ts
```

và khởi động lại Expo:

```powershell
npx expo start -c
```

---

## Port 8081 đang được sử dụng

Expo có thể báo:

```text
Port 8081 is being used by another process
```

Có thể đóng tiến trình Metro cũ hoặc cho Expo chạy port khác.

Kiểm tra tiến trình:

```powershell
netstat -ano | findstr :8081
```

Sau đó xác định PID nếu cần.

---

## PowerShell chặn npm script

Nếu Windows báo execution policy:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

Đóng và mở lại PowerShell sau khi cấu hình nếu cần.

---

## Prisma Client chưa được generate

Chạy:

```powershell
cd D:\StudentConnect\server
npx prisma generate
```

sau đó:

```powershell
npm run typecheck
```

---

## Database không kết nối được

Kiểm tra:

- MySQL/MariaDB có đang chạy;
- database có tồn tại;
- thông tin kết nối trong `.env`;
- port database;
- `prisma.config.ts`;
- `src/lib/prisma.ts`.

Không đưa password database lên ảnh chụp báo cáo hoặc Git.

---

## Mobile mở được nhưng API không tải

Kiểm tra lần lượt:

```text
1. Backend có đang chạy?
2. Mobile và laptop cùng Wi-Fi?
3. API_URL có đúng IP?
4. Port server có bị Firewall chặn?
5. Token/session có còn hợp lệ?
```

---

# 18. Database Demo hiện tại

Sau khi chạy `npm run demo:seed`, database đã được chuẩn bị đủ dữ liệu để trình bày các chức năng chính.

Không cần chạy cleanup trước buổi demo.

Chỉ chạy:

```powershell
npm run demo:cleanup
```

khi muốn xóa riêng bộ dữ liệu mẫu.

---

# 19. Bảo mật khi bàn giao source

Không gửi hoặc commit các file chứa secret:

```text
.env
database password
JWT secret
SMTP password
token đăng nhập
```

Nên có trong `.gitignore`:

```gitignore
node_modules/
.env
.env.*
!.env.example
dist/
.expo/
```

Khi nộp source, không cần gửi `node_modules`. Người nhận chỉ cần chạy:

```powershell
npm install
```

ở từng project.

---

# 20. Core Flow của UPT Life

Core flow được sử dụng khi nghiệm thu:

```text
Mobile App
    ↓
Đăng nhập
    ↓
JWT Authentication
    ↓
Trang chủ / Bài viết
    ↓
Like / Comment
    ↓
Tìm kiếm & Kết nối sinh viên
    ↓
Nhắn tin realtime
    ↓
Notification
    ↓
Confession / CLB / Report
    ↓
Database MySQL
```

Mục tiêu của buổi demo là chứng minh luồng:

```text
Frontend Mobile
→ Web API
→ Business Logic
→ Database
→ API Response
→ Mobile UI
```

hoạt động thông suốt và ứng dụng không crash trong quá trình thao tác.

---

## Project

**Tên:** UPT Life  
**Trường:** Đại học Phan Thiết (UPT)  
**Nền tảng:** React Native / Expo  
**Backend:** Node.js / Express  
**Database:** MySQL / MariaDB + Prisma ORM  
**Realtime:** Socket.IO  

**UPT Life – Kết nối – Chia sẻ – Trải nghiệm**
