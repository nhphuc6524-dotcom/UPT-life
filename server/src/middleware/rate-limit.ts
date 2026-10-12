import type {
  NextFunction,
  Request,
  Response,
} from "express";

// ============================================================
// TYPES
// ============================================================

type RateLimitRecord = {
  count: number;
  resetAt: number;
};

type RateLimiterOptions = {
  windowMs: number;
  max: number;

  message?: string;

  keyGenerator?: (
    req: Request,
  ) => string;
};

// ============================================================
// HELPERS
// ============================================================

function normalizeKeyPart(
  value: unknown,
) {
  return String(
    value ?? "",
  )
    .trim()
    .toLowerCase();
}

export function getRequestIp(
  req: Request,
) {
  const forwarded =
    req.headers[
      "x-forwarded-for"
    ];

  if (
    typeof forwarded ===
      "string" &&
    forwarded.trim()
  ) {
    return forwarded
      .split(",")[0]
      .trim();
  }

  if (
    Array.isArray(forwarded) &&
    forwarded.length > 0
  ) {
    return String(
      forwarded[0],
    ).trim();
  }

  return (
    req.ip ||
    req.socket.remoteAddress ||
    "unknown"
  );
}

export function keyByIp(
  req: Request,
) {
  return getRequestIp(req);
}

export function keyByIpAndBodyField(
  field: string,
) {
  return (
    req: Request,
  ) => {
    const body =
      req.body &&
      typeof req.body ===
        "object"
        ? req.body
        : {};

    const value =
      normalizeKeyPart(
        (
          body as Record<
            string,
            unknown
          >
        )[field],
      );

    return [
      getRequestIp(req),
      field,
      value || "-",
    ].join(":");
  };
}

// ============================================================
// CREATE LIMITER
//
// In-memory limiter phù hợp demo / 1 Node process.
// Khi deploy nhiều instance nên thay store bằng Redis.
// ============================================================

export function createRateLimiter(
  options: RateLimiterOptions,
) {
  if (
    !Number.isFinite(
      options.windowMs,
    ) ||
    options.windowMs <= 0
  ) {
    throw new Error(
      "Rate limiter windowMs phải > 0.",
    );
  }

  if (
    !Number.isInteger(
      options.max,
    ) ||
    options.max <= 0
  ) {
    throw new Error(
      "Rate limiter max phải là số nguyên > 0.",
    );
  }

  const store =
    new Map<
      string,
      RateLimitRecord
    >();

  const keyGenerator =
    options.keyGenerator ??
    keyByIp;

  return function rateLimiter(
    req: Request,
    res: Response,
    next: NextFunction,
  ) {
    const now =
      Date.now();

    const key =
      keyGenerator(req) ||
      "unknown";

    const current =
      store.get(key);

    // Hết cửa sổ hoặc chưa có record.
    if (
      !current ||
      current.resetAt <= now
    ) {
      const resetAt =
        now +
        options.windowMs;

      store.set(
        key,
        {
          count: 1,
          resetAt,
        },
      );

      res.setHeader(
        "X-RateLimit-Limit",
        String(
          options.max,
        ),
      );

      res.setHeader(
        "X-RateLimit-Remaining",
        String(
          Math.max(
            options.max - 1,
            0,
          ),
        ),
      );

      res.setHeader(
        "X-RateLimit-Reset",
        String(
          Math.ceil(
            resetAt / 1000,
          ),
        ),
      );

      next();
      return;
    }

    // Đã vượt giới hạn.
    if (
      current.count >=
      options.max
    ) {
      const retryAfter =
        Math.max(
          1,
          Math.ceil(
            (
              current.resetAt -
              now
            ) / 1000,
          ),
        );

      res.setHeader(
        "Retry-After",
        String(
          retryAfter,
        ),
      );

      res.setHeader(
        "X-RateLimit-Limit",
        String(
          options.max,
        ),
      );

      res.setHeader(
        "X-RateLimit-Remaining",
        "0",
      );

      res.setHeader(
        "X-RateLimit-Reset",
        String(
          Math.ceil(
            current.resetAt /
              1000,
          ),
        ),
      );

      res
        .status(429)
        .json({
          success: false,

          code:
            "RATE_LIMITED",

          message:
            options.message ??
            "Bạn thao tác quá nhanh. Vui lòng thử lại sau.",

          retryAfter,
        });

      return;
    }

    current.count += 1;

    store.set(
      key,
      current,
    );

    res.setHeader(
      "X-RateLimit-Limit",
      String(
        options.max,
      ),
    );

    res.setHeader(
      "X-RateLimit-Remaining",
      String(
        Math.max(
          options.max -
            current.count,
          0,
        ),
      ),
    );

    res.setHeader(
      "X-RateLimit-Reset",
      String(
        Math.ceil(
          current.resetAt /
            1000,
        ),
      ),
    );

    next();
  };
}

// ============================================================
// PRESET LIMITERS
// ============================================================

// Login:
// 10 lần / 15 phút / IP + email
export const loginRateLimit =
  createRateLimiter({
    windowMs:
      15 * 60 * 1000,

    max:
      10,

    keyGenerator:
      keyByIpAndBodyField(
        "email",
      ),

    message:
      "Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau.",
  });

// Gửi OTP:
// 3 lần / 10 phút / IP + email
export const sendOtpRateLimit =
  createRateLimiter({
    windowMs:
      10 * 60 * 1000,

    max:
      3,

    keyGenerator:
      keyByIpAndBodyField(
        "email",
      ),

    message:
      "Bạn đã yêu cầu OTP quá nhiều lần. Vui lòng thử lại sau.",
  });

// Quên mật khẩu - gửi OTP:
// 3 lần / 10 phút / IP + email
export const forgotPasswordRateLimit =
  createRateLimiter({
    windowMs:
      10 * 60 * 1000,

    max:
      3,

    keyGenerator:
      keyByIpAndBodyField(
        "email",
      ),

    message:
      "Bạn đã yêu cầu OTP đặt lại mật khẩu quá nhiều lần. Vui lòng thử lại sau.",
  });

// Xác minh OTP:
// 5 lần / 10 phút / IP + email
export const verifyOtpRateLimit =
  createRateLimiter({
    windowMs:
      10 * 60 * 1000,

    max:
      5,

    keyGenerator:
      keyByIpAndBodyField(
        "email",
      ),

    message:
      "Bạn đã nhập OTP quá nhiều lần. Vui lòng thử lại sau.",
  });

// Xác minh OTP reset:
// 5 lần / 10 phút / IP + email
export const verifyResetOtpRateLimit =
  createRateLimiter({
    windowMs:
      10 * 60 * 1000,

    max:
      5,

    keyGenerator:
      keyByIpAndBodyField(
        "email",
      ),

    message:
      "Bạn đã nhập OTP đặt lại mật khẩu quá nhiều lần. Vui lòng thử lại sau.",
  });

// Đăng ký:
// 5 lần / 30 phút / IP
export const registerRateLimit =
  createRateLimiter({
    windowMs:
      30 * 60 * 1000,

    max:
      5,

    message:
      "Thiết bị này đã gửi quá nhiều yêu cầu đăng ký. Vui lòng thử lại sau.",
  });

// Reset password:
// 5 lần / 30 phút / IP + email
export const resetPasswordRateLimit =
  createRateLimiter({
    windowMs:
      30 * 60 * 1000,

    max:
      5,

    keyGenerator:
      keyByIpAndBodyField(
        "email",
      ),

    message:
      "Bạn đã gửi quá nhiều yêu cầu đổi mật khẩu. Vui lòng thử lại sau.",
  });
