// Đổi khoá KHÔNG được làm mất "dòng này là của con nào" (20/12/2026).
// Lưới ghim mã nguồn: thứ phải khoá là phép `orderItem.create` có mang theo danh tính đứa trẻ — một lời gọi Prisma, test thuần không chạm tới.
// Mã TRƯỚC bản vá: dòng thay thế chỉ có `enrollmentId`, không `studentId`, không `metadata` ⇒ đơn hai con đổi khoá một em là dòng mới hết biết của ai.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ma = readFileSync(resolve(process.cwd(), "lib/finance/doi-khoa-db.ts"), "utf8").replace(/\r\n/g, "\n");
const taoDong = ma.slice(ma.indexOf("const dongMoi = await tx.orderItem.create({"), ma.indexOf("// 3 · ĐỌC LẠI công nợ theo con"));

describe("[DKC] dòng đơn thay thế khi đổi khoá giữ đúng đứa trẻ", () => {
  it("[DKC-01] phần đọc lấy studentId + metadata của CHÍNH dòng cũ", () => {
    const doc = ma.slice(ma.indexOf("async function docBoiCanh"), ma.indexOf("const lopMoi = await client.class.findFirst"));
    expect(doc).toMatch(/status: true,\n\s+studentId: true,\n\s+metadata: true,/);
  });
  it("[DKC-02] dòng mới mang studentId (rơi về ghi danh cũ) và leadChildId của dòng cũ", () => {
    expect(taoDong).toMatch(/studentId: bc\.dong\.studentId \?\? bc\.dong\.enrollment\?\.studentId \?\? null,/);
    expect(taoDong).toMatch(/\.\.\.\(conLeadCu \? \{ metadata: \{ leadChildId: conLeadCu \} \} : \{\}\),/);
    expect(ma).toMatch(/const conLeadCu = docConLeadTuMetadata\(bc\.dong\.metadata\);/);
  });
});
