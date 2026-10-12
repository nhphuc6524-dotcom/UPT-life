import fs from "fs";
import path from "path";

// ============================================================
// CONFIG
// ============================================================

const ROOT = process.cwd();

const SRC_DIR = path.join(
  ROOT,
  "src",
);

const ROUTES_DIR = path.join(
  SRC_DIR,
  "routes",
);

const SERVER_FILE = path.join(
  SRC_DIR,
  "server.ts",
);

const DOCS_DIR = path.join(
  ROOT,
  "docs",
);

const OUTPUT_FILE = path.join(
  DOCS_DIR,
  "API-INVENTORY.md",
);

// ============================================================
// HELPERS
// ============================================================

function normalizeSlash(value) {
  return value.replace(
    /\\/g,
    "/",
  );
}

function walkDirectory(directory) {
  if (!fs.existsSync(directory)) {
    return [];
  }

  const result = [];

  const entries =
    fs.readdirSync(
      directory,
      {
        withFileTypes: true,
      },
    );

  for (const entry of entries) {
    const fullPath =
      path.join(
        directory,
        entry.name,
      );

    if (entry.isDirectory()) {
      result.push(
        ...walkDirectory(
          fullPath,
        ),
      );

      continue;
    }

    if (
      entry.isFile() &&
      entry.name.endsWith(".ts")
    ) {
      result.push(
        fullPath,
      );
    }
  }

  return result;
}

// ============================================================
// EXTRACT ROUTER METHODS
// ============================================================

