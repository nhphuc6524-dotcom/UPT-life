import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import {
  authenticateToken,
  AuthenticatedRequest,
} from "../middleware/auth.js";
import {
  isUserOnline,
} from "../utils/activity.js";
import {
  forgotPasswordRateLimit,
  loginRateLimit,
  registerRateLimit,
  resetPasswordRateLimit,
  sendOtpRateLimit,
  verifyOtpRateLimit,
  verifyResetOtpRateLimit,
} from "../middleware/rate-limit.js";

import {
  validateForgotPasswordBody,
  validateLoginBody,
  validateRegisterBody,
  validateResetPasswordBody,
  validateSendOtpBody,
  validateVerifyOtpBody,
} from "../middleware/validation.js";
const router = Router();

const SCHOOL_EMAIL_DOMAINS = [
  "@stu.upt.edu.vn",
  "@upt.edu.vn",
] as const;

function isValidSchoolEmail(email: string) {
  const normalizedEmail =
    email.trim().toLowerCase();

  return SCHOOL_EMAIL_DOMAINS.some(
    (domain) =>
      normalizedEmail.endsWith(domain),
  );
}
const mailTransporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// =====================================================
// POST /api/auth/send-otp
// =====================================================
router.post(
  "/send-otp",
  sendOtpRateLimit,
  validateSendOtpBody,
  async (req, res) => {
  try {
    const { studentId, email } = req.body;

    if (!studentId || !email) {
      return res.status(400).json({
        success: false,
        message:
          "Vui lòng nhập mã số sinh viên và email trường.",
      });
    }

    const normalizedStudentId = String(studentId)
      .trim()
      .toUpperCase();

    const normalizedEmail = String(email)
      .trim()
      .toLowerCase();

    // =====================================================
    // KIỂM TRA EMAIL TRƯỜNG
    // =====================================================

    if (!isValidSchoolEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message:
          "Email phải sử dụng @stu.upt.edu.vn hoặc @upt.edu.vn.",
      });
    }

    // =====================================================
    // KIỂM TRA USER ĐÃ TỒN TẠI
    // =====================================================

    const existingUserByEmail =
      await prisma.user.findUnique({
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

    const existingUserByStudentId =
      await prisma.user.findUnique({
        where: {
          studentId: normalizedStudentId,
        },
      });

    if (existingUserByStudentId) {
      return res.status(409).json({
        success: false,
        message:
          "Mã số sinh viên này đã được đăng ký.",
      });
    }

    // =====================================================
    // TẠO OTP
    // =====================================================

    const code = Math.floor(
      100000 + Math.random() * 900000
    ).toString();

    const expiresAt = new Date(
      Date.now() + 5 * 60 * 1000
    );

    // =====================================================
    // VÔ HIỆU OTP CŨ
    // =====================================================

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

    // =====================================================
    // LƯU OTP
    // =====================================================

    const otp = await prisma.emailOtp.create({
      data: {
        email: normalizedEmail,
        code,
        purpose: "REGISTER",
        expiresAt,
        verified: false,
      },
    });

    // =====================================================
    // GỬI EMAIL
    // =====================================================

    await mailTransporter.sendMail({
      from:
        process.env.SMTP_FROM ||
        process.env.SMTP_USER,

      to: normalizedEmail,

      subject:
        "UPT Life - Mã xác nhận đăng ký tài khoản",

      text: `
Xin chào,

Bạn đang thực hiện đăng ký tài khoản UPT Life.

Mã xác nhận OTP của bạn là:

${code}

Mã OTP có hiệu lực trong 5 phút.

Mã sinh viên: ${normalizedStudentId}

Nếu bạn không thực hiện đăng ký tài khoản UPT Life, vui lòng bỏ qua email này.

Trân trọng,
UPT Life
Đại học Phan Thiết
      `.trim(),

      html: `
        <div style="
          font-family: Arial, sans-serif;
          max-width: 600px;
          margin: auto;
          padding: 30px;
          background: #f5f7fb;
        ">
          <div style="
            background: white;
            border-radius: 12px;
            padding: 30px;
          ">
            <h2 style="color: #2563eb;">
              UPT Life
            </h2>

            <p>
              Xin chào,
            </p>

            <p>
              Bạn đang thực hiện đăng ký tài khoản
              <strong>UPT Life</strong>.
            </p>

            <p>
              Mã xác nhận OTP của bạn là:
            </p>

            <div style="
              font-size: 32px;
              font-weight: bold;
              letter-spacing: 8px;
              color: #2563eb;
              text-align: center;
              padding: 20px;
              background: #eff6ff;
              border-radius: 10px;
              margin: 20px 0;
            ">
              ${code}
            </div>

            <p>
              Mã OTP có hiệu lực trong
              <strong>5 phút</strong>.
            </p>

            <p>
              Mã sinh viên:
              <strong>${normalizedStudentId}</strong>
            </p>

            <hr />

            <p style="color: #777; font-size: 13px;">
              Nếu bạn không thực hiện đăng ký tài khoản
              UPT Life, vui lòng bỏ qua email này.
            </p>

            <p style="color: #777; font-size: 13px;">
              UPT Life • Đại học Phan Thiết
            </p>
          </div>
        </div>
      `,
    });

    // =====================================================
    // LOG SERVER
    // =====================================================

    console.log("");
    console.log("========================================");
    console.log("          UPT LIFE - OTP SENT");
    console.log("========================================");
    console.log(`Email:      ${normalizedEmail}`);
    console.log(`MSSV:       ${normalizedStudentId}`);
    console.log(`OTP ID:     ${otp.id}`);
    console.log(
      `Expires:    ${expiresAt.toLocaleString("vi-VN")}`
    );
    console.log("Email sent successfully.");
    console.log("========================================");
    console.log("");

    // =====================================================
    // RESPONSE
    // =====================================================

    return res.status(200).json({
      success: true,
      message:
        "Mã OTP đã được gửi đến email sinh viên.",
      data: {
        email: normalizedEmail,
        expiresAt: otp.expiresAt,
      },
    });
  } catch (error) {
    console.error("SEND OTP ERROR:", error);

    return res.status(500).json({
      success: false,
      message:
        "Không thể gửi mã OTP. Vui lòng thử lại sau.",
    });
  }
});

