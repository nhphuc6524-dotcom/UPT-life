import * as cheerio from "cheerio";

import { prisma } from "../lib/prisma.js";

// ============================================================
// UPT SCHOOL NEWS SYNC
// Lấy tin công khai trực tiếp từ https://upt.edu.vn
// ============================================================

const UPT_BASE_URL = "https://upt.edu.vn";

const REQUEST_TIMEOUT_MS = Number(
  process.env.UPT_NEWS_TIMEOUT_MS || 12_000,
);

const MAX_ARTICLES_PER_CATEGORY = Math.max(
  1,
  Number(process.env.UPT_NEWS_PER_CATEGORY || 6),
);

const USER_AGENT =
  "UPT-Life/1.0 (+https://upt.edu.vn; student graduation project)";

type CategorySource = {
  category: string;
  url: string;
  tagColor: string;
  pathHints: string[];
};

const CATEGORY_SOURCES: CategorySource[] = [
  {
    category: "Tuyển sinh Đại học",
    url: `${UPT_BASE_URL}/chuyen-muc/tuyen-sinh-dai-hoc/`,
    tagColor: "#EF4444",
    pathHints: ["/tuyen-sinh-dai-hoc/"],
  },
  {
    category: "Thông báo",
    url: `${UPT_BASE_URL}/chuyen-muc/thong-bao/`,
    tagColor: "#2563EB",
    pathHints: ["/thong-bao/"],
  },
  {
    category: "Tin hoạt động",
    url: `${UPT_BASE_URL}/chuyen-muc/tin-hoat-dong/`,
    tagColor: "#16A34A",
    pathHints: ["/tin-hoat-dong/"],
  },
  {
    category: "Việc làm sinh viên",
    url: `${UPT_BASE_URL}/chuyen-muc/viec-lam-sinh-vien/`,
    tagColor: "#D97706",
    pathHints: ["/viec-lam-sinh-vien/"],
  },
];

type ArchiveArticle = {
  title: string;
  summary: string | null;
  sourceUrl: string;
};

type ArticleDetail = {
  title: string;
  summary: string | null;
  content: string;
  imageUrl: string | null;
  publishedAt: Date;
};

export type UptNewsSyncResult = {
  startedAt: string;
  finishedAt: string;
  categories: number;
  discovered: number;
  created: number;
  updated: number;
  failed: number;
  errors: string[];
};

let currentSync: Promise<UptNewsSyncResult> | null = null;

function cleanText(value?: string | null) {
  return (value || "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function truncate(value: string, maxLength: number) {
  const text = cleanText(value);

  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength - 1).trimEnd()}…`;
}

function toAbsoluteUrl(value?: string | null, base = UPT_BASE_URL) {
  const input = cleanText(value);

  if (!input) {
    return null;
  }

  try {
    return new URL(input, base).toString();
  } catch {
    return null;
  }
}

function isUptUrl(value: string) {
  try {
    const url = new URL(value);

    return (
      url.hostname === "upt.edu.vn" ||
      url.hostname.endsWith(".upt.edu.vn")
    );
  } catch {
    return false;
  }
}

function isArticleUrl(value: string, source: CategorySource) {
  if (!isUptUrl(value)) {
    return false;
  }

  try {
    const url = new URL(value);
    const pathname = url.pathname.toLowerCase();

    if (
      pathname.includes("/chuyen-muc/") ||
      pathname.includes("/tag/") ||
      pathname.includes("/author/") ||
      pathname.includes("/page/") ||
      pathname.includes("/wp-content/") ||
      pathname === "/" ||
      pathname.endsWith("/feed/")
    ) {
      return false;
    }

    return source.pathHints.some((hint) =>
      pathname.includes(hint.toLowerCase()),
    );
  } catch {
    return false;
  }
}

async function fetchHtml(url: string) {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": USER_AGENT,
      },
      redirect: "follow",
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`);
    }

    const contentType = response.headers.get("content-type") || "";

    if (
      !contentType.includes("text/html") &&
      !contentType.includes("application/xhtml+xml")
    ) {
      throw new Error(
        `Nội dung không phải HTML (${contentType || "unknown"})`,
      );
    }

    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

function parseDateString(value?: string | null): Date | null {
  const text = cleanText(value);

  if (!text) {
    return null;
  }

  const direct = new Date(text);

  if (!Number.isNaN(direct.getTime())) {
    return direct;
  }

  const vietnameseDate = text.match(
    /(?:ngày\s*)?(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})/i,
  );

  if (vietnameseDate) {
    const [, day, month, year] = vietnameseDate;

    const parsed = new Date(
      `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}T08:00:00+07:00`,
    );

    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }

  return null;
}

function getMetaContent(
  $: cheerio.CheerioAPI,
  selectors: string[],
) {
  for (const selector of selectors) {
    const value = cleanText($(selector).first().attr("content"));

    if (value) {
      return value;
    }
  }

  return "";
}

