import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { authenticateToken, AuthenticatedRequest } from "../middleware/auth.js";
const router = Router();

const SCHOOL_EMAIL_DOMAIN = "@stu.upt.edu.vn";

// POST /api/auth/send-otp
router.post("/send-otp", async (req, res) => {
  try {
    const { studentId, email } = req.body;

    // =========================
    // VALIDATE
    // =========================
    if (!studentId || !email) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập mã số sinh viên và email trường.",
      });
    }

    const normalizedStudentId = String(studentId).trim().toUpperCase();
    const normalizedEmail = String(email).trim().toLowerCase();

    // Chỉ cho phép email sinh viên UPT
    if (!normalizedEmail.endsWith(SCHOOL_EMAIL_DOMAIN)) {
      return res.status(400).json({
        success: false,
        message: `Email phải sử dụng địa chỉ ${SCHOOL_EMAIL_DOMAIN}`,
      });
    }

    // =========================
    // KIỂM TRA EMAIL ĐÃ ĐĂNG KÝ
    // =========================
    const existingUserByEmail = await prisma.user.findUnique({
      where: {
        email: normalizedEmail,
      },
    });

    if (existingUserByEmail) {
      return res.status(409).json({
        success: false,
        message: "Email này đã được đăng ký.",
      });
    }

    // =========================
    // KIỂM TRA MSSV ĐÃ ĐĂNG KÝ
    // =========================
    const existingUserByStudentId = await prisma.user.findUnique({
      where: {
        studentId: normalizedStudentId,
      },
    });

    if (existingUserByStudentId) {
      return res.status(409).json({
        success: false,
        message: "Mã số sinh viên này đã được đăng ký.",
      });
    }

    // =========================
    // TẠO OTP 6 SỐ
    // =========================
    const code = Math.floor(
      100000 + Math.random() * 900000
    ).toString();

    // OTP có hiệu lực 5 phút
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    // =========================
    // VÔ HIỆU OTP CŨ
    // =========================
    await prisma.emailOtp.updateMany({
      where: {
        email: normalizedEmail,
        purpose: "REGISTER",
        verified: false,
      },
      data: {
        verified: true,
      },
    });

    // =========================
    // LƯU OTP
    // =========================
    const otp = await prisma.emailOtp.create({
      data: {
        email: normalizedEmail,
        code,
        purpose: "REGISTER",
        expiresAt,
        verified: false,
      },
    });

    // =========================
    // DEVELOPMENT MODE
    // =========================
    console.log("");
    console.log("========================================");
    console.log("          UPT LIFE - DEVELOPMENT OTP");
    console.log("========================================");
    console.log(`Email:      ${normalizedEmail}`);
    console.log(`MSSV:       ${normalizedStudentId}`);
    console.log(`OTP:        ${code}`);
    console.log(`Expires:    ${expiresAt.toLocaleString("vi-VN")}`);
    console.log(`OTP ID:     ${otp.id}`);
    console.log("========================================");
    console.log("");

    return res.status(200).json({
      success: true,
      message: "OTP đã được tạo thành công.",
      data: {
        email: normalizedEmail,
        expiresAt: otp.expiresAt,
        // DEVELOPMENT ONLY
        devOtp: code,
      },
    });
  } catch (error) {
    console.error("SEND OTP ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể tạo mã OTP.",
    });
  }
});


// POST /api/auth/verify-otp
router.post("/verify-otp", async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập email và mã OTP.",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedOtp = String(otp).trim();

    const otpRecord = await prisma.emailOtp.findFirst({
      where: {
        email: normalizedEmail,
        code: normalizedOtp,
        purpose: "REGISTER",
        verified: false,
        expiresAt: {
          gt: new Date(),
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: "Mã OTP không đúng hoặc đã hết hạn.",
      });
    }

    await prisma.emailOtp.update({
      where: {
        id: otpRecord.id,
      },
      data: {
        verified: true,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Xác thực OTP thành công.",
    });
  } catch (error) {
    console.error("VERIFY OTP ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể xác thực OTP.",
    });
  }
});