// =====================================================
// POST /api/auth/verify-otp
// =====================================================
router.post(
  "/verify-otp",
  verifyOtpRateLimit,
  validateVerifyOtpBody,
  async (req, res) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập email và mã OTP.",
      });
    }

    const normalizedEmail = String(email)
      .trim()
      .toLowerCase();

    const normalizedOtp = String(code).trim();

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

// =========================
// FORGOT PASSWORD - SEND OTP
// =========================

router.post(
  "/forgot-password",
  forgotPasswordRateLimit,
  validateForgotPasswordBody,
  async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập email sinh viên.",
      });
    }

    const normalizedEmail = String(email)
      .trim()
      .toLowerCase();

    if (!isValidSchoolEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message:
          "Email phải sử dụng @stu.upt.edu.vn hoặc @upt.edu.vn.",
      });
    }

    const user = await prisma.user.findUnique({
      where: {
        email: normalizedEmail,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Email này chưa được đăng ký.",
      });
    }

    const code = Math.floor(
      100000 + Math.random() * 900000
    ).toString();

    const expiresAt = new Date(
      Date.now() + 5 * 60 * 1000
    );

    // Vô hiệu hóa OTP reset cũ
    await prisma.emailOtp.updateMany({
      where: {
        email: normalizedEmail,
        purpose: "RESET_PASSWORD",
        verified: false,
      },
      data: {
        verified: true,
      },
    });

    const otp = await prisma.emailOtp.create({
      data: {
        email: normalizedEmail,
        code,
        purpose: "RESET_PASSWORD",
        expiresAt,
        verified: false,
      },
    });

    await mailTransporter.sendMail({
      from:
        process.env.SMTP_FROM ||
        process.env.SMTP_USER,

      to: normalizedEmail,

      subject:
        "UPT Life - Mã OTP đặt lại mật khẩu",

      text: `
Xin chào ${user.fullName},

Bạn đang thực hiện đặt lại mật khẩu tài khoản UPT Life.

Mã xác nhận OTP của bạn là:

${code}

Mã OTP có hiệu lực trong 5 phút.

Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.

Trân trọng,
UPT Life
Đại học Phan Thiết
      `.trim(),

      html: `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 30px;">

  <h2 style="color: #2563EB;">
    UPT Life
  </h2>

  <p>
    Xin chào <strong>${user.fullName}</strong>,
  </p>

  <p>
    Bạn đang thực hiện đặt lại mật khẩu tài khoản UPT Life.
  </p>

  <div style="
    background: #EFF6FF;
    border: 1px solid #DBEAFE;
    border-radius: 12px;
    padding: 20px;
    text-align: center;
    margin: 25px 0;
  ">
    <p style="margin: 0 0 10px;">
      Mã OTP của bạn
    </p>

    <div style="
      font-size: 32px;
      font-weight: bold;
      color: #2563EB;
      letter-spacing: 8px;
    ">
      ${code}
    </div>
  </div>

  <p>
    Mã OTP có hiệu lực trong <strong>5 phút</strong>.
  </p>

  <p>
    Nếu bạn không yêu cầu đặt lại mật khẩu,
    vui lòng bỏ qua email này.
  </p>

  <hr />

  <p style="color: #888;">
    UPT Life • Đại học Phan Thiết
  </p>

</div>
      `.trim(),
    });

    console.log("");
    console.log("========================================");
    console.log("      UPT LIFE - RESET OTP SENT");
    console.log("========================================");
    console.log(`Email:   ${normalizedEmail}`);
    console.log(`OTP ID:  ${otp.id}`);
    console.log(
      `Expires: ${expiresAt.toLocaleString("vi-VN")}`
    );
    console.log("========================================");
    console.log("");

    return res.status(200).json({
      success: true,
      message:
        "Mã OTP đặt lại mật khẩu đã được gửi.",
      data: {
        email: normalizedEmail,
        expiresAt: otp.expiresAt,
      },
    });
  } catch (error) {
    console.error(
      "FORGOT PASSWORD ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Không thể gửi mã OTP. Vui lòng thử lại sau.",
    });
  }
});

