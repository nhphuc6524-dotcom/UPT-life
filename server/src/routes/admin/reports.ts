import { Router } from "express";



import {

  AdminAuditAction,

  AdminAuditEntityType,

  ReportStatus,

  ReportTargetType,

} from "@prisma/client";

import {
  adminReviewRateLimit,
  validateAdminReportReviewBody,
} from "../../middleware/write-security.js";

import { prisma } from "../../lib/prisma.js";

import {
  createAdminAuditLog,
  getAdminAuditRequestContext,
} from "../../lib/admin-audit.js";



import {

  authenticateToken,

  AuthenticatedRequest,

} from "../../middleware/auth.js";



import {

  requireAdmin,

} from "../../middleware/admin.js";



const router = Router();



router.use(

  authenticateToken,

  requireAdmin

);



// ============================================================

// HELPER

// ============================================================



function getAdminId(req: any) {

  return (

    req as AuthenticatedRequest

  ).userId;

}



function parsePositiveInt(

  value: unknown,

  fallback: number

) {

  const number =

    Number(value);



  if (

    !Number.isInteger(number) ||

    number <= 0

  ) {

    return fallback;

  }



  return number;

}



// ============================================================

// GET /api/admin/reports

//

// Danh sách report cho Moderation Queue

//

// Query:

// ?status=PENDING

// ?targetType=POST

// ?page=1

// ?limit=20

// ============================================================



router.get(

  "/",

  async (req, res) => {

    try {

      const rawStatus =

        String(

          req.query.status || ""

        )

          .trim()

          .toUpperCase();



      const rawTargetType =

        String(

          req.query.targetType || ""

        )

          .trim()

          .toUpperCase();



      const page =

        parsePositiveInt(

          req.query.page,

          1

        );



      const requestedLimit =

        parsePositiveInt(

          req.query.limit,

          20

        );



      // Không cho lấy quá nhiều một lần

      const limit =

        Math.min(

          requestedLimit,

          100

        );



      const skip =

        (page - 1) *

        limit;



      // ======================================================

      // FILTER STATUS

      // ======================================================



      let status:

        ReportStatus

        | undefined;



      if (rawStatus) {

        const allowedStatuses =

          Object.values(

            ReportStatus

          );



        if (

          !allowedStatuses.includes(

            rawStatus as ReportStatus

          )

        ) {

          return res

            .status(400)

            .json({

              success: false,



              message:

                "Trạng thái report không hợp lệ.",

            });

        }



        status =

          rawStatus as ReportStatus;

      }



      // ======================================================

      // FILTER TARGET TYPE

      // ======================================================



      let targetType:

        ReportTargetType

        | undefined;



      if (rawTargetType) {

        const allowedTargetTypes =

          Object.values(

            ReportTargetType

          );



        if (

          !allowedTargetTypes.includes(

            rawTargetType as ReportTargetType

          )

        ) {

          return res

            .status(400)

            .json({

              success: false,



              message:

                "Loại đối tượng report không hợp lệ.",

            });

        }



        targetType =

          rawTargetType as ReportTargetType;

      }



      // ======================================================

      // WHERE

      // ======================================================



      const where = {

        ...(status

          ? {

              status,

            }

          : {}),



        ...(targetType

          ? {

              targetType,

            }

          : {}),

      };



      // ======================================================

      // QUERY

      // ======================================================



      const [

        reports,

        total,

        pendingCount,

        reviewingCount,

        resolvedCount,

        dismissedCount,

      ] =

        await prisma.$transaction([

          prisma.report.findMany({

            where,



            skip,

            take: limit,



            orderBy: [

              {

                status: "asc",

              },

              {

                createdAt: "desc",

              },

            ],



            select: {

              id: true,



              targetType: true,

              reason: true,

              description: true,



              status: true,



              reporterId: true,



              postId: true,

              commentId: true,

              reportedUserId: true,



              reviewedById: true,

              reviewedAt: true,



              createdAt: true,

              updatedAt: true,



              reporter: {

                select: {

                  id: true,

                  fullName: true,

                  studentId: true,

                  email: true,

                  avatarUrl: true,

                },

              },



              reviewedBy: {

                select: {

                  id: true,

                  fullName: true,

                  email: true,

                },

              },



              post: {

                select: {

                  id: true,

                  content: true,

                  isAnonymous: true,

                  confessionNumber: true,

                  authorId: true,

                },

              },



              comment: {

                select: {

                  id: true,

                  content: true,

                  isAnonymous: true,

                  authorId: true,

                  postId: true,

                },

              },



              reportedUser: {

                select: {

                  id: true,

                  fullName: true,

                  studentId: true,

                  email: true,

                  major: true,

                  className: true,

                  avatarUrl: true,

                },

              },

            },

          }),



          prisma.report.count({

            where,

          }),



          prisma.report.count({

            where: {

              status:

                ReportStatus.PENDING,

            },

          }),



          prisma.report.count({

            where: {

              status:

                ReportStatus.REVIEWING,

            },

          }),

          prisma.report.count({

            where: {

              status:

                ReportStatus.RESOLVED,

            },

          }),

          prisma.report.count({

            where: {

              status:

                ReportStatus.DISMISSED,

            },

          }),

        ]);



      const totalPages =

        total === 0

          ? 0

          : Math.ceil(

              total /

                limit

            );



      return res.json({

        success: true,



        data: reports,



        pagination: {

          page,

          limit,

          total,

          totalPages,

        },



        summary: {

          pending:

            pendingCount,



          reviewing:

            reviewingCount,

          resolved:

            resolvedCount,

          dismissed:

            dismissedCount,

        },

      });

    } catch (error) {

      console.error(

        "GET /api/admin/reports ERROR:",

        error

      );



      return res

        .status(500)

        .json({

          success: false,



          message:

            "Không thể lấy hàng chờ kiểm duyệt.",

        });

    }

  }

);



