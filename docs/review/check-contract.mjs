#!/usr/bin/env node
/**
 * BrewSpace Contract & Static Review Checker
 *
 * Usage:
 *   node docs/review/check-contract.mjs --mode=static [--strict]
 *   node docs/review/check-contract.mjs --mode=live [--base-url=http://localhost:8080]
 *   node docs/review/check-contract.mjs --mode=all [--base-url=http://localhost:8080] [--strict]
 *   node docs/review/check-contract.mjs --self-test
 *
 * Zero external dependencies; uses Node.js built-in modules only.
 * Read-only on repository files.
 */

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = resolve(__dirname, "..", "..");

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const IGNORED_DIRS = new Set(["node_modules", ".git", "target", "dist", "build", ".idea", ".vscode"]);
const TEXT_EXTS = new Set([
  ".java", ".xml", ".sql", ".yml", ".yaml", ".properties",
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".css",
  ".html", ".json", ".md", ".env", ".example", ".txt"
]);

function parseArgs(argv) {
  const opts = {
    mode: "static",
    baseUrl: process.env.BREWSPACE_API_URL || "http://localhost:8080",
    strict: false,
    selfTest: false,
    help: false
  };
  for (const arg of argv) {
    if (arg === "--help" || arg === "-h") opts.help = true;
    else if (arg === "--strict") opts.strict = true;
    else if (arg === "--self-test") opts.selfTest = true;
    else if (arg.startsWith("--mode=")) opts.mode = arg.slice("--mode=".length);
    else if (arg.startsWith("--base-url=")) opts.baseUrl = arg.slice("--base-url=".length);
    else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  if (!["static", "live", "all"].includes(opts.mode)) {
    throw new Error(`Invalid --mode=${opts.mode}. Expected static | live | all`);
  }
  opts.baseUrl = opts.baseUrl.replace(/\/+$/, "");
  return opts;
}

function createReporter() {
  const entries = [];
  return {
    add(status, scope, message) {
      entries.push({ status, scope, message });
      console.log(`[${status}] (${scope}) ${message}`);
    },
    entries,
    counts() {
      const c = { PASS: 0, WARN: 0, PENDING: 0, FAIL: 0 };
      for (const e of entries) c[e.status] = (c[e.status] || 0) + 1;
      return c;
    }
  };
}

function walkFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function isPlainObject(v) {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isNonNegativeMoneyNumber(v) {
  return (
    typeof v === "number" &&
    Number.isFinite(v) &&
    v >= 0 &&
    Math.abs(Math.round(v * 100) - v * 100) < 1e-6
  );
}

export function validateProductDto(item, contextLabel) {
  const errors = [];
  if (!isPlainObject(item)) {
    return [`${contextLabel}: product must be a JSON object`];
  }
  if (typeof item.id !== "string" || !UUID_RE.test(item.id)) {
    errors.push(`${contextLabel}: id must be a UUID string, got ${JSON.stringify(item.id)}`);
  }
  if (typeof item.name !== "string" || item.name.trim().length === 0) {
    errors.push(`${contextLabel}: name must be a non-empty string, got ${JSON.stringify(item.name)}`);
  }
  if (item.description !== null && typeof item.description !== "string") {
    errors.push(`${contextLabel}: description must be string or null, got ${typeof item.description}`);
  }
  if (!isNonNegativeMoneyNumber(item.price)) {
    errors.push(`${contextLabel}: price must be a non-negative number (<= 2 decimals), got ${JSON.stringify(item.price)}`);
  }
  if (typeof item.available !== "boolean") {
    errors.push(`${contextLabel}: available must be a boolean, got ${JSON.stringify(item.available)}`);
  }
  return errors;
}

export function validateErrorBody(body, contextLabel) {
  const errors = [];
  if (!isPlainObject(body)) {
    return [`${contextLabel}: error body must be a JSON object`];
  }
  if (typeof body.code !== "string" || body.code.trim().length === 0) {
    errors.push(`${contextLabel}: error.code must be a non-empty string`);
  }
  if (typeof body.message !== "string" || body.message.trim().length === 0) {
    errors.push(`${contextLabel}: error.message must be a non-empty string`);
  }
  // Backend OpenAPI/ApiErrors uses Map<String, String> (object), while preview/drafts use [].
  // Reject missing/null/primitive; accept non-null object or array with valid string/object entries.
  if (!Array.isArray(body.fieldErrors) && !isPlainObject(body.fieldErrors)) {
    errors.push(`${contextLabel}: error.fieldErrors must be an array or object (not null/missing)`);
  } else if (isPlainObject(body.fieldErrors)) {
    for (const [k, v] of Object.entries(body.fieldErrors)) {
      if (typeof v !== "string" || v.trim().length === 0) {
        errors.push(`${contextLabel}: error.fieldErrors.${k} must be a non-empty string`);
      }
    }
  }
  if (typeof body.traceId !== "string" || body.traceId.trim().length === 0) {
    errors.push(`${contextLabel}: error.traceId must be a non-empty string`);
  }
  return errors;
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  const contentType = res.headers.get("content-type") || "";
  const raw = await res.text();
  let json = null;
  let parseError = null;
  try {
    json = raw.length > 0 ? JSON.parse(raw) : null;
  } catch (err) {
    parseError = err.message;
  }
  return { status: res.status, contentType, raw, json, parseError };
}

export async function runLiveChecks(baseUrl, rep) {
  let firstProductId = null;

  // L1: GET /api/v1/products?page=0&size=20
  const listUrl = `${baseUrl}/api/v1/products?page=0&size=20`;
  try {
    const res = await fetchJson(listUrl);
    const errs = [];
    if (res.status !== 200) errs.push(`expected HTTP 200, got ${res.status}`);
    if (!res.contentType.toLowerCase().includes("application/json")) {
      errs.push(`expected application/json Content-Type, got "${res.contentType}"`);
    }
    if (res.parseError) errs.push(`invalid JSON: ${res.parseError}`);
    else if (!isPlainObject(res.json)) errs.push("response body must be a JSON object");
    else {
      const b = res.json;
      if (!Array.isArray(b.content)) errs.push("content must be an array");
      if (!Number.isInteger(b.page) || b.page !== 0) errs.push(`page must be integer 0, got ${JSON.stringify(b.page)}`);
      if (!Number.isInteger(b.size) || b.size !== 20) errs.push(`size must be integer 20, got ${JSON.stringify(b.size)}`);
      if (!Number.isInteger(b.totalElements) || b.totalElements < 0) {
        errs.push(`totalElements must be non-negative integer, got ${JSON.stringify(b.totalElements)}`);
      }
      if (Array.isArray(b.content)) {
        if (Number.isInteger(b.totalElements) && b.totalElements < b.content.length) {
          errs.push(`totalElements (${b.totalElements}) < content.length (${b.content.length})`);
        }
        b.content.forEach((item, idx) => {
          errs.push(...validateProductDto(item, `content[${idx}]`));
        });
        if (b.content.length > 0 && isPlainObject(b.content[0]) && typeof b.content[0].id === "string") {
          firstProductId = b.content[0].id;
        }
      }
    }

    if (errs.length === 0) {
      rep.add("PASS", "live:list", `GET /api/v1/products?page=0&size=20 valid (${res.json.content.length} items, totalElements=${res.json.totalElements})`);
    } else {
      rep.add("FAIL", "live:list", errs.join("; "));
    }
  } catch (err) {
    rep.add("FAIL", "live:list", `request failed (${listUrl}): ${err.message}`);
    return;
  }

  // L2: GET /api/v1/products/{id}
  if (firstProductId) {
    const detailUrl = `${baseUrl}/api/v1/products/${encodeURIComponent(firstProductId)}`;
    try {
      const res = await fetchJson(detailUrl);
      const errs = [];
      if (res.status !== 200) errs.push(`expected HTTP 200, got ${res.status}`);
      if (!res.contentType.toLowerCase().includes("application/json")) {
        errs.push(`expected application/json Content-Type, got "${res.contentType}"`);
      }
      if (res.parseError) errs.push(`invalid JSON: ${res.parseError}`);
      else {
        errs.push(...validateProductDto(res.json, "detail"));
        if (isPlainObject(res.json) && res.json.id !== firstProductId) {
          errs.push(`expected id ${firstProductId}, got ${res.json.id}`);
        }
      }
      if (errs.length === 0) {
        rep.add("PASS", "live:detail", `GET /api/v1/products/${firstProductId} matches contract`);
      } else {
        rep.add("FAIL", "live:detail", errs.join("; "));
      }
    } catch (err) {
      rep.add("FAIL", "live:detail", `request failed (${detailUrl}): ${err.message}`);
    }
  } else {
    rep.add("WARN", "live:detail", "skipped detail 200 check because product list returned 0 items");
  }

  // L3: GET /api/v1/products/{missing-uuid} -> 404
  const missingId = "00000000-0000-4000-8000-000000000000";
  const missingUrl = `${baseUrl}/api/v1/products/${missingId}`;
  try {
    const res = await fetchJson(missingUrl);
    const errs = [];
    if (res.status !== 404) errs.push(`expected HTTP 404, got ${res.status}`);
    if (!res.contentType.toLowerCase().includes("application/json")) {
      errs.push(`expected application/json Content-Type, got "${res.contentType}"`);
    }
    if (res.parseError) errs.push(`invalid JSON: ${res.parseError}`);
    else errs.push(...validateErrorBody(res.json, "404"));

    if (errs.length === 0) {
      rep.add("PASS", "live:404", "missing product UUID returns 404 with code/message/fieldErrors/traceId");
    } else {
      rep.add("FAIL", "live:404", errs.join("; "));
    }
  } catch (err) {
    rep.add("FAIL", "live:404", `request failed (${missingUrl}): ${err.message}`);
  }

  // L4: GET /api/v1/products/not-a-uuid -> 400 or 404 with standard error JSON (never 500)
  const invalidUuidUrl = `${baseUrl}/api/v1/products/not-a-uuid`;
  try {
    const res = await fetchJson(invalidUuidUrl);
    const errs = [];
    if (res.status !== 400 && res.status !== 404) {
      errs.push(`expected HTTP 400 or 404 for malformed UUID, got ${res.status}`);
    }
    if (res.parseError) errs.push(`expected JSON error body, got parse error: ${res.parseError}`);
    else errs.push(...validateErrorBody(res.json, "invalid-uuid"));

    if (errs.length === 0) {
      rep.add("PASS", "live:invalid-uuid", `malformed UUID returns ${res.status} with standard error body`);
    } else {
      rep.add("FAIL", "live:invalid-uuid", errs.join("; "));
    }
  } catch (err) {
    rep.add("FAIL", "live:invalid-uuid", `request failed (${invalidUuidUrl}): ${err.message}`);
  }
}

export function runStaticChecks(repoRoot, rep) {
  // 1. Project plan & existing files
  const planPath = join(repoRoot, "BrewSpace-Project-Plan.md");
  if (existsSync(planPath)) {
    rep.add("PASS", "static:docs", "BrewSpace-Project-Plan.md present");
  } else {
    rep.add("FAIL", "static:docs", "BrewSpace-Project-Plan.md is missing");
  }

  // 2. Existing prototype check (read-only observation)
  const pickupTest = join(repoRoot, "prototypes", "pickup", "test.mjs");
  if (existsSync(pickupTest)) {
    const src = readFileSync(pickupTest, "utf8");
    if (src.includes('writeFileSync("sample.geojson"')) {
      rep.add("WARN", "static:prototype", "prototypes/pickup/test.mjs mutates sample.geojson on run (avoid running directly unless intended)");
    } else {
      rep.add("PASS", "static:prototype", "prototypes/pickup/test.mjs does not mutate sample.geojson");
    }
  }

  // 3. Database Optimizer deliverables
  const migrationDir = join(repoRoot, "backend", "src", "main", "resources", "db", "migration");
  const migrationPath = join(migrationDir, "V1__catalog.sql");
  const docsDbDir = join(repoRoot, "docs", "database");
  if (!existsSync(migrationPath)) {
    rep.add("PENDING", "static:database", "waiting for backend/src/main/resources/db/migration/V1__catalog.sql");
  } else {
    const sql = readFileSync(migrationPath, "utf8");
    const tableMatch = sql.match(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?products\s*\(([\s\S]*?)\)\s*;/i);
    if (!tableMatch) {
      rep.add("FAIL", "static:database", "V1__catalog.sql missing CREATE TABLE products (...) statement");
    } else {
      const body = tableMatch[1];
      const checks = [
        { name: "id uuid", re: /\bid\s+uuid\b/i },
        { name: "name varchar", re: /\bname\s+varchar\b/i },
        { name: "description text", re: /\bdescription\s+text\b/i },
        { name: "price numeric(10,2)", re: /\bprice\s+numeric\s*\(\s*10\s*,\s*2\s*\)/i },
        { name: "available boolean", re: /\bavailable\s+boolean\b/i }
      ];
      const missingCols = checks.filter((c) => !c.re.test(body)).map((c) => c.name);
      if (missingCols.length > 0) {
        rep.add("FAIL", "static:database", `V1__catalog.sql products table mismatch/missing: ${missingCols.join(", ")}`);
      } else {
        rep.add("PASS", "static:database", "V1__catalog.sql defines products(id uuid, name varchar, description text, price numeric(10,2), available boolean)");
      }
      if (/insert\s+into\s+(?:public\.)?products\b/i.test(sql)) {
        rep.add("PASS", "static:database", "V1__catalog.sql includes seed data for products");
      } else {
        rep.add("WARN", "static:database", "V1__catalog.sql has no seed INSERT INTO products");
      }
    }

    const migrations = walkFiles(migrationDir).filter((f) => f.endsWith(".sql"));
    if (migrations.length > 1) {
      const vNames = migrations.map((f) => relative(migrationDir, f)).sort();
      const v3 = join(migrationDir, "V3__inventory.sql");
      const v4 = join(migrationDir, "V4__membership_and_audit.sql");
      let okMvpGuards = true;
      if (existsSync(v3)) {
        const v3Text = readFileSync(v3, "utf8");
        if (!v3Text.includes("reserved <= on_hand") || !v3Text.includes("BEFORE UPDATE OR DELETE")) {
          okMvpGuards = false;
          rep.add("FAIL", "static:database-mvp", "V3__inventory.sql missing reserved <= on_hand or append-only ledger trigger");
        }
      }
      if (existsSync(v4)) {
        const v4Text = readFileSync(v4, "utf8");
        if (!v4Text.includes("audit_immutable")) {
          okMvpGuards = false;
          rep.add("FAIL", "static:database-mvp", "V4__membership_and_audit.sql missing audit_immutable trigger");
        }
      }
      if (okMvpGuards) {
        rep.add("PASS", "static:database-mvp", `Flyway migrations (${vNames.join(", ")}) include stock & append-only integrity guards`);
      }
    }
  }
  if (!existsSync(docsDbDir) || walkFiles(docsDbDir).length === 0) {
    rep.add("PENDING", "static:database-docs", "waiting for docs/database/ documentation");
  } else {
    rep.add("PASS", "static:database-docs", `docs/database/ present (${walkFiles(docsDbDir).length} files)`);
  }

  // 4. Backend Architect deliverables
  const pomPath = join(repoRoot, "backend", "pom.xml");
  const backendJavaDir = join(repoRoot, "backend", "src", "main", "java");
  const backendTestDir = join(repoRoot, "backend", "src", "test", "java");
  const openApiPath = join(repoRoot, "backend", "openapi.yaml");
  if (!existsSync(pomPath) || !existsSync(backendJavaDir)) {
    rep.add("PENDING", "static:backend", "waiting for backend/pom.xml and Java 21 Spring Boot sources");
  } else {
    const pom = readFileSync(pomPath, "utf8");
    if (pom.includes("21")) rep.add("PASS", "static:backend", "backend/pom.xml references Java 21");
    else rep.add("WARN", "static:backend", "backend/pom.xml does not clearly specify Java 21");

    const javaFiles = walkFiles(backendJavaDir).filter((f) => f.endsWith(".java"));
    const floatMoneyHits = [];
    let hasAdvice = false;
    for (const jf of javaFiles) {
      const content = readFileSync(jf, "utf8");
      if (/@(?:Rest)?ControllerAdvice\b/.test(content)) hasAdvice = true;
      if (/\b(?:double|float|Double|Float)\s+(?:price|total|amount|cost)\b/.test(content)) {
        floatMoneyHits.push(relative(repoRoot, jf));
      }
    }
    if (floatMoneyHits.length > 0) {
      rep.add("FAIL", "static:backend", `BRULE-002 violation (double/float used for money) in: ${floatMoneyHits.join(", ")}`);
    } else {
      rep.add("PASS", "static:backend", `checked ${javaFiles.length} Java files: no double/float money fields found`);
    }
    if (hasAdvice) rep.add("PASS", "static:backend", "found @RestControllerAdvice / @ControllerAdvice for global exception handling");
    else rep.add("WARN", "static:backend", "no @RestControllerAdvice found in backend Java sources");

    if (existsSync(backendTestDir) && walkFiles(backendTestDir).some((f) => f.endsWith(".java"))) {
      rep.add("PASS", "static:backend-tests", `backend/src/test/java present (${walkFiles(backendTestDir).filter((f) => f.endsWith(".java")).length} test files)`);
    } else {
      rep.add("WARN", "static:backend-tests", "backend/src/test/java has no Java test files");
    }

    if (existsSync(openApiPath)) {
      const oa = readFileSync(openApiPath, "utf8");
      if (oa.includes("/products") && oa.includes("traceId") && oa.includes("fieldErrors")) {
        rep.add("PASS", "static:backend-openapi", "backend/openapi.yaml documents /products and error schema");
      } else {
        rep.add("WARN", "static:backend-openapi", "backend/openapi.yaml missing expected /products or error schema fields");
      }
    } else {
      rep.add("WARN", "static:backend-openapi", "backend/openapi.yaml not found (NFR-025)");
    }
  }

  // 5. Frontend Developer deliverables
  const fePkgPath = join(repoRoot, "frontend", "package.json");
  const feSrcDir = join(repoRoot, "frontend", "src");
  if (!existsSync(fePkgPath) || !existsSync(feSrcDir)) {
    rep.add("PENDING", "static:frontend", "waiting for frontend/ React + TS + Vite + Tailwind sources");
  } else {
    const feFiles = walkFiles(join(repoRoot, "frontend"));
    const viteCfg = feFiles.find((f) => /vite\.config\.(ts|js|mjs)$/.test(f));
    if (!viteCfg) {
      rep.add("WARN", "static:frontend", "frontend/vite.config.* not found");
    } else {
      const cfgText = readFileSync(viteCfg, "utf8");
      if (cfgText.includes("8080") && cfgText.includes("proxy")) {
        rep.add("PASS", "static:frontend", `${relative(repoRoot, viteCfg)} configures proxy to localhost:8080`);
      } else {
        rep.add("FAIL", "static:frontend", `${relative(repoRoot, viteCfg)} missing proxy to localhost:8080`);
      }
    }
    const srcFiles = walkFiles(feSrcDir).filter((f) => /\.(ts|tsx|js|jsx|css)$/.test(f));
    const importsBrewCss = srcFiles.some((f) => readFileSync(f, "utf8").includes("brew.css"));
    if (importsBrewCss) {
      rep.add("PASS", "static:frontend", "frontend/src imports brew.css");
    } else {
      rep.add("FAIL", "static:frontend", "frontend/src does not import styles/brew.css");
    }
  }

  // 6. UI/UX Designer deliverables
  const brewCssPath = join(repoRoot, "frontend", "src", "styles", "brew.css");
  const docsUiDir = join(repoRoot, "docs", "ui");
  if (!existsSync(brewCssPath)) {
    rep.add("PENDING", "static:uiux", "waiting for frontend/src/styles/brew.css");
  } else {
    const css = readFileSync(brewCssPath, "utf8").toLowerCase();
    const requiredTokens = ["#3e2723", "#f8f4ed", "#65734b", "#241c18", "noto sans thai"];
    const missingTokens = requiredTokens.filter((t) => !css.includes(t));
    if (missingTokens.length === 0) {
      rep.add("PASS", "static:uiux", "frontend/src/styles/brew.css contains core BrewSpace tokens and font");
    } else {
      rep.add("WARN", "static:uiux", `brew.css missing expected tokens/font: ${missingTokens.join(", ")}`);
    }
  }
  if (!existsSync(docsUiDir) || walkFiles(docsUiDir).length === 0) {
    rep.add("PENDING", "static:uiux-docs", "waiting for docs/ui/ responsive prototype & docs");
  } else {
    rep.add("PASS", "static:uiux-docs", `docs/ui/ present (${walkFiles(docsUiDir).length} files)`);
  }

  // 7. API Tester deliverables
  const apiTestsDir = join(repoRoot, "tests", "api");
  if (!existsSync(apiTestsDir) || walkFiles(apiTestsDir).length === 0) {
    rep.add("PENDING", "static:api-tests", "waiting for tests/api/ node --test suite");
  } else {
    const testFiles = walkFiles(apiTestsDir).filter((f) => /\.(mjs|js|ts)$/.test(f));
    const usesNodeTest = testFiles.some((f) => readFileSync(f, "utf8").includes("node:test"));
    if (usesNodeTest) {
      rep.add("PASS", "static:api-tests", `tests/api/ uses node:test (${testFiles.length} test files)`);
    } else {
      rep.add("WARN", "static:api-tests", "tests/api/ present but no file references node:test");
    }
  }

  // 8. Secret hygiene scan (NFR-014)
  const secretPatterns = [
    { name: "Private key block", re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
    { name: "AWS access key", re: /\bAKIA[0-9A-Z]{16}\b/ },
    { name: "Committed .env file", fileCheck: (rel) => /(^|[\\/])\.env(\..+)?$/i.test(rel) && !rel.endsWith(".env.example") }
  ];
  const allFiles = walkFiles(repoRoot);
  const secretFindings = [];
  for (const f of allFiles) {
    if (f === __filename) continue;
    const rel = relative(repoRoot, f);
    for (const p of secretPatterns) {
      if (p.fileCheck && p.fileCheck(rel)) secretFindings.push(`${rel} (${p.name})`);
    }
    const ext = extname(f).toLowerCase();
    if (!TEXT_EXTS.has(ext) && !rel.endsWith(".env")) continue;
    const st = statSync(f);
    if (st.size > 1024 * 1024) continue;
    const text = readFileSync(f, "utf8");
    for (const p of secretPatterns) {
      if (p.re && p.re.test(text)) secretFindings.push(`${rel} (${p.name})`);
    }
  }
  if (secretFindings.length === 0) {
    rep.add("PASS", "static:secrets", `scanned ${allFiles.length} repository files: no committed secrets detected`);
  } else {
    rep.add("FAIL", "static:secrets", `potential secret(s) detected: ${secretFindings.join(", ")}`);
  }
}

async function withMockServer(handler, fn) {
  const server = http.createServer(handler);
  await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    return await fn(baseUrl);
  } finally {
    await new Promise((resolveClose) => server.close(resolveClose));
  }
}

async function runSelfTest() {
  console.log("=== Running check-contract.mjs --self-test ===");
  const sampleId = "11111111-2222-4333-8444-555555555555";
  const sampleProduct = {
    id: sampleId,
    name: "Iced Latte",
    description: "Espresso with cold milk",
    price: 85.0,
    available: true
  };

  // Case 1: Valid contract server -> expect 0 FAIL (supports object fieldErrors per OpenAPI/ApiErrors)
  await withMockServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    if (url.pathname === "/api/v1/products" && url.searchParams.get("page") === "0" && url.searchParams.get("size") === "20") {
      res.statusCode = 200;
      res.end(JSON.stringify({ content: [sampleProduct], page: 0, size: 20, totalElements: 1 }));
      return;
    }
    if (url.pathname === `/api/v1/products/${sampleId}`) {
      res.statusCode = 200;
      res.end(JSON.stringify(sampleProduct));
      return;
    }
    if (url.pathname === "/api/v1/products/not-a-uuid") {
      res.statusCode = 400;
      res.end(JSON.stringify({
        code: "INVALID_ARGUMENT",
        message: "กรุณาตรวจสอบข้อมูล",
        fieldErrors: { id: "ระบุ UUID ของสินค้าจากเมนู" },
        traceId: "22222222-3333-4444-8555-666666666666"
      }));
      return;
    }
    res.statusCode = 404;
    res.end(JSON.stringify({
      code: "PRODUCT_NOT_FOUND",
      message: "ไม่พบสินค้า",
      fieldErrors: {},
      traceId: "33333333-4444-4555-8666-777777777777"
    }));
  }, async (baseUrl) => {
    const rep = createReporter();
    await runLiveChecks(baseUrl, rep);
    const counts = rep.counts();
    assert.equal(counts.FAIL, 0, `expected 0 FAIL on valid mock, got ${counts.FAIL}`);
    assert.equal(counts.PASS, 4, `expected 4 PASS on valid mock, got ${counts.PASS}`);
  });

  // Case 2: Broken contract server -> expect all 4 checks to FAIL
  await withMockServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    res.setHeader("Content-Type", "application/json");
    if (url.pathname === "/api/v1/products") {
      res.statusCode = 200;
      res.end(JSON.stringify({
        content: [{ ...sampleProduct, price: "85.00" }], // wrong: string instead of number
        page: 0,
        size: 20,
        totalElements: 1
      }));
      return;
    }
    if (url.pathname === `/api/v1/products/${sampleId}`) {
      res.statusCode = 200;
      res.end(JSON.stringify({ ...sampleProduct, available: "yes" })); // wrong: non-boolean
      return;
    }
    if (url.pathname === "/api/v1/products/not-a-uuid") {
      res.statusCode = 500; // wrong: 500 instead of 400/404
      res.end("Internal Server Error");
      return;
    }
    res.statusCode = 404;
    res.end(JSON.stringify({ code: "NOT_FOUND", message: "missing", fieldErrors: null })); // null fieldErrors & missing traceId
  }, async (baseUrl) => {
    const rep = createReporter();
    await runLiveChecks(baseUrl, rep);
    const counts = rep.counts();
    assert.equal(counts.FAIL, 4, `expected 4 FAIL on broken mock, got ${counts.FAIL}`);
  });

  console.log("=== Self-test PASSED (valid contract accepted, 4/4 violations caught) ===");
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log([
      "BrewSpace Contract & Static Review Checker",
      "  --mode=static   Check existing repo files & report pending team deliverables (default)",
      "  --mode=live     Check live HTTP API contract against --base-url (default http://localhost:8080)",
      "  --mode=all      Run both static and live checks",
      "  --strict        Exit non-zero if any PENDING deliverable exists in static mode",
      "  --self-test     Run in-memory mock server self-test (passes valid, catches broken contracts)"
    ].join("\n"));
    return;
  }

  if (opts.selfTest) {
    await runSelfTest();
    return;
  }

  const rep = createReporter();
  if (opts.mode === "static" || opts.mode === "all") {
    runStaticChecks(REPO_ROOT, rep);
  }
  if (opts.mode === "live" || opts.mode === "all") {
    await runLiveChecks(opts.baseUrl, rep);
  }

  const counts = rep.counts();
  console.log(`\nSummary: PASS=${counts.PASS} WARN=${counts.WARN} PENDING=${counts.PENDING} FAIL=${counts.FAIL}`);
  if (counts.FAIL > 0 || (opts.strict && counts.PENDING > 0)) {
    process.exitCode = 1;
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === __filename;
if (isMain) {
  main().catch((err) => {
    console.error("Error:", err.message);
    process.exitCode = 1;
  });
}