// =========================
// VERIFY RESET PASSWORD OTP
// =========================

router.post(
  "/verify-reset-otp",
  verifyResetOtpRateLimit,
  validateVerifyOtpBody,
  async (req, res) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({
        success: false,
        message:
          "Vui lòng nhập email và mã OTP.",
      });
    }

    const normalizedEmail = String(email)
      .trim()
      .toLowerCase();

    const normalizedOtp = String(code).trim();

    const otpRecord =
      await prisma.emailOtp.findFirst({
        where: {
          email: normalizedEmail,
          code: normalizedOtp,
          purpose: "RESET_PASSWORD",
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
        message:
          "Mã OTP không đúng hoặc đã hết hạn.",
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
      message:
        "Xác nhận OTP thành công.",
    });
  } catch (error) {
    console.error(
      "VERIFY RESET OTP ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Không thể xác nhận OTP.",
    });
  }
});

// =========================
// RESET PASSWORD
// =========================

router.post(
  "/reset-password",
  resetPasswordRateLimit,
  validateResetPasswordBody,
  async (req, res) => {
  try {
    const {
      email,
      newPassword,
    } = req.body;

    if (!email || !newPassword) {
      return res.status(400).json({
        success: false,
        message:
          "Vui lòng nhập đầy đủ thông tin.",
      });
    }

    const normalizedEmail = String(email)
      .trim()
      .toLowerCase();

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message:
          "Mật khẩu mới phải có ít nhất 6 ký tự.",
      });
    }

    // Kiểm tra OTP reset đã được xác nhận
    const verifiedOtp =
      await prisma.emailOtp.findFirst({
        where: {
          email: normalizedEmail,
          purpose: "RESET_PASSWORD",
          verified: true,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

    if (!verifiedOtp) {
      return res.status(400).json({
        success: false,
        message:
          "Email chưa được xác nhận OTP.",
      });
    }

    const user = await prisma.user.findUnique({
      where: {
        email: normalizedEmail,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message:
          "Không tìm thấy tài khoản.",
      });
    }

    const hashedPassword =
      await bcrypt.hash(
        String(newPassword),
        10
      );

    await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        password: hashedPassword,
      },
    });

    console.log("");
    console.log("========================================");
    console.log("    UPT LIFE - PASSWORD RESET SUCCESS");
    console.log("========================================");
    console.log(`User ID: ${user.id}`);
    console.log(`Email:   ${normalizedEmail}`);
    console.log("========================================");
    console.log("");

    return res.status(200).json({
      success: true,
      message:
        "Đổi mật khẩu thành công.",
    });
  } catch (error) {
    console.error(
      "RESET PASSWORD ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Không thể đổi mật khẩu.",
    });
  }
});

