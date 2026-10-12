# UPT Life API Inventory

Generated: 2026-10-10T04:21:27.944Z

> File này được sinh tự động từ source backend.

> Mounted = YES nghĩa là script tìm được prefix route trong src/server.ts.

| # | Method | Endpoint | Source | Mounted |
|---:|---|---|---|---|
| 1 | GET | `/api/admin/audit-logs` | `src/routes/admin/audit-logs.ts` | YES |
| 2 | GET | `/api/admin/audit-logs/:id` | `src/routes/admin/audit-logs.ts` | YES |
| 3 | GET | `/api/admin/comments` | `src/routes/admin/comments.ts` | YES |
| 4 | DELETE | `/api/admin/comments/:id` | `src/routes/admin/comments.ts` | YES |
| 5 | GET | `/api/admin/connections` | `src/routes/admin/connections.ts` | YES |
| 6 | DELETE | `/api/admin/connections/:id` | `src/routes/admin/connections.ts` | YES |
| 7 | GET | `/api/admin/dashboard` | `src/routes/admin/dashboard.ts` | YES |
| 8 | GET | `/api/admin/notifications` | `src/routes/admin/notifications.ts` | YES |
| 9 | DELETE | `/api/admin/notifications/:id` | `src/routes/admin/notifications.ts` | YES |
| 10 | GET | `/api/admin/posts` | `src/routes/admin/posts.ts` | YES |
| 11 | DELETE | `/api/admin/posts/:id` | `src/routes/admin/posts.ts` | YES |
| 12 | GET | `/api/admin/reports` | `src/routes/admin/reports.ts` | YES |
| 13 | GET | `/api/admin/reports/:id` | `src/routes/admin/reports.ts` | YES |
| 14 | PATCH | `/api/admin/reports/:id/review` | `src/routes/admin/reports.ts` | YES |
| 15 | GET | `/api/admin/students` | `src/routes/admin/students.ts` | YES |
| 16 | PATCH | `/api/admin/users/:id/lock` | `src/routes/admin/users.ts` | YES |
| 17 | GET | `/api/admin/users/:id/lock-status` | `src/routes/admin/users.ts` | YES |
| 18 | PATCH | `/api/admin/users/:id/unlock` | `src/routes/admin/users.ts` | YES |
| 19 | PATCH | `/api/auth/activity` | `src/routes/auth.ts` | YES |
| 20 | POST | `/api/auth/forgot-password` | `src/routes/auth.ts` | YES |
| 21 | POST | `/api/auth/login` | `src/routes/auth.ts` | YES |
| 22 | GET | `/api/auth/me` | `src/routes/auth.ts` | YES |
| 23 | PUT | `/api/auth/me` | `src/routes/auth.ts` | YES |
| 24 | PATCH | `/api/auth/password` | `src/routes/auth.ts` | YES |
| 25 | GET | `/api/auth/privacy` | `src/routes/auth.ts` | YES |
| 26 | PATCH | `/api/auth/privacy` | `src/routes/auth.ts` | YES |
| 27 | POST | `/api/auth/register` | `src/routes/auth.ts` | YES |
| 28 | POST | `/api/auth/reset-password` | `src/routes/auth.ts` | YES |
| 29 | POST | `/api/auth/send-otp` | `src/routes/auth.ts` | YES |
| 30 | POST | `/api/auth/verify-otp` | `src/routes/auth.ts` | YES |
| 31 | POST | `/api/auth/verify-reset-otp` | `src/routes/auth.ts` | YES |
| 32 | POST | `/api/avatar` | `src/routes/avatar.ts` | YES |
| 33 | GET | `/api/clubs` | `src/routes/clubs.ts` | YES |
| 34 | POST | `/api/clubs` | `src/routes/clubs.ts` | YES |
| 35 | DELETE | `/api/clubs/:id` | `src/routes/clubs.ts` | YES |
| 36 | GET | `/api/clubs/:id` | `src/routes/clubs.ts` | YES |
| 37 | PATCH | `/api/clubs/:id` | `src/routes/clubs.ts` | YES |
| 38 | GET | `/api/clubs/:id/chat` | `src/routes/clubs.ts` | YES |
| 39 | POST | `/api/clubs/:id/join` | `src/routes/clubs.ts` | YES |
| 40 | DELETE | `/api/clubs/:id/leave` | `src/routes/clubs.ts` | YES |
| 41 | GET | `/api/clubs/:id/members` | `src/routes/clubs.ts` | YES |
| 42 | DELETE | `/api/clubs/:id/members/:memberUserId` | `src/routes/clubs.ts` | YES |
| 43 | PATCH | `/api/clubs/:id/members/:memberUserId/role` | `src/routes/clubs.ts` | YES |
| 44 | GET | `/api/clubs/:id/posts` | `src/routes/clubs.ts` | YES |
| 45 | POST | `/api/clubs/:id/posts` | `src/routes/clubs.ts` | YES |
| 46 | PATCH | `/api/clubs/:id/transfer-owner` | `src/routes/clubs.ts` | YES |
| 47 | GET | `/api/connections` | `src/routes/connections.ts` | YES |
| 48 | POST | `/api/connections` | `src/routes/connections.ts` | YES |
| 49 | DELETE | `/api/connections/:id` | `src/routes/connections.ts` | YES |
| 50 | PUT | `/api/connections/:id` | `src/routes/connections.ts` | YES |
| 51 | GET | `/api/conversations` | `src/routes/conversations.ts` | YES |
| 52 | POST | `/api/conversations` | `src/routes/conversations.ts` | YES |
| 53 | GET | `/api/conversations/:conversationId/messages` | `src/routes/messages.ts` | YES |
| 54 | POST | `/api/conversations/:conversationId/messages` | `src/routes/messages.ts` | YES |
| 55 | POST | `/api/conversations/:conversationId/messages/images` | `src/routes/messages.ts` | YES |
| 56 | GET | `/api/conversations/:id` | `src/routes/conversations.ts` | YES |
| 57 | PATCH | `/api/conversations/:id/avatar` | `src/routes/conversations.ts` | YES |
| 58 | DELETE | `/api/conversations/:id/dissolve` | `src/routes/conversations.ts` | YES |
| 59 | DELETE | `/api/conversations/:id/leave` | `src/routes/conversations.ts` | YES |
| 60 | GET | `/api/conversations/:id/media` | `src/routes/conversations.ts` | YES |
| 61 | POST | `/api/conversations/:id/members` | `src/routes/conversations.ts` | YES |
| 62 | DELETE | `/api/conversations/:id/members/:memberId` | `src/routes/conversations.ts` | YES |
| 63 | PATCH | `/api/conversations/:id/members/:memberId/admin` | `src/routes/conversations.ts` | YES |
| 64 | PATCH | `/api/conversations/:id/mute` | `src/routes/conversations.ts` | YES |
| 65 | PATCH | `/api/conversations/:id/name` | `src/routes/conversations.ts` | YES |
| 66 | PUT | `/api/conversations/:id/read` | `src/routes/conversations.ts` | YES |
| 67 | POST | `/api/conversations/group` | `src/routes/conversations.ts` | YES |
| 68 | GET | `/api/health` | `src/routes/health.ts` | YES |
| 69 | GET | `/api/notifications` | `src/routes/notifications.ts` | YES |
| 70 | DELETE | `/api/notifications/:id` | `src/routes/notifications.ts` | YES |
| 71 | PUT | `/api/notifications/:id/read` | `src/routes/notifications.ts` | YES |
| 72 | PUT | `/api/notifications/read-all` | `src/routes/notifications.ts` | YES |
| 73 | GET | `/api/posts` | `src/routes/posts.ts` | YES |
| 74 | POST | `/api/posts` | `src/routes/posts.ts` | YES |
| 75 | DELETE | `/api/posts/:id` | `src/routes/posts.ts` | YES |
| 76 | GET | `/api/posts/:id` | `src/routes/posts.ts` | YES |
| 77 | POST | `/api/posts/:id/comments` | `src/routes/posts.ts` | YES |
| 78 | POST | `/api/posts/:id/images` | `src/routes/postImages.ts` | YES |
| 79 | POST | `/api/posts/:id/like` | `src/routes/posts.ts` | YES |
| 80 | POST | `/api/posts/:id/save` | `src/routes/posts.ts` | YES |
| 81 | DELETE | `/api/posts/:postId/comments/:commentId` | `src/routes/posts.ts` | YES |
| 82 | GET | `/api/posts/confessions` | `src/routes/posts.ts` | YES |
| 83 | POST | `/api/posts/confessions` | `src/routes/posts.ts` | YES |
| 84 | GET | `/api/posts/saved/:userId` | `src/routes/posts.ts` | YES |
| 85 | GET | `/api/posts/user/:studentId` | `src/routes/posts.ts` | YES |
| 86 | GET | `/api/privacy` | `src/routes/privacy.ts` | YES |
| 87 | PATCH | `/api/privacy` | `src/routes/privacy.ts` | YES |
| 88 | GET | `/api/recommendations/friends` | `src/routes/friend-recommendations.ts` | YES |
| 89 | POST | `/api/reports` | `src/routes/reports.ts` | YES |
| 90 | GET | `/api/reports/mine` | `src/routes/reports.ts` | YES |
| 91 | GET | `/api/students` | `src/routes/students.ts` | YES |
| 92 | GET | `/api/students/:id` | `src/routes/students.ts` | YES |
| 93 | GET | `/api/timetable` | `src/routes/timetable.ts` | YES |

