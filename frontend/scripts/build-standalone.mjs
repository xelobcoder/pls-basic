// scripts/build-standalone.mjs
import { nodeFileTrace } from "@vercel/nft";
import path from "path";
import fs from "fs";

const projectRoot = path.resolve(".");
const buildDir = path.join(projectRoot, ".next");
const outputDir = path.join(projectRoot, ".next", "standalone");

// Ensure output directory exists
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

async function buildStandalone() {
  console.log("🔍 Searching for Next.js server entry points...");

  const appDir = path.join(buildDir, "server", "app");

  // Dynamically find all server route files (instead of assuming index.js)
  const files = fs
    .readdirSync(appDir, { withFileTypes: true })
    .filter((f) => f.isFile() && f.name.endsWith(".js"))
    .map((f) => path.join(appDir, f.name));

  if (files.length === 0) {
    console.error("❌ No JS entry points found under .next/server/app/");
    console.error("Check your Next.js version or ensure the build completed successfully.");
    process.exit(1);
  }

  console.log(`✅ Found ${files.length} entry file(s):`);
  files.forEach((f) => console.log("   - " + f));

  console.log("📦 Tracing required files...");

  const { fileList } = await nodeFileTrace(files, {
    base: projectRoot,
  });

  console.log(`📁 Copying ${fileList.size} files to standalone folder...`);

  for (const file of fileList) {
    const src = path.join(projectRoot, file);
    const dest = path.join(outputDir, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }

  console.log("✅ Standalone build complete!");
}

buildStandalone().catch((err) => {
  console.error("❌ Error during standalone build:", err);
  process.exit(1);
});