// =========================
// REGISTER
// =========================

router.post(
  "/register",
  registerRateLimit,
  validateRegisterBody,
  async (req, res) => {
  try {
    const {
      fullName,
      studentId,
      email,
      password,
    } = req.body;

    if (
      !fullName ||
      !studentId ||
      !email ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Vui lòng nhập đầy đủ thông tin đăng ký.",
      });
    }

    const normalizedName = String(fullName).trim();

    const normalizedStudentId = String(studentId)
      .trim()
      .toUpperCase();

    const normalizedEmail = String(email)
      .trim()
      .toLowerCase();

    if (normalizedName.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Họ tên không hợp lệ.",
      });
    }

    if (!isValidSchoolEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message:
          "Email phải sử dụng @stu.upt.edu.vn hoặc @upt.edu.vn.",
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message:
          "Mật khẩu phải có ít nhất 6 ký tự.",
      });
    }

    // =========================
    // CHECK EXISTING EMAIL
    // =========================

    const existingUserByEmail =
      await prisma.user.findUnique({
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
    // CHECK EXISTING STUDENT ID
    // =========================

    const existingUserByStudentId =
      await prisma.user.findUnique({
        where: {
          studentId: normalizedStudentId,
        },
      });

    if (existingUserByStudentId) {
      return res.status(409).json({
        success: false,
        message:
          "Mã số sinh viên này đã được đăng ký.",
      });
    }

    // =========================
    // CHECK VERIFIED OTP
    // =========================

    const verifiedOtp =
      await prisma.emailOtp.findFirst({
        where: {
          email: normalizedEmail,
          purpose: "REGISTER",
          verified: true,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

    if (!verifiedOtp) {
      return res.status(400).json({
        success: false,
        message:
          "Email chưa được xác thực OTP.",
      });
    }

    // =========================
    // HASH PASSWORD
    // =========================

    const hashedPassword =
      await bcrypt.hash(
        String(password),
        10
      );

    // =========================
    // CREATE USER
    // =========================

    const user = await prisma.user.create({
      data: {
        fullName: normalizedName,
        studentId: normalizedStudentId,
        email: normalizedEmail,
        password: hashedPassword,
      },
      select: {
        id: true,
        fullName: true,
        studentId: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    console.log("");
    console.log("========================================");
    console.log("       UPT LIFE - REGISTER SUCCESS");
    console.log("========================================");
    console.log(`User ID:   ${user.id}`);
    console.log(`Full name: ${user.fullName}`);
    console.log(`MSSV:      ${user.studentId}`);
    console.log(`Email:     ${user.email}`);
    console.log("========================================");
    console.log("");

    return res.status(201).json({
      success: true,
      message:
        "Đăng ký tài khoản thành công.",
      data: {
        user,
      },
    });
  } catch (error) {
    console.error(
      "REGISTER ERROR:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Không thể tạo tài khoản. Vui lòng thử lại sau.",
    });
  }
});

// =====================================================
// POST /api/auth/login
// =====================================================
router.post(
  "/login",
  loginRateLimit,
  validateLoginBody,
  async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập email và mật khẩu.",
      });
    }

    const normalizedEmail = String(email)
      .trim()
      .toLowerCase();

    // =====================================================
    // TÌM USER
    // =====================================================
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

    // =====================================================
    // KIỂM TRA PASSWORD
    // =====================================================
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
    // ACCOUNT LOCK
    // =====================================================

    if (user.isLocked) {
      return res.status(403).json({
        success: false,
        code: "ACCOUNT_LOCKED",

        message: user.lockReason
          ? `Tài khoản đã bị khóa: ${user.lockReason}`
          : "Tài khoản của bạn đã bị khóa.",

        data: {
          lockedAt: user.lockedAt,
        },
      });
    }

    // =====================================================
    // TĂNG SESSION VERSION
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

        lastActiveAt: new Date(),
      },
    });

    // =====================================================
    // JWT
    // =====================================================
    const JWT_SECRET =
      process.env.JWT_SECRET || "development-secret";

    const token = jwt.sign(
      {
        userId: updatedUser.id,

        // ⭐ QUAN TRỌNG
        role: updatedUser.role,

        sessionVersion:
          updatedUser.sessionVersion,
      },
      JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );

    // =====================================================
    // RESPONSE
    // =====================================================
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

          // ⭐ ROLE
          role: updatedUser.role,

          birthDate: updatedUser.birthDate,

          placeOfBirth:
            updatedUser.placeOfBirth,

          address: updatedUser.address,

          major: updatedUser.major,

          className:
            updatedUser.className,

          educationType:
            updatedUser.educationType,

          cohort: updatedUser.cohort,

          phone: updatedUser.phone,

          bio: updatedUser.bio,

          avatarUrl:
            updatedUser.avatarUrl,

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
      const authReq =
        req as AuthenticatedRequest;

      if (!authReq.userId) {
        return res.status(401).json({
          success: false,
          message:
            "Không xác định được người dùng.",
        });
      }

      const userId = authReq.userId;

      const user =
        await prisma.user.findUnique({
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
          message:
            "Không tìm thấy tài khoản.",
        });
      }

      const connections =
        await prisma.connection.count({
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

      return res.status(200).json({
        success: true,

        data: {
          id: user.id,

          fullName: user.fullName,

          studentId:
            user.studentId,

          email: user.email,

          // ⭐ ROLE
          role: user.role,

          birthDate:
            user.birthDate,

          placeOfBirth:
            user.placeOfBirth,

          address:
            user.address,

          major:
            user.major,

          className:
            user.className,

          educationType:
            user.educationType,

          cohort:
            user.cohort,

          phone:
            user.phone,

          bio:
            user.bio,

          avatarUrl:
            user.avatarUrl,

          isOnline: isUserOnline(
            user.isOnline,
            user.lastActiveAt,
          ),

          createdAt:
            user.createdAt,

          stats: {
            posts:
              user._count.posts,

            connections:
              connections,

            following: 0,
          },
        },
      });
    } catch (error) {
      console.error(
        "GET ME ERROR:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể lấy thông tin tài khoản.",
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
      const authReq =
        req as AuthenticatedRequest;

      if (!authReq.userId) {
        return res.status(401).json({
          success: false,
          message:
            "Không xác định được người dùng.",
        });
      }

      const userId =
        authReq.userId;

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
          message:
            "Họ và tên không được để trống.",
        });
      }

      const updatedUser =
        await prisma.user.update({
          where: {
            id: userId,
          },

          data: {
            fullName:
              fullName.trim(),

            major:
              major?.trim() || null,

            className:
              className?.trim() || null,

            phone:
              phone?.trim() || null,

            bio:
              bio?.trim() || null,

            address:
              address?.trim() || null,

            placeOfBirth:
              placeOfBirth?.trim() || null,

            educationType:
              educationType?.trim() || null,

            cohort:
              cohort?.trim() || null,
          },
        });

      return res.status(200).json({
        success: true,

        message:
          "Cập nhật hồ sơ thành công.",

        data: {
          id: updatedUser.id,

          fullName:
            updatedUser.fullName,

          studentId:
            updatedUser.studentId,

          email:
            updatedUser.email,

          // ⭐ ROLE
          role:
            updatedUser.role,

          birthDate:
            updatedUser.birthDate,

          placeOfBirth:
            updatedUser.placeOfBirth,

          address:
            updatedUser.address,

          major:
            updatedUser.major,

          className:
            updatedUser.className,

          educationType:
            updatedUser.educationType,

          cohort:
            updatedUser.cohort,

          phone:
            updatedUser.phone,

          bio:
            updatedUser.bio,

            avatarUrl:
            updatedUser.avatarUrl,

          isOnline: isUserOnline(
            updatedUser.isOnline,
            updatedUser.lastActiveAt,
          ),
          },
      });
    } catch (error) {
      console.error(
        "UPDATE PROFILE ERROR:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể cập nhật hồ sơ.",
      });
    }
  }
);