function extractRouterRoutes(source) {
  const routes = [];

  /**
   * Hỗ trợ:
   *
   * router.get("/abc", ...)
   * router.post(
   *   "/abc",
   *   ...
   * )
   *
   * router.patch("/:id/review", ...)
   */

  const regex =
    /router\s*\.\s*(get|post|put|patch|delete)\s*\(\s*["'`]([^"'`]+)["'`]/gims;

  let match;

  while (
    (match = regex.exec(source)) !==
    null
  ) {
    routes.push({
      method:
        match[1].toUpperCase(),

      route:
        match[2],
    });
  }

  return routes;
}

// ============================================================
// READ SERVER MOUNTS
// ============================================================

function extractServerImports(source) {
  const imports =
    new Map();

  /**
   * Ví dụ:
   *
   * import authRoutes from "./routes/auth.js";
   *
   * import adminReportRoutes
   *   from "./routes/admin/reports.js";
   */

  const regex =
    /import\s+([A-Za-z0-9_]+)\s+from\s+["'](.+?)["'];?/gims;

  let match;

  while (
    (match = regex.exec(source)) !==
    null
  ) {
    const variable =
      match[1];

    const importPath =
      match[2];

    if (
      importPath.includes(
        "/routes/",
      ) ||
      importPath.startsWith(
        "./routes/",
      )
    ) {
      imports.set(
        variable,
        importPath,
      );
    }
  }

  return imports;
}

function extractServerMounts(
  source,
  imports,
) {
  const mounts = [];

  /**
   * Ví dụ:
   *
   * app.use(
   *   "/api/auth",
   *   authRoutes,
   * );
   */

  const regex =
    /app\s*\.\s*use\s*\(\s*["'`]([^"'`]+)["'`]\s*,\s*([A-Za-z0-9_]+)/gims;

  let match;

  while (
    (match = regex.exec(source)) !==
    null
  ) {
    const prefix =
      match[1];

    const variable =
      match[2];

    mounts.push({
      prefix,

      variable,

      importPath:
        imports.get(
          variable,
        ) ?? null,
    });
  }

  return mounts;
}

// ============================================================
// RESOLVE ROUTE FILE -> API PREFIX
// ============================================================

function normalizeImportPath(
  importPath,
) {
  if (!importPath) {
    return null;
  }

  let value =
    normalizeSlash(
      importPath,
    );

  value =
    value.replace(
      /^\.\//,
      "",
    );

  value =
    value.replace(
      /\.js$/,
      "",
    );

  return value;
}

function routeFileToImportPath(
  file,
) {
  const relative =
    normalizeSlash(
      path.relative(
        SRC_DIR,
        file,
      ),
    );

  return relative.replace(
    /\.ts$/,
    "",
  );
}

function findMountPrefix(
  file,
  mounts,
) {
  const fileImportPath =
    routeFileToImportPath(
      file,
    );

  for (const mount of mounts) {
    const mountImportPath =
      normalizeImportPath(
        mount.importPath,
      );

    if (!mountImportPath) {
      continue;
    }

    if (
      mountImportPath ===
      fileImportPath
    ) {
      return mount.prefix;
    }
  }

  return null;
}

// ============================================================
// BUILD FULL API PATH
// ============================================================

function joinApiPath(
  prefix,
  route,
) {
  if (!prefix) {
    return route;
  }

  if (
    route === "/" ||
    route === ""
  ) {
    return prefix;
  }

  const normalizedPrefix =
    prefix.endsWith("/")
      ? prefix.slice(
          0,
          -1,
        )
      : prefix;

  const normalizedRoute =
    route.startsWith("/")
      ? route
      : `/${route}`;

  return (
    normalizedPrefix +
    normalizedRoute
  );
}

// ============================================================
// VALIDATE SOURCE
// ============================================================

if (
  !fs.existsSync(
    SERVER_FILE,
  )
) {
  console.error("");
  console.error(
    "========================================",
  );

  console.error(
    " UPT LIFE - API INVENTORY ERROR",
  );

  console.error(
    "========================================",
  );

  console.error(
    "Không tìm thấy:",
  );

  console.error(
    SERVER_FILE,
  );

  console.error("");

  process.exit(1);
}

if (
  !fs.existsSync(
    ROUTES_DIR,
  )
) {
  console.error(
    "Không tìm thấy thư mục routes:",
  );

  console.error(
    ROUTES_DIR,
  );

  process.exit(1);
}

// ============================================================
// READ SERVER
// ============================================================

const serverSource =
  fs.readFileSync(
    SERVER_FILE,
    "utf8",
  );

const imports =
  extractServerImports(
    serverSource,
  );

const mounts =
  extractServerMounts(
    serverSource,
    imports,
  );

// ============================================================
// SCAN ROUTE FILES
// ============================================================

const routeFiles =
  walkDirectory(
    ROUTES_DIR,
  );

const endpoints = [];

for (
  const routeFile
  of routeFiles
) {
  const source =
    fs.readFileSync(
      routeFile,
      "utf8",
    );

  const routes =
    extractRouterRoutes(
      source,
    );

  const mountPrefix =
    findMountPrefix(
      routeFile,
      mounts,
    );

  const relativeFile =
    normalizeSlash(
      path.relative(
        ROOT,
        routeFile,
      ),
    );

  for (
    const route
    of routes
  ) {
    endpoints.push({
      method:
        route.method,

      endpoint:
        joinApiPath(
          mountPrefix,
          route.route,
        ),

      source:
        relativeFile,

      mounted:
        mountPrefix !==
        null,
    });
  }
}

// ============================================================
// SORT
// ============================================================

endpoints.sort(
  (a, b) => {
    const pathCompare =
      a.endpoint.localeCompare(
        b.endpoint,
      );

    if (
      pathCompare !==
      0
    ) {
      return pathCompare;
    }

    return (
      a.method.localeCompare(
        b.method,
      )
    );
  },
);

// ============================================================
// BUILD MARKDOWN
// ============================================================

const lines = [];

lines.push(
  "# UPT Life API Inventory",
);

lines.push("");

lines.push(
  `Generated: ${new Date().toISOString()}`,
);

lines.push("");

lines.push(
  "> File này được sinh tự động từ source backend.",
);

lines.push("");

lines.push(
  "> Mounted = YES nghĩa là script tìm được prefix route trong src/server.ts.",
);

lines.push("");

lines.push(
  "| # | Method | Endpoint | Source | Mounted |",
);

lines.push(
  "|---:|---|---|---|---|",
);

let index = 1;

for (
  const endpoint
  of endpoints
) {
  lines.push(
    `| ${index} | ${endpoint.method} | \`${endpoint.endpoint}\` | \`${endpoint.source}\` | ${endpoint.mounted ? "YES" : "NO"} |`,
  );

  index++;
}

lines.push("");

lines.push(
  `Total endpoints detected: **${endpoints.length}**`,
);

lines.push("");

// ============================================================
// UNMOUNTED ROUTES
// ============================================================

const unmounted =
  endpoints.filter(
    (item) =>
      !item.mounted,
  );

if (
  unmounted.length >
  0
) {
  lines.push(
    "## Warning: Unmounted routes",
  );

  lines.push("");

  lines.push(
    "Các route dưới đây chưa xác định được prefix từ `src/server.ts`:",
  );

  lines.push("");

  for (
    const item
    of unmounted
  ) {
    lines.push(
      `- ${item.method} \`${item.endpoint}\` — \`${item.source}\``,
    );
  }

  lines.push("");
}

// ============================================================
// SERVER MOUNTS
// ============================================================

lines.push(
  "## Route mounts detected",
);

lines.push("");

lines.push(
  "| Prefix | Router variable | Import |",
);

lines.push(
  "|---|---|---|",
);

for (
  const mount
  of mounts
) {
  lines.push(
    `| \`${mount.prefix}\` | \`${mount.variable}\` | \`${mount.importPath ?? "UNKNOWN"}\` |`,
  );
}

lines.push("");

// ============================================================
// WRITE FILE
// ============================================================

fs.mkdirSync(
  DOCS_DIR,
  {
    recursive: true,
  },
);

fs.writeFileSync(
  OUTPUT_FILE,
  lines.join("\n"),
  "utf8",
);

// ============================================================
// TERMINAL RESULT
// ============================================================

console.log("");

console.log(
  "========================================",
);

console.log(
  " UPT LIFE - API INVENTORY",
);

console.log(
  "========================================",
);

console.log(
  `Route files scanned: ${routeFiles.length}`,
);

console.log(
  `Route mounts detected: ${mounts.length}`,
);

console.log(
  `Detected endpoints: ${endpoints.length}`,
);

console.log(
  `Mounted endpoints: ${
    endpoints.length -
    unmounted.length
  }`,
);

console.log(
  `Unmounted endpoints: ${unmounted.length}`,
);

console.log("");

console.log(
  `Output: ${OUTPUT_FILE}`,
);

console.log(
  "========================================",
);

console.log("");

if (
  unmounted.length >
  0
) {
  console.log(
    "WARNING:",
  );

  console.log(
    "Có route Mounted = NO.",
  );

  console.log(
    "Hãy gửi API-INVENTORY.md cho ChatGPT để kiểm tra.",
  );

  console.log("");
}