// ============================================================

// GET /api/admin/reports/:id

//

// Chi tiết Report

//

// Admin được xem:

// - người báo cáo

// - target hiện tại

// - snapshot tại thời điểm report

// - admin đang xử lý

// ============================================================



router.get(

  "/:id",

  async (req, res) => {

    try {

      const reportId =

        Number(

          req.params.id

        );



      if (

        !Number.isInteger(

          reportId

        ) ||

        reportId <= 0

      ) {

        return res

          .status(400)

          .json({

            success: false,



            message:

              "ID report không hợp lệ.",

          });

      }



      const report =

        await prisma.report.findUnique({

          where: {

            id: reportId,

          },



          select: {

            id: true,



            targetType: true,

            reason: true,

            description: true,



            status: true,



            reporterId: true,



            postId: true,

            commentId: true,

            reportedUserId: true,



            targetSnapshot: true,



            reviewedById: true,

            adminNote: true,

            reviewedAt: true,



            createdAt: true,

            updatedAt: true,



            // ================================================

            // REPORTER

            // ================================================



            reporter: {

              select: {

                id: true,

                fullName: true,

                studentId: true,

                email: true,

                avatarUrl: true,

              },

            },



            // ================================================

            // ADMIN

            // ================================================



            reviewedBy: {

              select: {

                id: true,

                fullName: true,

                email: true,

              },

            },



            // ================================================

            // CURRENT POST

            // ================================================



            post: {

              select: {

                id: true,



                content: true,



                privacy: true,



                isAnonymous: true,

                confessionNumber: true,



                authorId: true,



                clubId: true,



                createdAt: true,

                updatedAt: true,



                author: {

                  select: {

                    id: true,

                    fullName: true,

                    studentId: true,

                    email: true,

                    avatarUrl: true,

                  },

                },

              },

            },



            // ================================================

            // CURRENT COMMENT

            // ================================================



            comment: {

              select: {

                id: true,



                content: true,



                isAnonymous: true,



                authorId: true,

                postId: true,



                createdAt: true,

                updatedAt: true,



                author: {

                  select: {

                    id: true,

                    fullName: true,

                    studentId: true,

                    email: true,

                    avatarUrl: true,

                  },

                },



                post: {

                  select: {

                    id: true,

                    content: true,

                  },

                },

              },

            },



            // ================================================

            // CURRENT USER

            // ================================================



            reportedUser: {

              select: {

                id: true,



                fullName: true,

                studentId: true,

                email: true,



                role: true,



                major: true,

                className: true,



                avatarUrl: true,



                createdAt: true,

              },

            },

          },

        });



      if (!report) {

        return res

          .status(404)

          .json({

            success: false,



            message:

              "Không tìm thấy report.",

          });

      }



      return res.json({

        success: true,

        data: report,

      });

    } catch (error) {

      console.error(

        "GET ADMIN REPORT DETAIL ERROR:",

        error

      );



      return res

        .status(500)

        .json({

          success: false,



          message:

            "Không thể lấy chi tiết report.",

        });

    }

  }

);



