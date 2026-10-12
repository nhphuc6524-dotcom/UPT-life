import type {
  NextFunction,
  Request,
  Response,
} from "express";

// ============================================================
// TYPES
// ============================================================

type ValidationIssue = {
  field: string;
  message: string;
};

type BodyObject =
  Record<
    string,
    unknown
  >;

// ============================================================
// CONSTANTS
// ============================================================

const SCHOOL_EMAIL_DOMAINS = [
  "@stu.upt.edu.vn",
  "@upt.edu.vn",
] as const;

const EMAIL_REGEX =
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const OTP_REGEX =
  /^\d{6}$/;

const STUDENT_ID_REGEX =
  /^[A-Za-z0-9._-]{3,30}$/;

// ============================================================
// RESPONSE
// ============================================================

function sendValidationError(
  res: Response,
  issues: ValidationIssue[],
) {
  return res
    .status(400)
    .json({
      success: false,

      code:
        "VALIDATION_ERROR",

      message:
        issues[0]?.message ??
        "Dữ liệu gửi lên không hợp lệ.",

      errors:
        issues,
    });
}

// ============================================================
// HELPERS
// ============================================================

function getBody(
  req: Request,
) {
  if (
    !req.body ||
    typeof req.body !==
      "object" ||
    Array.isArray(req.body)
  ) {
    return null;
  }

  return req.body as BodyObject;
}

function asTrimmedString(
  value: unknown,
) {
  if (
    typeof value !==
    "string"
  ) {
    return "";
  }

  return value.trim();
}

function isValidEmail(
  value: string,
) {
  return (
    value.length <= 254 &&
    EMAIL_REGEX.test(value)
  );
}

function isSchoolEmail(
  value: string,
) {
  const normalized =
    value
      .trim()
      .toLowerCase();

  return SCHOOL_EMAIL_DOMAINS.some(
    (domain) =>
      normalized.endsWith(
        domain,
      ),
  );
}

function validateEmailField(
  body: BodyObject,
  field = "email",
  schoolOnly = false,
) {
  const issues:
    ValidationIssue[] =
      [];

  const email =
    asTrimmedString(
      body[field],
    ).toLowerCase();

  if (!email) {
    issues.push({
      field,
      message:
        "Email không được để trống.",
    });

    return issues;
  }

  if (
    !isValidEmail(email)
  ) {
    issues.push({
      field,
      message:
        "Địa chỉ email không hợp lệ.",
    });

    return issues;
  }

  if (
    schoolOnly &&
    !isSchoolEmail(email)
  ) {
    issues.push({
      field,
      message:
        "Email phải sử dụng @stu.upt.edu.vn hoặc @upt.edu.vn.",
    });
  }

  return issues;
}

function validatePasswordField(
  body: BodyObject,
  field: string,
  label: string,
) {
  const issues:
    ValidationIssue[] =
      [];

  const password =
    body[field];

  if (
    typeof password !==
      "string" ||
    !password
  ) {
    issues.push({
      field,
      message:
        `${label} không được để trống.`,
    });

    return issues;
  }

  if (
    password.length < 6
  ) {
    issues.push({
      field,
      message:
        `${label} phải có ít nhất 6 ký tự.`,
    });
  }

  if (
    password.length > 128
  ) {
    issues.push({
      field,
      message:
        `${label} không được vượt quá 128 ký tự.`,
    });
  }

  return issues;
}

function finish(
  req: Request,
  res: Response,
  next: NextFunction,
  issues: ValidationIssue[],
) {
  if (
    issues.length > 0
  ) {
    sendValidationError(
      res,
      issues,
    );

    return;
  }

  next();
}

// ============================================================
// LOGIN
// ============================================================

export function validateLoginBody(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const body =
    getBody(req);

  if (!body) {
    sendValidationError(
      res,
      [
        {
          field:
            "body",

          message:
            "Body request phải là JSON object.",
        },
      ],
    );

    return;
  }

  const issues = [
    ...validateEmailField(
      body,
      "email",
      false,
    ),

    ...validatePasswordField(
      body,
      "password",
      "Mật khẩu",
    ),
  ];

  finish(
    req,
    res,
    next,
    issues,
  );
}

// ============================================================
// SEND OTP REGISTER
// ============================================================

export function validateSendOtpBody(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const body =
    getBody(req);

  if (!body) {
    sendValidationError(
      res,
      [
        {
          field:
            "body",

          message:
            "Body request phải là JSON object.",
        },
      ],
    );

    return;
  }

  const issues:
    ValidationIssue[] =
      [];

  const studentId =
    asTrimmedString(
      body.studentId,
    );

  if (!studentId) {
    issues.push({
      field:
        "studentId",

      message:
        "Mã số sinh viên không được để trống.",
    });
  } else if (
    !STUDENT_ID_REGEX.test(
      studentId,
    )
  ) {
    issues.push({
      field:
        "studentId",

      message:
        "Mã số sinh viên không hợp lệ.",
    });
  }

  issues.push(
    ...validateEmailField(
      body,
      "email",
      true,
    ),
  );

  finish(
    req,
    res,
    next,
    issues,
  );
}