function extractArticleContent(
  $: cheerio.CheerioAPI,
) {
  const selectors = [
    ".entry-content",
    ".post-content",
    ".single-post-content",
    ".elementor-widget-theme-post-content",
    "article .elementor-widget-container",
    "article",
  ];

  for (const selector of selectors) {
    const root = $(selector).first();

    if (!root.length) {
      continue;
    }

    const cloned = root.clone();

    cloned
      .find(
        [
          "script",
          "style",
          "noscript",
          "nav",
          "footer",
          "form",
          ".sharedaddy",
          ".share",
          ".social-share",
          ".post-navigation",
          ".related-posts",
          ".comments-area",
          ".comment-respond",
          ".elementor-widget-social-icons",
        ].join(","),
      )
      .remove();

    const blocks: string[] = [];

    cloned.find("h2, h3, h4, p, li, blockquote").each((_index, element) => {
      const text = cleanText($(element).text());

      if (text && text.length >= 2 && !blocks.includes(text)) {
        blocks.push(text);
      }
    });

    const content = blocks.join("\n\n");

    if (content.length >= 40) {
      return truncate(content, 20_000);
    }

    const fallback = cleanText(cloned.text());

    if (fallback.length >= 40) {
      return truncate(fallback, 20_000);
    }
  }

  return "";
}

function parseArchivePage(
  html: string,
  source: CategorySource,
): ArchiveArticle[] {
  const $ = cheerio.load(html);

  const found = new Map<string, ArchiveArticle>();

  const containerSelectors = [
    "article",
    ".post",
    ".post-item",
    ".blog-post",
    ".elementor-post",
    ".blog-posts .item",
    ".archive-post",
  ];

  for (const selector of containerSelectors) {
    $(selector).each((_index, element) => {
      const container = $(element);

      const link = container
        .find(
          [
            "h1 a",
            "h2 a",
            "h3 a",
            ".entry-title a",
            ".post-title a",
            ".elementor-post__title a",
          ].join(","),
        )
        .first();

      const href = toAbsoluteUrl(link.attr("href"), source.url);

      if (!href || !isArticleUrl(href, source)) {
        return;
      }

      const title = cleanText(
        link.text() ||
          container
            .find("h1, h2, h3, .entry-title, .post-title")
            .first()
            .text(),
      );

      if (!title) {
        return;
      }

      const summary = cleanText(
        container
          .find(
            [
              ".entry-summary",
              ".post-excerpt",
              ".elementor-post__excerpt",
              ".excerpt",
              "p",
            ].join(","),
          )
          .first()
          .text(),
      );

      found.set(href, {
        title,
        summary: summary ? truncate(summary, 600) : null,
        sourceUrl: href,
      });
    });
  }

  $(
    [
      "h1 a",
      "h2 a",
      "h3 a",
      ".entry-title a",
      ".post-title a",
      ".elementor-post__title a",
    ].join(","),
  ).each((_index, element) => {
    const link = $(element);

    const href = toAbsoluteUrl(link.attr("href"), source.url);

    if (!href || !isArticleUrl(href, source) || found.has(href)) {
      return;
    }

    const title = cleanText(link.text());

    if (!title) {
      return;
    }

    const parentText = cleanText(
      link
        .closest("article, .post, .post-item, .blog-post, .elementor-post")
        .find("p")
        .first()
        .text(),
    );

    found.set(href, {
      title,
      summary: parentText ? truncate(parentText, 600) : null,
      sourceUrl: href,
    });
  });

  return [...found.values()].slice(
    0,
    MAX_ARTICLES_PER_CATEGORY,
  );
}

