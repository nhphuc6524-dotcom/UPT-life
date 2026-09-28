import { Router } from "express";
import * as cheerio from "cheerio";

const router = Router();

const SOURCE_URL =
  "https://pdt.upt.edu.vn/thoikhoabieu/";

const CACHE_TIME =
  5 * 60 * 1000;

// ============================================================
// TYPES
// ============================================================

type TimetableSession = {
  day: string;
  periods: string;
  room: string;
};

type TimetableItem = {
  className: string;
  subjectName: string;
  lecturer: string;

  sessions: TimetableSession[];

  startDate: string;
  note: string;
};

type TimetablePayload = {
  source: string;
  semester: string;
  fetchedAt: string;

  count: number;

  classes: string[];

  data: TimetableItem[];
};

let cache:
  | {
      expiresAt: number;
      payload: TimetablePayload;
    }
  | null = null;

// ============================================================
// HELPERS
// ============================================================

function cleanText(
  value: string,
) {
  return String(value || "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeText(
  value: string,
) {
  return cleanText(value)
    .normalize("NFD")
    .replace(
      /[\u0300-\u036f]/g,
      "",
    )
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

// ============================================================
// FETCH WEBSITE
// ============================================================

async function fetchWebsite() {
  const controller =
    new AbortController();

  const timeout =
    setTimeout(() => {
      controller.abort();
    }, 15000);

  try {
    const response =
      await fetch(
        SOURCE_URL,
        {
          method: "GET",

          headers: {
            "User-Agent":
              "Mozilla/5.0 UPT-Life/1.0",

            Accept:
              "text/html,application/xhtml+xml",
          },

          signal:
            controller.signal,
        },
      );

    if (!response.ok) {
      throw new Error(
        `UPT trả về HTTP ${response.status}`,
      );
    }

    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

// ============================================================
// SCRAPE
// ============================================================

async function scrapeTimetable():
  Promise<TimetablePayload> {
  const html =
    await fetchWebsite();

  const $ =
    cheerio.load(html);

  let timetableTable:
    any = null;

  // ==========================================================
  // TÌM TABLE DỰA TRÊN HEADER
  // Không phụ thuộc ID/class HTML của website
  // ==========================================================

  $("table").each(
    (_index, table) => {
      if (timetableTable) {
        return;
      }

      const headers =
        $(table)
          .find("tr")
          .first()
          .find("th")
          .map(
            (_i, th) =>
              cleanText(
                $(th).text(),
              ),
          )
          .get();

      const headerText =
        headers.join("|");

      if (
        headerText.includes(
          "Lớp",
        ) &&
        headerText.includes(
          "Tên môn học",
        ) &&
        headerText.includes(
          "Giảng viên",
        )
      ) {
        timetableTable =
          table;
      }
    },
  );

  if (!timetableTable) {
    throw new Error(
      "Không tìm thấy bảng thời khóa biểu trên website UPT.",
    );
  }

  const data:
    TimetableItem[] = [];

  // ==========================================================
  // ĐỌC TOÀN BỘ ROW
  // ==========================================================

  $(timetableTable)
    .find("tbody tr")
    .each(
      (_index, row) => {
        const cells =
          $(row)
            .find("td")
            .map(
              (_i, td) =>
                cleanText(
                  $(td).text(),
                ),
            )
            .get();

        // Bảng chính phải có 11 cột
        if (
          cells.length < 11
        ) {
          return;
        }

        const [
          className,
          subjectName,
          lecturer,

          day1,
          periods1,
          room1,

          day2,
          periods2,
          room2,

          startDate,
          note,
        ] = cells;

        if (
          !className ||
          className === "Lớp"
        ) {
          return;
        }

        const sessions:
          TimetableSession[] =
          [];

        if (
          day1 ||
          periods1 ||
          room1
        ) {
          sessions.push({
            day: day1,
            periods:
              periods1,
            room: room1,
          });
        }

        if (
          day2 ||
          periods2 ||
          room2
        ) {
          sessions.push({
            day: day2,
            periods:
              periods2,
            room: room2,
          });
        }

        data.push({
          className,
          subjectName,
          lecturer,

          sessions,

          startDate,
          note,
        });
      },
    );

  if (
    data.length === 0
  ) {
    throw new Error(
      "Website UPT không trả dữ liệu thời khóa biểu.",
    );
  }

  // ==========================================================
  // CLASSES
  // ==========================================================

  const classes =
    Array.from(
      new Set(
        data.map(
          (item) =>
            item.className,
        ),
      ),
    ).sort((a, b) =>
      a.localeCompare(b),
    );

  // ==========================================================
  // SEMESTER
  // ==========================================================

  const bodyText =
    cleanText(
      $("body").text(),
    );

  const semesterMatch =
    bodyText.match(
      /Thời khóa biểu học kỳ\s*\d+\s*-\s*Năm học\s*\d{4}-\d{4}/i,
    );

  const semester =
    semesterMatch?.[0] ||
    "Thời khóa biểu UPT";

  return {
    source:
      SOURCE_URL,

    semester,

    fetchedAt:
      new Date().toISOString(),

    count:
      data.length,

    classes,

    data,
  };
}

// ============================================================
// GET /api/timetable
// ============================================================

router.get(
  "/",
  async (req, res) => {
    try {
      const forceRefresh =
        req.query.refresh ===
        "1";

      let payload:
        TimetablePayload;

      // ======================================================
      // CACHE
      // ======================================================

      if (
        !forceRefresh &&
        cache &&
        Date.now() <
          cache.expiresAt
      ) {
        payload =
          cache.payload;
      } else {
        payload =
          await scrapeTimetable();

        cache = {
          payload,

          expiresAt:
            Date.now() +
            CACHE_TIME,
        };
      }

      // ======================================================
      // FILTER
      // ======================================================

      const className =
        cleanText(
          String(
            req.query
              .className ?? "",
          ),
        );

      const query =
        normalizeText(
          String(
            req.query.q ??
              "",
          ),
        );

      let data =
        payload.data;

      if (className) {
        data =
          data.filter(
            (item) =>
              item.className ===
              className,
          );
      }

      if (query) {
        data =
          data.filter(
            (item) => {
              const text =
                normalizeText(
                  [
                    item.className,
                    item.subjectName,
                    item.lecturer,
                    item.startDate,
                    item.note,

                    ...item.sessions.flatMap(
                      (
                        session,
                      ) => [
                        session.day,
                        session.periods,
                        session.room,

                        `thứ ${session.day}`,
                        `tiết ${session.periods}`,
                        `phòng ${session.room}`,
                      ],
                    ),
                  ].join(" "),
                );

              return text.includes(
                query,
              );
            },
          );
      }

      return res.json({
        success: true,

        ...payload,

        count:
          data.length,

        data,
      });
    } catch (error) {
      console.error(
        "GET /api/timetable ERROR:",
        error,
      );

      // Nếu website UPT tạm lỗi nhưng cache cũ vẫn còn
      // thì trả cache để app vẫn hoạt động.
      if (cache) {
        return res.json({
          success: true,
          stale: true,

          ...cache.payload,
        });
      }

      return res
        .status(502)
        .json({
          success: false,

          message:
            "Không thể lấy thời khóa biểu từ website UPT.",
        });
    }
  },
);

export default router;