# UPT Life – Part 9C End-to-End System Test Checklist

Mục tiêu: xác minh toàn bộ luồng Mobile ↔ Express API ↔ MySQL/Prisma ↔ Socket.IO ↔ Admin Web.

Không cần tạo dữ liệu giả nếu database hiện có đủ tài khoản test.

---

## 1. Chuẩn bị

Backend:

```powershell
cd D:\StudentConnect\server
npx tsc --noEmit
npm run dev
```

Admin:

```powershell
cd D:\StudentConnect\admin-web
npm run dev
```

Mobile:

```powershell
cd D:\StudentConnect\mobile
npx expo start
```

Kết quả yêu cầu:

- server khởi động không lỗi;
- Admin Web mở được;
- mobile kết nối được API server;
- Socket.IO log `socket:ready`.

---

## 2. Authentication

### TC-AUTH-01 Login đúng

1. Mở mobile.
2. Đăng nhập bằng tài khoản STUDENT hợp lệ.
3. Kiểm tra chuyển tới Home.

PASS khi:

- HTTP login thành công;
- JWT được lưu;
- Home hiển thị;
- Socket kết nối.

### TC-AUTH-02 Login sai mật khẩu

PASS khi:

- trả 401;
- không vào Home;
- UI hiển thị lỗi phù hợp.

### TC-AUTH-03 Token cũ

1. Login lấy token A.
2. Login lại cùng tài khoản để nhận token B.
3. Dùng token A gọi API cần auth.

PASS khi token A bị từ chối vì `sessionVersion` không còn hợp lệ.

---

## 3. Student / Profile

### TC-STUDENT-01 Xem hồ sơ

PASS khi dữ liệu họ tên, MSSV, khoa/lớp và avatar lấy từ API.

### TC-STUDENT-02 Cập nhật hồ sơ

1. Thay đổi một trường không quan trọng, ví dụ bio.
2. Lưu.
3. Reload profile.

PASS khi giá trị vẫn còn sau reload.

---

## 4. Connection

### TC-CONN-01 Gửi lời mời

Student A gửi lời mời cho Student B.

PASS khi:

- connection được tạo PENDING;
- B nhận notification;
- không tạo duplicate khi bấm lại.

### TC-CONN-02 Chấp nhận

Student B chấp nhận.

PASS khi:

- status thành ACCEPTED;
- A nhận notification;
- hai bên hiển thị đã kết nối.

### TC-CONN-03 Hủy kết bạn

PASS khi connection bị xóa nhưng conversation/message cũ không bị xóa ngoài ý muốn.

---

## 5. Realtime Chat

### TC-CHAT-01 Gửi tin realtime

1. A mở chat với B.
2. B cũng mở ứng dụng.
3. A gửi tin.

PASS khi:

- message lưu database;
- B nhận `message:new` không cần reload;
- UI A không duplicate message.

### TC-CHAT-02 Typing

PASS khi B thấy trạng thái đang nhập khi A gõ.

### TC-CHAT-03 Read receipt

PASS khi phía A nhận trạng thái đã đọc sau khi B xem tin.

### TC-CHAT-04 Presence

PASS khi online/offline cập nhật qua `presence:update`.

### TC-CHAT-05 Rate limit

Không cần spam thật bằng tay.

PASS nếu Part 8D đã xác nhận:

```text
Socket message rate guard is wired
```

và source dùng:

```text
socketMessageRateGuard.consume(userId)
```

---

## 6. Club

### TC-CLUB-01 Danh sách CLB

PASS khi CLB lấy từ database, không phải mock.

### TC-CLUB-02 Tham gia

PASS khi:

- member count tăng;
- user được thêm vào member list;
- group conversation của CLB truy cập được.

### TC-CLUB-03 Rời CLB

PASS khi membership bị xóa đúng.

### TC-CLUB-04 Đăng bài CLB

PASS khi chỉ OWNER/ADMIN được đăng bài.

---

## 7. Report + Moderation

### TC-REPORT-01 Student report

Tạo report cho một POST/COMMENT/USER hợp lệ.

PASS khi report xuất hiện trong Admin moderation queue.

### TC-REPORT-02 Admin claim

Admin chuyển:

```text
PENDING → REVIEWING
```

PASS khi `reviewedBy` là Admin đang xử lý.

### TC-REPORT-03 Resolve

Admin nhập ghi chú rồi chuyển:

```text
REVIEWING → RESOLVED
```

PASS khi status và `reviewedAt` được lưu.

### TC-REPORT-04 Dismiss

PASS khi có ghi chú và status `DISMISSED`.

---

## 8. Lock / Unlock

### TC-LOCK-01 Lock student

Admin khóa Student A.

PASS khi:

- user bị khóa;
- request/auth tiếp theo bị từ chối;
- Socket của user không tiếp tục gửi message hợp lệ.

### TC-LOCK-02 Unlock student

PASS khi Student có thể login lại bình thường.

---

## 9. Admin Dashboard

### TC-DASH-01 Overview

Kiểm tra KPI:

- students;
- onlineStudents;
- lockedStudents;
- posts;
- comments;
- messages;
- conversations;
- clubs;
- acceptedConnections;
- open reports.

PASS khi UI khớp response `/api/admin/dashboard`.

### TC-DASH-02 Trend

PASS khi chart có đúng 7 ngày.

### TC-DASH-03 Auto refresh

Giữ Dashboard mở ít nhất 30 giây.

PASS khi timestamp/data refresh tự động.

### TC-DASH-04 Backend down

1. Dashboard đang có dữ liệu.
2. Stop backend.
3. Refresh Dashboard.

PASS khi:

- dữ liệu cũ vẫn giữ;
- UI báo lỗi;
- không crash.

---

## 10. Validation + Rate Limit

Part 8 đã PASS nếu có:

```text
PART 8D RESULT: PASS
PART 8 - VALIDATION + RATE LIMIT: COMPLETE
```

Kiểm tra thêm:

- malformed payload → 400;
- anonymous Admin API → 401;
- unauthorized action → 403;
- missing resource → 404;
- duplicate/conflict → 409;
- rate limit → 429.

---

## 11. Responsive

### Mobile Android

PASS khi không tràn ngang và SafeArea đúng.

### Mobile iOS

PASS khi layout không bị che bởi notch/home indicator.

### Admin 375px

PASS khi Dashboard không overflow.

### Admin 768px

PASS khi cards/table thích ứng.

### Admin Desktop

PASS khi bố cục đầy đủ.

---

# Final Result

Chỉ đánh dấu hoàn tất khi:

```text
[ ] Backend npx tsc --noEmit
[ ] Admin npm run build
[ ] Mobile npx tsc --noEmit
[ ] Part 9B automated test PASS
[ ] Authentication PASS
[ ] Connection PASS
[ ] Realtime Chat PASS
[ ] Club PASS
[ ] Report/Moderation PASS
[ ] Lock/Unlock PASS
[ ] Dashboard PASS
[ ] Responsive PASS
```

Khi tất cả đã đạt:

```text
✅ 9A API Documentation
✅ 9B Automated System Test
✅ 9C End-to-End System Test

✅ PART 9 – API DOCUMENTATION + SYSTEM TESTING HOÀN THÀNH
```