Total endpoints detected: **93**

## Route mounts detected

| Prefix | Router variable | Import |
|---|---|---|
| `/uploads` | `express` | `UNKNOWN` |
| `/api/health` | `healthRouter` | `./routes/health.js` |
| `/api/auth` | `authRouter` | `./routes/auth.js` |
| `/api/admin/dashboard` | `adminDashboardRouter` | `./routes/admin/dashboard.js` |
| `/api/admin/students` | `adminStudentsRouter` | `./routes/admin/students.js` |
| `/api/admin/posts` | `adminPostsRouter` | `./routes/admin/posts.js` |
| `/api/admin/comments` | `adminCommentsRouter` | `./routes/admin/comments.js` |
| `/api/admin/connections` | `adminConnectionsRouter` | `./routes/admin/connections.js` |
| `/api/admin/notifications` | `adminNotificationsRouter` | `./routes/admin/notifications.js` |
| `/api/reports` | `reportsRouter` | `./routes/reports.js` |
| `/api/admin/reports` | `adminReportsRouter` | `./routes/admin/reports.js` |
| `/api/admin/audit-logs` | `adminAuditLogsRouter` | `./routes/admin/audit-logs.js` |
| `/api/admin/users` | `adminUsersRouter` | `./routes/admin/users.js` |
| `/api/recommendations` | `friendRecommendationsRouter` | `./routes/friend-recommendations.js` |
| `/api/avatar` | `avatarRouter` | `./routes/avatar.js` |
| `/api/students` | `studentsRouter` | `./routes/students.js` |
| `/api/posts` | `postsRouter` | `./routes/posts.js` |
| `/api/posts` | `postImagesRouter` | `./routes/postImages.js` |
| `/api/connections` | `connectionsRouter` | `./routes/connections.js` |
| `/api/conversations` | `conversationsRouter` | `./routes/conversations.js` |
| `/api/notifications` | `notificationsRouter` | `./routes/notifications.js` |
| `/api/timetable` | `timetableRoutes` | `./routes/timetable.js` |
| `/api/clubs` | `clubRoutes` | `./routes/clubs.js` |
| `/api/privacy` | `privacyRoutes` | `./routes/privacy.js` |
| `/api/conversations` | `messagesRouter` | `./routes/messages.js` |