async function loadArticleDetail(
  item: ArchiveArticle,
): Promise<ArticleDetail> {
  if (/\.pdf(?:$|\?)/i.test(item.sourceUrl)) {
    return {
      title: item.title,
      summary: item.summary,
      content:
        item.summary ||
        "Nội dung chi tiết được Trường Đại học Phan Thiết đăng dưới dạng tài liệu PDF. Vui lòng xem nguồn chính thức.",
      imageUrl: null,
      publishedAt: new Date(),
    };
  }

  const html = await fetchHtml(item.sourceUrl);

  const $ = cheerio.load(html);

  const title =
    cleanText(
      $(
        [
          "h1.entry-title",
          "h1.post-title",
          ".entry-header h1",
          ".elementor-widget-theme-post-title h1",
          "article h1",
          "h1",
        ].join(","),
      )
        .first()
        .text(),
    ) || item.title;

  const metaDescription = getMetaContent($, [
    'meta[property="og:description"]',
    'meta[name="description"]',
    'meta[name="twitter:description"]',
  ]);

  const content = extractArticleContent($);

  let summary: string | null =
  metaDescription ||
  item.summary ||
  cleanText(
    $(
      [
        ".entry-content p",
        ".post-content p",
        ".elementor-widget-theme-post-content p",
        "article p",
      ].join(","),
    )
      .first()
      .text(),
  ) ||
  null;

summary = summary ? truncate(summary, 700) : null;

  const imageUrl = toAbsoluteUrl(
    getMetaContent($, [
      'meta[property="og:image"]',
      'meta[name="twitter:image"]',
    ]) ||
      $(
        [
          ".entry-content img",
          ".post-content img",
          ".elementor-widget-theme-post-content img",
          "article img",
        ].join(","),
      )
        .first()
        .attr("src"),
    item.sourceUrl,
  );

  const publishedRaw =
    getMetaContent($, [
      'meta[property="article:published_time"]',
      'meta[name="article:published_time"]',
      'meta[itemprop="datePublished"]',
    ]) ||
    cleanText(
      $(
        [
          "time[datetime]",
          ".entry-date",
          ".post-date",
          ".elementor-post-info__item--type-date",
        ].join(","),
      )
        .first()
        .attr("datetime") ||
        $(
          [
            "time",
            ".entry-date",
            ".post-date",
            ".elementor-post-info__item--type-date",
          ].join(","),
        )
          .first()
          .text(),
    );

  const publishedAt =
    parseDateString(publishedRaw) ||
    parseDateString(content.slice(0, 800)) ||
    new Date();

  return {
    title,
    summary,
    content:
      content ||
      summary ||
      "Bản tin chưa có nội dung văn bản. Vui lòng xem nguồn chính thức từ Trường Đại học Phan Thiết.",
    imageUrl,
    publishedAt,
  };
}

async function saveArticle(
  source: CategorySource,
  item: ArchiveArticle,
  detail: ArticleDetail,
) {
  const existing = await prisma.schoolNews.findFirst({
    where: {
      sourceUrl: item.sourceUrl,
    },
    select: {
      id: true,
    },
  });

  const data = {
    title: detail.title,
    summary: detail.summary,
    content: detail.content,
    category: source.category,
    tagColor: source.tagColor,
    imageUrl: detail.imageUrl,
    sourceUrl: item.sourceUrl,
    publishedAt: detail.publishedAt,
    isPublished: true,
  };

  if (existing) {
    await prisma.schoolNews.update({
      where: {
        id: existing.id,
      },
      data,
    });

    return "updated" as const;
  }

  await prisma.schoolNews.create({
    data,
  });

  return "created" as const;
}

async function runSync(): Promise<UptNewsSyncResult> {
  const startedAt = new Date();

  let discovered = 0;
  let created = 0;
  let updated = 0;
  let failed = 0;

  const errors: string[] = [];

  console.log("");
  console.log("==============================================");
  console.log("       UPT LIFE - SYNC SCHOOL NEWS");
  console.log("==============================================");
  console.log(`Bắt đầu: ${startedAt.toISOString()}`);

  for (const source of CATEGORY_SOURCES) {
    try {
      console.log("");
      console.log(`📰 Đồng bộ: ${source.category}`);
      console.log(`   ${source.url}`);

      const archiveHtml = await fetchHtml(source.url);

      const articles = parseArchivePage(
        archiveHtml,
        source,
      );

      discovered += articles.length;

      console.log(
        `   Tìm thấy ${articles.length} bài để kiểm tra.`,
      );

      for (const article of articles) {
        try {
          const detail = await loadArticleDetail(article);

          const action = await saveArticle(
            source,
            article,
            detail,
          );

          if (action === "created") {
            created += 1;
            console.log(`   ➕ ${detail.title}`);
          } else {
            updated += 1;
            console.log(`   ♻️ ${detail.title}`);
          }
        } catch (error) {
          failed += 1;

          const message =
            error instanceof Error
              ? error.message
              : String(error);

          const line = `${source.category} | ${article.sourceUrl} | ${message}`;

          errors.push(line);

          console.error(`   ❌ ${line}`);
        }
      }
    } catch (error) {
      failed += 1;

      const message =
        error instanceof Error
          ? error.message
          : String(error);

      const line = `${source.category} | ${source.url} | ${message}`;

      errors.push(line);

      console.error(`❌ ${line}`);
    }
  }

  const finishedAt = new Date();

  console.log("");
  console.log("----------------------------------------------");
  console.log(`Phát hiện: ${discovered}`);
  console.log(`Tạo mới:  ${created}`);
  console.log(`Cập nhật: ${updated}`);
  console.log(`Lỗi:      ${failed}`);
  console.log(`Kết thúc: ${finishedAt.toISOString()}`);
  console.log("==============================================");
  console.log("");

  return {
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    categories: CATEGORY_SOURCES.length,
    discovered,
    created,
    updated,
    failed,
    errors,
  };
}

export async function syncUptSchoolNews() {
  if (currentSync) {
    return currentSync;
  }

  currentSync = runSync();

  try {
    return await currentSync;
  } finally {
    currentSync = null;
  }
}
