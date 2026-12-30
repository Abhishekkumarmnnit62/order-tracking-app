import { execFileSync } from "node:child_process";
process.env.DATABASE_URL = "file:./test.db";
process.env.APP_TODAY = "2027-01-11";
for (const [tool, ...args] of [
  ["prisma", "migrate", "deploy"],
  ["vitest", "run"],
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