// =====================================================
// PATCH /api/auth/activity
// Cập nhật trạng thái hoạt động + heartbeat
// =====================================================

router.patch(
  "/activity",
  authenticateToken,
  async (req, res) => {
    try {
      const authReq =
        req as AuthenticatedRequest;

      if (!authReq.userId) {
        return res.status(401).json({
          success: false,
          message:
            "Không xác định được người dùng.",
        });
      }

      const userId =
        authReq.userId;

      const isOnline =
        req.body.isOnline;

      if (
        typeof isOnline !==
        "boolean"
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Trạng thái hoạt động không hợp lệ.",
        });
      }

      const updatedUser =
        await prisma.user.update({
          where: {
            id: userId,
          },

          data: {
            isOnline,
            lastActiveAt:
              new Date(),
          },

          select: {
            id: true,
            isOnline: true,
            lastActiveAt: true,
          },
        });

      console.log(
        `ACTIVITY: User ${userId} -> ${
          isOnline
            ? "ONLINE"
            : "OFFLINE"
        }`,
      );

      return res.status(200).json({
        success: true,

        data: {
          userId:
            updatedUser.id,

          isOnline:
            isUserOnline(
              updatedUser.isOnline,
              updatedUser.lastActiveAt,
            ),

          lastActiveAt:
            updatedUser.lastActiveAt,
        },
      });
    } catch (error) {
      console.error(
        "UPDATE ACTIVITY ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể cập nhật trạng thái hoạt động.",
      });
    }
  },
);

