# UPT Life API Documentation

Phiên bản tài liệu: Part 9A  
Backend: Node.js + Express + Prisma + MySQL  
Base URL local mặc định: `http://localhost:3000/api`

---

## 1. Quy ước chung

### Authentication

Các API cần đăng nhập sử dụng JWT:

```http
Authorization: Bearer <JWT_TOKEN>
```

JWT của UPT Life có các thông tin quan trọng:

- `userId`
- `role`
- `sessionVersion`

Backend kiểm tra `sessionVersion` để vô hiệu hóa token cũ khi người dùng đăng nhập lại hoặc khi phiên bị thu hồi.

### Response thành công

Mẫu phổ biến:

```json
{
  "success": true,
  "data": {}
}
```

### Response lỗi

Mẫu phổ biến:

```json
{
  "success": false,
  "message": "Mô tả lỗi."
}
```

Validation Part 8:

```json
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "message": "Địa chỉ email không hợp lệ.",
  "errors": [
    {
      "field": "email",
      "message": "Địa chỉ email không hợp lệ."
    }
  ]
}
```

Rate limit Part 8:

```json
{
  "success": false,
  "code": "RATE_LIMITED",
  "message": "Bạn thao tác quá nhanh. Vui lòng thử lại sau.",
  "retryAfter": 900
}
```

### HTTP status quan trọng

| Status | Ý nghĩa |
|---|---|
| 200 | Thành công |
| 201 | Tạo dữ liệu thành công |
| 400 | Dữ liệu request không hợp lệ |
| 401 | Chưa đăng nhập / token không hợp lệ |
| 403 | Không có quyền |
| 404 | Không tìm thấy dữ liệu |
| 409 | Xung đột trạng thái / dữ liệu đã tồn tại |
| 429 | Vượt giới hạn request |
| 500 | Lỗi server |

---

# 2. Authentication API

Prefix:

```text
/api/auth
```

## POST /api/auth/send-otp

Gửi OTP đăng ký bằng email trường.

Body:

```json
{
  "studentId": "K14THO0023",
  "email": "example@stu.upt.edu.vn"
}
```

Validation:

- `studentId` bắt buộc.
- Email phải hợp lệ.
- Email sinh viên phải dùng `@stu.upt.edu.vn` hoặc `@upt.edu.vn`.
- Rate limit: 3 lần / 10 phút / IP + email.

---

## POST /api/auth/verify-otp

Xác minh OTP đăng ký.

Body:

```json
{
  "email": "example@stu.upt.edu.vn",
  "code": "123456"
}
```

Validation:

- OTP đúng 6 chữ số.
- Rate limit: 5 lần / 10 phút / IP + email.

---

## POST /api/auth/register

Tạo tài khoản sau khi email đã xác minh OTP.

Body:

```json
{
  "fullName": "Nguyễn Văn A",
  "studentId": "K14THO0023",
  "email": "example@stu.upt.edu.vn",
  "password": "123456"
}
```

Success:

```http
201 Created
```

Rate limit:

```text
5 lần / 30 phút / IP
```

---

## POST /api/auth/login

Đăng nhập.

Body:

```json
{
  "email": "example@stu.upt.edu.vn",
  "password": "123456"
}
```

Response thành công chứa:

```json
{
  "success": true,
  "data": {
    "token": "<JWT>",
    "user": {
      "id": 1,
      "fullName": "Nguyễn Văn A",
      "studentId": "K14THO0023",
      "email": "example@stu.upt.edu.vn",
      "role": "STUDENT"
    }
  }
}
```

Rate limit:

```text
10 lần / 15 phút / IP + email
```

---

## POST /api/auth/forgot-password

Gửi OTP đặt lại mật khẩu.

Body:

```json
{
  "email": "example@stu.upt.edu.vn"
}
```

Rate limit:

```text
3 lần / 10 phút / IP + email
```

---

## POST /api/auth/verify-reset-otp

Xác minh OTP đặt lại mật khẩu.

Body:

```json
{
  "email": "example@stu.upt.edu.vn",
  "code": "123456"
}
```

---

## POST /api/auth/reset-password

Đặt lại mật khẩu sau khi OTP reset đã được xác minh.

Body:

```json
{
  "email": "example@stu.upt.edu.vn",
  "newPassword": "new-password"
}
```

---

## GET /api/auth/me

Lấy thông tin người dùng đang đăng nhập.

Header:

```http
Authorization: Bearer <TOKEN>
```

---

## PUT /api/auth/me

Cập nhật hồ sơ.

Header:

```http
Authorization: Bearer <TOKEN>
```

Body có thể gồm:

```json
{
  "fullName": "Nguyễn Văn A",
  "major": "Công nghệ thông tin",
  "className": "K14THO",
  "phone": "0900000000",
  "bio": "Sinh viên UPT",
  "address": "Bình Thuận",
  "placeOfBirth": "Bình Thuận",
  "educationType": "Chính quy",
  "cohort": "K14"
}
```

---

# 3. Connection API

Prefix:

```text
/api/connections
```

## GET /api/connections?userId={id}

Lấy danh sách kết nối của sinh viên.

Ví dụ:

```http
GET /api/connections?userId=7
```

---

## POST /api/connections

Gửi lời mời kết nối.

Body:

```json
{
  "senderId": 7,
  "receiverId": 15
}
```

Business rules:

- Không thể kết nối chính mình.
- Hai user phải tồn tại.
- Không tạo duplicate connection.
- Tôn trọng `allowConnectionRequests`.
- Rate limit: 20 lần / 10 phút / IP + senderId.

---

## PUT /api/connections/:id

Chấp nhận hoặc từ chối lời mời.

Body:

```json
{
  "userId": 15,
  "status": "ACCEPTED"
}
```

Status hợp lệ:

```text
ACCEPTED
REJECTED
```

Chỉ receiver của lời mời mới được xử lý.

---

## DELETE /api/connections/:id

Gỡ lời mời hoặc hủy kết bạn.

Body:

```json
{
  "userId": 7
}
```

---

# 4. Club API

Prefix:

```text
/api/clubs
```

Backend UPT Life hiện dùng dữ liệu CLB thật từ Prisma/MySQL.

Các luồng đã tích hợp:

- lấy danh sách CLB;
- xem chi tiết CLB;
- tham gia CLB;
- rời CLB;
- danh sách thành viên;
- bài viết CLB;
- OWNER/ADMIN đăng bài;
- tham gia CLB đồng thời tham gia group chat của CLB.

Danh sách route chính xác nên được sinh tự động bằng:

```powershell
node .\scripts\generate-api-inventory.mjs
```

để tránh tài liệu bị lệch khi route CLB thay đổi.

---

# 5. Admin Analytics API

## GET /api/admin/dashboard

Chỉ ADMIN.

Header:

```http
Authorization: Bearer <ADMIN_TOKEN>
```

Response chính:

```json
{
  "success": true,
  "generatedAt": "2026-10-09T16:10:37.858Z",
  "data": {
    "overview": {
      "students": 7,
      "onlineStudents": 5,
      "lockedStudents": 0,
      "posts": 7,
      "comments": 8,
      "messages": 20,
      "conversations": 14,
      "clubs": 8,
      "acceptedConnections": 4,
      "reports": {
        "pending": 1,
        "reviewing": 0,
        "open": 1
      }
    },
    "today": {
      "newStudents": 0,
      "posts": 0,
      "messages": 2,
      "reports": 0
    },
    "trend": []
  }
}
```

---

# 6. Admin Moderation API

Prefix:

```text
/api/admin/reports
```

Tất cả endpoint yêu cầu:

```http
Authorization: Bearer <ADMIN_TOKEN>
```

## GET /api/admin/reports

Query hỗ trợ:

```text
status
targetType
page
limit
```

`limit` tối đa 100.

---

## GET /api/admin/reports/:id

Xem chi tiết report.

---

## PATCH /api/admin/reports/:id/review

Nhận xử lý:

```json
{
  "status": "REVIEWING"
}
```

Hoàn tất:

```json
{
  "status": "RESOLVED",
  "adminNote": "Đã xác nhận nội dung vi phạm."
}
```

Bỏ qua:

```json
{
  "status": "DISMISSED",
  "adminNote": "Không phát hiện vi phạm."
}
```

Status hợp lệ:

```text
REVIEWING
RESOLVED
DISMISSED
```

Admin moderation có rate limit riêng.

---

# 7. Socket.IO Realtime Chat

Socket URL là host server không có `/api`.

Authentication khi handshake:

```js
{
  auth: {
    token: "<JWT>"
  }
}
```

Backend kiểm tra:

- JWT hợp lệ;
- user tồn tại;
- tài khoản chưa bị khóa;
- `sessionVersion` còn hiệu lực.

## Client → Server

### conversation:join

```json
{
  "conversationId": 21
}
```

### message:send

```json
{
  "conversationId": 21,
  "content": "Xin chào",
  "clientMessageId": "mobile-123"
}
```

Có thể kèm:

```json
{
  "imageUrls": [
    "/uploads/messages/example.jpg"
  ]
}
```

Validation:

- conversationId là số nguyên dương;
- phải là thành viên conversation;
- content tối đa 2000 ký tự;
- tối đa 10 ảnh;
- 60 tin nhắn / phút / user.

Khi vượt limit:

```json
{
  "success": false,
  "code": "RATE_LIMITED",
  "message": "Bạn đang gửi tin nhắn quá nhanh..."
}
```

### typing:start

```json
{
  "conversationId": 21
}
```

### typing:stop

```json
{
  "conversationId": 21
}
```

### message:read

```json
{
  "conversationId": 21,
  "upToMessageId": 38
}
```

## Server → Client

```text
socket:ready
message:new
typing:update
message:read
presence:update
```

Rooms:

```text
conversation:<conversationId>
user:<userId>
```

---

# 8. Part 8 Security Rules

## Login

```text
10 requests / 15 phút / IP + email
```

## Send OTP

```text
3 requests / 10 phút / IP + email
```

## Verify OTP

```text
5 requests / 10 phút / IP + email
```

## Register

```text
5 requests / 30 phút / IP
```

## Reset password

```text
5 requests / 30 phút / IP + email
```

## Connection create

```text
20 requests / 10 phút / IP + senderId
```

## REST message

```text
60 requests / phút / IP + senderId
```

## Socket.IO message:send

```text
60 messages / phút / user
```

---

# 9. Cách tạo inventory endpoint từ source

Đặt file:

```text
scripts/generate-api-inventory.mjs
```

và chạy:

```powershell
cd D:\StudentConnect\server
node .\scripts\generate-api-inventory.mjs
```

Output:

```text
docs/API-INVENTORY.md
```

Inventory này lấy trực tiếp từ:

```text
src/server.ts
src/routes/**/*.ts
```

nên dùng để đối chiếu trước khi nộp đồ án.

---

# 10. System Test

Chạy:

```powershell
cd D:\StudentConnect\server

npx tsc --noEmit
.\scripts\test-system-9b.ps1
```

Sau đó thực hiện checklist:

```text
docs/SYSTEM-TEST-CHECKLIST.md
```

Chỉ chốt Part 9 khi:

```text
9A API Documentation        PASS
9B Automated System Test    PASS
9C End-to-End Checklist     PASS
```
