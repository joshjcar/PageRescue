import { execFileSync } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

function fail(message) {
  errors.push(message);
}

async function walk(directory) {
  const entries = await readdir(directory);
  const files = [];
  for (const entry of entries) {
    if (["node_modules", ".git"].includes(entry)) continue;
    const full = path.join(directory, entry);
    const info = await stat(full);
    if (info.isDirectory()) files.push(...await walk(full));
    else files.push(full);
  }
  return files;
}

const manifestPath = path.join(root, "manifest.json");
let manifest;
try {
  manifest = JSON.parse(await readFile(manifestPath, "utf8"));
} catch (error) {
  fail(`manifest.json is invalid: ${error.message}`);
}

if (manifest) {
  if (manifest.manifest_version !== 3) fail("manifest_version must be 3.");
  if (!/^\d+\.\d+\.\d+(\.\d+)?$/.test(manifest.version || "")) fail("Manifest version is invalid.");
  if (manifest.permissions?.includes("bookmarks")) fail("Bookmarks must remain optional.");
  if (!manifest.optional_permissions?.includes("bookmarks")) fail("Optional bookmarks permission is missing.");
  if (!manifest.background?.service_worker) fail("A Manifest V3 service worker is required.");
  if (!manifest.host_permissions?.includes("http://*/*") || !manifest.host_permissions?.includes("https://*/*")) {
    fail("HTTP and HTTPS host permissions are required for top-level failure detection.");
  }

  const referencedPaths = [
    manifest.background.service_worker,
    manifest.action?.default_popup,
    manifest.options_page,
    ...Object.values(manifest.icons || {}),
    ...Object.values(manifest.action?.default_icon || {})
  ].filter(Boolean);

  for (const relative of referencedPaths) {
    try {
      await stat(path.join(root, relative));
    } catch {
      fail(`Manifest references a missing file: ${relative}`);
    }
  }
}

const files = await walk(root);
for (const file of files) {
  const relative = path.relative(root, file);
  const extension = path.extname(file).toLowerCase();

  if (extension === ".js" || extension === ".mjs") {
    try {
      execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
    } catch (error) {
      fail(`JavaScript syntax error in ${relative}: ${error.stderr?.toString() || error.message}`);
    }
  }

  if ([".js", ".mjs", ".html"].includes(extension)) {
    const content = await readFile(file, "utf8");
    if (/\beval\s*\(|new\s+Function\s*\(/.test(content)) fail(`Remote-code-risk pattern found in ${relative}.`);
    if (/<script[^>]+src=["']https?:\/\//i.test(content)) fail(`Remote script found in ${relative}.`);
    if (/\son[a-z]+\s*=/i.test(content)) fail(`Inline event handler found in ${relative}.`);
  }
}

if (errors.length) {
  console.error("Validation failed:\n" + errors.map((error) => `- ${error}`).join("\n"));
  process.exit(1);
}

console.log(`Validation passed: ${files.length} files checked.`);