router.get(
  "/privacy",
  authenticateToken,
  async (req, res) => {
    try {
      const authReq =
        req as AuthenticatedRequest;

      if (!authReq.userId) {
        return res.status(401).json({
          success: false,
          message:
            "Không xác định được người dùng.",
        });
      }

      const user =
        await prisma.user.findUnique({
          where: {
            id: authReq.userId,
          },

          select: {
            defaultPostPrivacy: true,
          },
        });

      if (!user) {
        return res.status(404).json({
          success: false,
          message:
            "Không tìm thấy tài khoản.",
        });
      }

      return res.json({
        success: true,
        data: {
          defaultPostPrivacy:
            user.defaultPostPrivacy,
        },
      });
    } catch (error) {
      console.error(
        "GET PRIVACY ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể tải cài đặt quyền riêng tư.",
      });
    }
  },
);

router.patch(
  "/privacy",
  authenticateToken,
  async (req, res) => {
    try {
      const authReq =
        req as AuthenticatedRequest;

      const {
        defaultPostPrivacy,
      } = req.body;

      if (!authReq.userId) {
        return res.status(401).json({
          success: false,
          message:
            "Không xác định được người dùng.",
        });
      }

      if (
        defaultPostPrivacy !==
          "PUBLIC" &&
        defaultPostPrivacy !==
          "FRIENDS"
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Quyền riêng tư không hợp lệ.",
        });
      }

      const user =
        await prisma.user.update({
          where: {
            id: authReq.userId,
          },

          data: {
            defaultPostPrivacy,
          },

          select: {
            defaultPostPrivacy: true,
          },
        });

      return res.json({
        success: true,
        message:
          "Đã cập nhật quyền riêng tư.",
        data: user,
      });
    } catch (error) {
      console.error(
        "UPDATE PRIVACY ERROR:",
        error,
      );

      return res.status(500).json({
        success: false,
        message:
          "Không thể cập nhật quyền riêng tư.",
      });
    }
  },
);

