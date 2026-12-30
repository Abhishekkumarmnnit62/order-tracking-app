import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
const filename = "test-" + randomUUID() + ".db";
process.env.DATABASE_URL = "file:./" + filename;
process.env.APP_TODAY = "2027-01-11";
try {
  for (const [tool, ...args] of [
    ["prisma", "migrate", "deploy"],
    ["vitest", "run", "--dir", "tests"],
  ]) {
    execFileSync(
      process.execPath,
      [
        require
          .resolve(tool + "/package.json")
          .replace(
            /package\.json$/,
            tool === "prisma" ? "build/index.js" : "vitest.mjs",
          ),
        ...args,
      ],
      {
        stdio: "inherit",
      },
    );
  }
} finally {
  rmSync("prisma/" + filename, { force: true });
}