// =====================================================
// POST /api/auth/login
// =====================================================
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    // =========================
    // VALIDATE
    // =========================
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập email và mật khẩu.",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    // =========================
    // TÌM USER
    // =========================
    const user = await prisma.user.findUnique({
      where: {
        email: normalizedEmail,
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Email hoặc mật khẩu không chính xác.",
      });
    }

    // =========================
    // KIỂM TRA PASSWORD
    // =========================
    const passwordMatch = await bcrypt.compare(
      String(password),
      user.password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        success: false,
        message: "Email hoặc mật khẩu không chính xác.",
      });
    }

    // =====================================================
    // TĂNG SESSION VERSION
    //
    // Mỗi lần đăng nhập:
    // sessionVersion tăng 1
    //
    // Token cũ sẽ tự động mất hiệu lực
    // =====================================================
    const updatedUser = await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        sessionVersion: {
          increment: 1,
        },
        isOnline: true,
      },
    });

    // =========================
    // TẠO JWT
    // =========================
    const JWT_SECRET =
      process.env.JWT_SECRET || "development-secret";

    const token = jwt.sign(
      {
        userId: updatedUser.id,
        sessionVersion: updatedUser.sessionVersion,
      },
      JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );

    // =========================
    // RESPONSE
    // =========================
    return res.status(200).json({
      success: true,
      message: "Đăng nhập thành công.",
      data: {
        token,
        user: {
          id: updatedUser.id,
          fullName: updatedUser.fullName,
          studentId: updatedUser.studentId,
          email: updatedUser.email,

          birthDate: updatedUser.birthDate,
          placeOfBirth: updatedUser.placeOfBirth,
          address: updatedUser.address,

          major: updatedUser.major,
          className: updatedUser.className,
          educationType: updatedUser.educationType,
          cohort: updatedUser.cohort,

          phone: updatedUser.phone,
          bio: updatedUser.bio,
          avatarUrl: updatedUser.avatarUrl,

          isOnline: true,

          stats: {
            posts: 0,
            connections: 0,
            following: 0,
          },
        },
      },
    });
  } catch (error) {
    console.error("LOGIN ERROR:", error);

    return res.status(500).json({
      success: false,
      message: "Không thể đăng nhập.",
    });
  }
});


// =====================================================
// GET /api/auth/me
// =====================================================
router.get(
  "/me",
  authenticateToken,
  async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;

      if (!authReq.userId) {
        return res.status(401).json({
          success: false,
          message: "Không xác định được người dùng.",
        });
      }

      const userId = authReq.userId;

      // =====================================================
      // LẤY USER + ĐẾM BÀI VIẾT
      // =====================================================
      const user = await prisma.user.findUnique({
        where: {
          id: userId,
        },
        include: {
          _count: {
            select: {
              posts: true,
            },
          },
        },
      });

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy tài khoản.",
        });
      }

      // =====================================================
      // ĐẾM SỐ KẾT NỐI ĐÃ CHẤP NHẬN
      // =====================================================
      const connections = await prisma.connection.count({
        where: {
          status: "ACCEPTED",
          OR: [
            {
              senderId: userId,
            },
            {
              receiverId: userId,
            },
          ],
        },
      });

      // =====================================================
      // RESPONSE
      // =====================================================
      return res.status(200).json({
        success: true,
        data: {
          id: user.id,
          fullName: user.fullName,
          studentId: user.studentId,
          email: user.email,

          birthDate: user.birthDate,
          placeOfBirth: user.placeOfBirth,
          address: user.address,

          major: user.major,
          className: user.className,
          educationType: user.educationType,
          cohort: user.cohort,

          phone: user.phone,
          bio: user.bio,
          avatarUrl: user.avatarUrl,

          isOnline: user.isOnline,
          createdAt: user.createdAt,

          // =====================================================
          // THỐNG KÊ THẬT TỪ DATABASE
          // =====================================================
          stats: {
            posts: user._count.posts,
            connections: connections,
            following: 0,
          },
        },
      });
    } catch (error) {
      console.error("GET ME ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Không thể lấy thông tin tài khoản.",
      });
    }
  }
);

// =====================================================
// PUT /api/auth/me
// =====================================================
router.put(
  "/me",
  authenticateToken,
  async (req, res) => {
    try {
      const authReq = req as AuthenticatedRequest;

      if (!authReq.userId) {
        return res.status(401).json({
          success: false,
          message: "Không xác định được người dùng.",
        });
      }

      const userId = authReq.userId;

      const {
        fullName,
        major,
        className,
        phone,
        bio,
        address,
        placeOfBirth,
        educationType,
        cohort,
      } = req.body;

      if (!fullName?.trim()) {
        return res.status(400).json({
          success: false,
          message: "Họ và tên không được để trống.",
        });
      }

      const updatedUser = await prisma.user.update({
        where: {
          id: userId,
        },
        data: {
          fullName: fullName.trim(),
          major: major?.trim() || null,
          className: className?.trim() || null,
          phone: phone?.trim() || null,
          bio: bio?.trim() || null,
          address: address?.trim() || null,
          placeOfBirth: placeOfBirth?.trim() || null,
          educationType: educationType?.trim() || null,
          cohort: cohort?.trim() || null,
        },
      });

      return res.status(200).json({
        success: true,
        message: "Cập nhật hồ sơ thành công.",
        data: {
          id: updatedUser.id,
          fullName: updatedUser.fullName,
          studentId: updatedUser.studentId,
          email: updatedUser.email,
          birthDate: updatedUser.birthDate,
          placeOfBirth: updatedUser.placeOfBirth,
          address: updatedUser.address,
          major: updatedUser.major,
          className: updatedUser.className,
          educationType: updatedUser.educationType,
          cohort: updatedUser.cohort,
          phone: updatedUser.phone,
          bio: updatedUser.bio,
          avatarUrl: updatedUser.avatarUrl,
          isOnline: updatedUser.isOnline,
        },
      });
    } catch (error) {
      console.error("UPDATE PROFILE ERROR:", error);

      return res.status(500).json({
        success: false,
        message: "Không thể cập nhật hồ sơ.",
      });
    }
  }
);

export default router;