// =====================================================
// PATCH /api/auth/password
// ĐỔI MẬT KHẨU KHI ĐÃ ĐĂNG NHẬP
// =====================================================

router.patch(
  "/password",
  authenticateToken,
  async (req, res) => {
    try {
      const authReq =
        req as AuthenticatedRequest;

      if (!authReq.userId) {
        return res
          .status(401)
          .json({
            success: false,
            message:
              "Phiên đăng nhập không hợp lệ.",
          });
      }

      const userId =
        authReq.userId;

      const {
        currentPassword,
        newPassword,
      } = req.body;

      // ==========================================
      // VALIDATE
      // ==========================================

      if (
        !currentPassword ||
        !newPassword
      ) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới.",
          });
      }

      if (
        String(newPassword)
          .length < 6
      ) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "Mật khẩu mới phải có ít nhất 6 ký tự.",
          });
      }

      if (
        currentPassword ===
        newPassword
      ) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "Mật khẩu mới phải khác mật khẩu hiện tại.",
          });
      }

      // ==========================================
      // GET USER
      // ==========================================

      const user =
        await prisma.user.findUnique({
          where: {
            id: userId,
          },

          select: {
            id: true,
            password: true,
          },
        });

      if (!user) {
        return res
          .status(404)
          .json({
            success: false,
            message:
              "Không tìm thấy tài khoản.",
          });
      }

      // ==========================================
      // VERIFY CURRENT PASSWORD
      // ==========================================

      const passwordMatched =
        await bcrypt.compare(
          String(
            currentPassword,
          ),
          user.password,
        );

      if (!passwordMatched) {
        return res
          .status(400)
          .json({
            success: false,
            message:
              "Mật khẩu hiện tại không chính xác.",
          });
      }

      // ==========================================
      // HASH NEW PASSWORD
      // ==========================================

      const hashedPassword =
        await bcrypt.hash(
          String(
            newPassword,
          ),
          10,
        );

      // ==========================================
      // UPDATE PASSWORD
      // Đồng thời hủy toàn bộ JWT hiện tại
      // ==========================================

      await prisma.user.update({
        where: {
          id: userId,
        },

        data: {
          password:
            hashedPassword,

          sessionVersion: {
            increment: 1,
          },

          isOnline: false,

          lastActiveAt:
            new Date(),
        },
      });

      return res
        .status(200)
        .json({
          success: true,
          message:
            "Đổi mật khẩu thành công.",
        });
    } catch (error) {
      console.error(
        "CHANGE PASSWORD ERROR:",
        error,
      );

      return res
        .status(500)
        .json({
          success: false,
          message:
            "Không thể đổi mật khẩu.",
        });
    }
  },
);
export default router;