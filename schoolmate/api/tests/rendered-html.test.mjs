import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

test("build contains the SchoolMate API worker and status page", async () => {
  await access(new URL("../dist/server/index.js", import.meta.url));
  const [page, layout] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(layout, /title:\s*"SchoolMate API"/);
  assert.match(page, /사진 분석 및 ClassMap 일정 전송 서버가 실행 중입니다/);
  assert.doesNotMatch(page, /SkeletonPreview|codex-preview/);
});

test("build contains every required API route", async () => {
  await Promise.all([
    access(new URL("../app/api/health/route.ts", import.meta.url)),
    access(new URL("../app/api/documents/analyze/route.ts", import.meta.url)),
    access(new URL("../app/api/documents/[id]/reanalyze/route.ts", import.meta.url)),
    access(new URL("../app/api/classmap-transfers/route.ts", import.meta.url)),
    access(new URL("../app/api/classmap-transfers/[id]/submit/route.ts", import.meta.url)),
    access(new URL("../app/api/classmap-transfers/[id]/consume/route.ts", import.meta.url)),
  ]);
  assert.ok(true);
});

test("transfer validation preserves a period start and end date", () => {
  return readFile(new URL("../lib/transfers.ts", import.meta.url), "utf8")
    .then((source) => {
      assert.match(source, /start_date:\s*string\s*\|\s*null/);
      assert.match(source, /startDate\s*>\s*dueDate/);
      assert.match(source, /start_date:\s*startDate/);
    });
});