// ============================================================
// VERIFY OTP
// ============================================================

export function validateVerifyOtpBody(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const body =
    getBody(req);

  if (!body) {
    sendValidationError(
      res,
      [
        {
          field:
            "body",

          message:
            "Body request phải là JSON object.",
        },
      ],
    );

    return;
  }

  const issues: ValidationIssue[] =
    [
      ...validateEmailField(
        body,
        "email",
        true,
      ),
    ];

  const code =
    asTrimmedString(
      body.code,
    );

  if (!code) {
    issues.push({
      field:
        "code",

      message:
        "Mã OTP không được để trống.",
    });
  } else if (
    !OTP_REGEX.test(code)
  ) {
    issues.push({
      field:
        "code",

      message:
        "Mã OTP phải gồm đúng 6 chữ số.",
    });
  }

  finish(
    req,
    res,
    next,
    issues,
  );
}

// ============================================================
// REGISTER
// ============================================================

export function validateRegisterBody(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const body =
    getBody(req);

  if (!body) {
    sendValidationError(
      res,
      [
        {
          field:
            "body",

          message:
            "Body request phải là JSON object.",
        },
      ],
    );

    return;
  }

  const issues:
    ValidationIssue[] =
      [];

  const fullName =
    asTrimmedString(
      body.fullName,
    );

  const studentId =
    asTrimmedString(
      body.studentId,
    );

  if (
    fullName.length < 2
  ) {
    issues.push({
      field:
        "fullName",

      message:
        "Họ tên phải có ít nhất 2 ký tự.",
    });
  }

  if (
    fullName.length > 100
  ) {
    issues.push({
      field:
        "fullName",

      message:
        "Họ tên không được vượt quá 100 ký tự.",
    });
  }

  if (
    !STUDENT_ID_REGEX.test(
      studentId,
    )
  ) {
    issues.push({
      field:
        "studentId",

      message:
        "Mã số sinh viên không hợp lệ.",
    });
  }

  issues.push(
    ...validateEmailField(
      body,
      "email",
      true,
    ),
  );

  issues.push(
    ...validatePasswordField(
      body,
      "password",
      "Mật khẩu",
    ),
  );

  finish(
    req,
    res,
    next,
    issues,
  );
}

// ============================================================
// FORGOT PASSWORD
// ============================================================

export function validateForgotPasswordBody(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const body =
    getBody(req);

  if (!body) {
    sendValidationError(
      res,
      [
        {
          field:
            "body",

          message:
            "Body request phải là JSON object.",
        },
      ],
    );

    return;
  }

  const issues =
    validateEmailField(
      body,
      "email",
      true,
    );

  finish(
    req,
    res,
    next,
    issues,
  );
}

// ============================================================
// RESET PASSWORD
// ============================================================

export function validateResetPasswordBody(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const body =
    getBody(req);

  if (!body) {
    sendValidationError(
      res,
      [
        {
          field:
            "body",

          message:
            "Body request phải là JSON object.",
        },
      ],
    );

    return;
  }

  const issues = [
    ...validateEmailField(
      body,
      "email",
      true,
    ),

    ...validatePasswordField(
      body,
      "newPassword",
      "Mật khẩu mới",
    ),
  ];

  finish(
    req,
    res,
    next,
    issues,
  );
}

// ============================================================
// GENERIC POSITIVE INTEGER PARAM
// Dùng cho 8C.
// ============================================================

export function validatePositiveIntParam(
  paramName: string,
) {
  return function validateParam(
    req: Request,
    res: Response,
    next: NextFunction,
  ) {
    const raw =
      req.params[
        paramName
      ];

    const value =
      Number(raw);

    if (
      !Number.isInteger(
        value,
      ) ||
      value <= 0
    ) {
      sendValidationError(
        res,
        [
          {
            field:
              paramName,

            message:
              `${paramName} phải là số nguyên dương.`,
          },
        ],
      );

      return;
    }

    next();
  };
}

// ============================================================
// GENERIC PAGINATION QUERY
// Dùng cho 8C.
// ============================================================

export function validatePaginationQuery(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const issues:
    ValidationIssue[] =
      [];

  if (
    req.query.page !==
    undefined
  ) {
    const page =
      Number(
        req.query.page,
      );

    if (
      !Number.isInteger(
        page,
      ) ||
      page <= 0
    ) {
      issues.push({
        field:
          "page",

        message:
          "page phải là số nguyên dương.",
      });
    }
  }

  if (
    req.query.limit !==
    undefined
  ) {
    const limit =
      Number(
        req.query.limit,
      );

    if (
      !Number.isInteger(
        limit,
      ) ||
      limit <= 0 ||
      limit > 100
    ) {
      issues.push({
        field:
          "limit",

        message:
          "limit phải từ 1 đến 100.",
      });
    }
  }

  finish(
    req,
    res,
    next,
    issues,
  );
}