// ============================================================

// PATCH /api/admin/reports/:id/review

//

// Body:

//

// Nhận xử lý:

// {

//   "status": "REVIEWING"

// }

//

// Hoàn tất:

// {

//   "status": "RESOLVED",

//   "adminNote": "Đã xác nhận nội dung vi phạm."

// }

//

// Hoặc:

// {

//   "status": "DISMISSED",

//   "adminNote": "Không phát hiện vi phạm."

// }

// ============================================================



router.patch(
  "/:id/review",
  adminReviewRateLimit,
  validateAdminReportReviewBody,
  async (req, res) => {

    try {

      const adminId =

        getAdminId(req);

      const auditContext =
        getAdminAuditRequestContext(
          req,
        );



      if (!adminId) {

        return res

          .status(401)

          .json({

            success: false,



            message:

              "Không xác định được quản trị viên.",

          });

      }



      const reportId =

        Number(

          req.params.id

        );



      if (

        !Number.isInteger(

          reportId

        ) ||

        reportId <= 0

      ) {

        return res

          .status(400)

          .json({

            success: false,



            message:

              "ID report không hợp lệ.",

          });

      }



      const body =

        req.body ?? {};



      const requestedStatus =

        String(

          body.status ?? ""

        )

          .trim()

          .toUpperCase();



      const adminNote =

        String(

          body.adminNote ?? ""

        ).trim();



      // ======================================================

      // CHỈ CHO PHÉP 3 STATUS QUA API NÀY

      // ======================================================



      const allowedStatuses:

        ReportStatus[] = [

          ReportStatus.REVIEWING,

          ReportStatus.RESOLVED,

          ReportStatus.DISMISSED,

        ];



      if (

        !allowedStatuses.includes(

          requestedStatus as ReportStatus

        )

      ) {

        return res

          .status(400)

          .json({

            success: false,



            message:

              "Trạng thái xử lý không hợp lệ.",

          });

      }



      if (

        adminNote.length >

        1000

      ) {

        return res

          .status(400)

          .json({

            success: false,



            message:

              "Ghi chú Admin không được vượt quá 1000 ký tự.",

          });

      }



      const report =

        await prisma.report.findUnique({

          where: {

            id: reportId,

          },



          select: {

            id: true,



            status: true,



            targetType: true,



            postId: true,



            commentId: true,



            reportedUserId: true,



            reviewedById: true,

          },

        });



      if (!report) {

        return res

          .status(404)

          .json({

            success: false,



            message:

              "Không tìm thấy report.",

          });

      }



      // ======================================================

      // REPORT ĐÃ KẾT THÚC

      // ======================================================



      if (

        report.status ===

          ReportStatus.RESOLVED ||

        report.status ===

          ReportStatus.DISMISSED

      ) {

        return res

          .status(409)

          .json({

            success: false,



            message:

              "Report này đã được xử lý hoàn tất.",

          });

      }



      // ======================================================

      // PENDING -> REVIEWING

      //

      // Admin nhận report để xử lý.

      //

      // updateMany được dùng để tránh race condition:

      // nếu 2 Admin bấm cùng lúc chỉ 1 người nhận được.

      // ======================================================



      if (

        requestedStatus ===

        ReportStatus.REVIEWING

      ) {

        // Nếu Admin này đã nhận trước đó

        if (

          report.status ===

            ReportStatus.REVIEWING &&

          report.reviewedById ===

            adminId

        ) {

          const current =

            await prisma.report.findUnique({

              where: {

                id: reportId,

              },

            });



          return res.json({

            success: true,



            message:

              "Bạn đang xử lý report này.",



            data: current,

          });

        }



        // Nếu Admin khác đang xử lý

        if (

          report.status ===

            ReportStatus.REVIEWING &&

          report.reviewedById !==

            adminId

        ) {

          return res

            .status(409)

            .json({

              success: false,



              message:

                "Report này đang được quản trị viên khác xử lý.",

            });

        }



        const updated =
          await prisma.$transaction(
            async (tx) => {
              const claimed =
                await tx.report.updateMany({
                  where: {
                    id:
                      reportId,

                    status:
                      ReportStatus.PENDING,

                    reviewedById:
                      null,
                  },

                  data: {
                    status:
                      ReportStatus.REVIEWING,

                    reviewedById:
                      adminId,

                    adminNote:
                      adminNote ||
                      null,
                  },
                });

              if (
                claimed.count !==
                1
              ) {
                throw new Error(
                  "REPORT_ALREADY_CLAIMED",
                );
              }

              await createAdminAuditLog(
                tx,
                {
                  actorAdminId:
                    adminId,

                  action:
                    AdminAuditAction.REPORT_CLAIM,

                  entityType:
                    AdminAuditEntityType.REPORT,

                  entityId:
                    reportId,

                  description:
                    `Admin #${adminId} đã nhận xử lý report #${reportId}.`,

                  metadata: {
                    previousStatus:
                      ReportStatus.PENDING,

                    newStatus:
                      ReportStatus.REVIEWING,

                    targetType:
                      report.targetType,

                    postId:
                      report.postId,

                    commentId:
                      report.commentId,

                    reportedUserId:
                      report.reportedUserId,

                    adminNote:
                      adminNote ||
                      null,
                  },

                  ...auditContext,
                },
              );

              return tx.report.findUnique({
                where: {
                  id:
                    reportId,
                },

                include: {
                  reviewedBy: {
                    select: {
                      id: true,
                      fullName: true,
                      email: true,
                    },
                  },
                },
              });
            },
          ).catch(
            (claimError) => {
              if (
                claimError instanceof
                  Error &&
                claimError.message ===
                  "REPORT_ALREADY_CLAIMED"
              ) {
                return null;
              }

              throw claimError;
            },
          );

        if (!updated) {
          return res
            .status(409)
            .json({
              success: false,

              message:
                "Report vừa được quản trị viên khác nhận xử lý.",
            });
        }

        return res.json({
          success: true,

          message:
            "Đã nhận xử lý report.",

          data:
            updated,
        });

      }



      // ======================================================

      // RESOLVED / DISMISSED

      //

      // Chỉ Admin đã claim report mới được kết thúc.

      // ======================================================



      if (

        report.status !==

        ReportStatus.REVIEWING

      ) {

        return res

          .status(409)

          .json({

            success: false,



            message:

              "Report phải được nhận xử lý trước khi hoàn tất.",

          });

      }



      if (

        report.reviewedById !==

        adminId

      ) {

        return res

          .status(403)

          .json({

            success: false,



            message:

              "Bạn không phải quản trị viên đang xử lý report này.",

          });

      }



      // Khi kết thúc moderation nên có ghi chú

      if (!adminNote) {

        return res

          .status(400)

          .json({

            success: false,



            message:

              "Vui lòng nhập ghi chú kết quả xử lý.",

          });

      }



      // ======================================================
      // FINALIZE MODERATION + AUDIT LOG
      //
      // RESOLVED:
      // - đóng Report
      // - soft delete Post / Comment
      // - ghi REPORT_RESOLVE
      // - ghi POST_SOFT_DELETE / COMMENT_SOFT_DELETE nếu có
      //
      // DISMISSED:
      // - đóng Report
      // - ghi REPORT_DISMISS
      //
      // Tất cả nằm trong cùng một Prisma transaction.
      // ======================================================

      let updated;

      try {
        updated =
          await prisma.$transaction(
            async (tx) => {
              const now =
                new Date();

              let softDeleteApplied =
                false;

              // ==============================================
              // ĐÓNG REPORT
              // ==============================================

              const completed =
                await tx.report.updateMany({
                  where: {
                    id:
                      reportId,

                    status:
                      ReportStatus.REVIEWING,

                    reviewedById:
                      adminId,
                  },

                  data: {
                    status:
                      requestedStatus as ReportStatus,

                    adminNote,

                    reviewedAt:
                      now,
                  },
                });

              if (
                completed.count !==
                1
              ) {
                throw new Error(
                  "REPORT_STATE_CHANGED",
                );
              }

              // ==============================================
              // RESOLVED -> MODERATION ACTION
              // ==============================================

              if (
                requestedStatus ===
                ReportStatus.RESOLVED
              ) {
                const deletionReason =
                  adminNote.slice(
                    0,
                    500,
                  );

                // ============================================
                // TARGET: POST
                // ============================================

                if (
                  report.targetType ===
                    ReportTargetType.POST &&
                  report.postId !== null
                ) {
                  const deletedPost =
                    await tx.post.updateMany({
                      where: {
                        id:
                          report.postId,

                        isDeleted:
                          false,
                      },

                      data: {
                        isDeleted:
                          true,

                        deletedAt:
                          now,

                        deletedById:
                          adminId,

                        deletionReason,
                      },
                    });

                  if (
                    deletedPost.count ===
                    1
                  ) {
                    softDeleteApplied =
                      true;

                    await createAdminAuditLog(
                      tx,
                      {
                        actorAdminId:
                          adminId,

                        action:
                          AdminAuditAction.POST_SOFT_DELETE,

                        entityType:
                          AdminAuditEntityType.POST,

                        entityId:
                          report.postId,

                        description:
                          `Admin #${adminId} đã ẩn bài viết #${report.postId} do report #${reportId}.`,

                        metadata: {
                          reportId,

                          targetType:
                            report.targetType,

                          deletionReason,

                          previousIsDeleted:
                            false,

                          newIsDeleted:
                            true,
                        },

                        ...auditContext,
                      },
                    );
                  }
                }

                // ============================================
                // TARGET: COMMENT
                // ============================================

                if (
                  report.targetType ===
                    ReportTargetType.COMMENT &&
                  report.commentId !== null
                ) {
                  const deletedComment =
                    await tx.comment.updateMany({
                      where: {
                        id:
                          report.commentId,

                        isDeleted:
                          false,
                      },

                      data: {
                        isDeleted:
                          true,

                        deletedAt:
                          now,

                        deletedById:
                          adminId,

                        deletionReason,
                      },
                    });

                  if (
                    deletedComment.count ===
                    1
                  ) {
                    softDeleteApplied =
                      true;

                    await createAdminAuditLog(
                      tx,
                      {
                        actorAdminId:
                          adminId,

                        action:
                          AdminAuditAction.COMMENT_SOFT_DELETE,

                        entityType:
                          AdminAuditEntityType.COMMENT,

                        entityId:
                          report.commentId,

                        description:
                          `Admin #${adminId} đã ẩn bình luận #${report.commentId} do report #${reportId}.`,

                        metadata: {
                          reportId,

                          targetType:
                            report.targetType,

                          postId:
                            report.postId,

                          deletionReason,

                          previousIsDeleted:
                            false,

                          newIsDeleted:
                            true,
                        },

                        ...auditContext,
                      },
                    );
                  }
                }

                // USER target chưa khóa tài khoản ở Part này.
              }

              // ==============================================
              // AUDIT: REPORT RESOLVE / DISMISS
              // ==============================================

              await createAdminAuditLog(
                tx,
                {
                  actorAdminId:
                    adminId,

                  action:
                    requestedStatus ===
                    ReportStatus.RESOLVED
                      ? AdminAuditAction.REPORT_RESOLVE
                      : AdminAuditAction.REPORT_DISMISS,

                  entityType:
                    AdminAuditEntityType.REPORT,

                  entityId:
                    reportId,

                  description:
                    requestedStatus ===
                    ReportStatus.RESOLVED
                      ? `Admin #${adminId} đã xác nhận report #${reportId}.`
                      : `Admin #${adminId} đã bỏ qua report #${reportId}.`,

                  metadata: {
                    previousStatus:
                      ReportStatus.REVIEWING,

                    newStatus:
                      requestedStatus,

                    targetType:
                      report.targetType,

                    postId:
                      report.postId,

                    commentId:
                      report.commentId,

                    reportedUserId:
                      report.reportedUserId,

                    adminNote,

                    softDeleteApplied,
                  },

                  ...auditContext,
                },
              );

              return tx.report.findUnique({
                where: {
                  id:
                    reportId,
                },

                include: {
                  reviewedBy: {
                    select: {
                      id: true,
                      fullName: true,
                      email: true,
                    },
                  },
                },
              });
            },
          );
      } catch (transactionError) {
        if (
          transactionError instanceof
            Error &&
          transactionError.message ===
            "REPORT_STATE_CHANGED"
        ) {
          return res
            .status(409)
            .json({
              success: false,

              message:
                "Trạng thái report đã thay đổi. Vui lòng tải lại.",
            });
        }

        throw transactionError;
      }

      return res.json({
        success: true,

        message:
          requestedStatus ===
          ReportStatus.RESOLVED
            ? "Đã xác nhận và xử lý report."
            : "Đã bỏ qua report.",

        data:
          updated,
      });

    } catch (error) {

      console.error(

        "PATCH ADMIN REPORT REVIEW ERROR:",

        error

      );



      return res

        .status(500)

        .json({

          success: false,



          message:

            "Không thể cập nhật trạng thái report.",

        });

    }

  }

);



export default router;