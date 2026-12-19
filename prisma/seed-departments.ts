/**
 * Seed DepartmentDef (Track Department — R6 flexibility-hardening).
 * Idempotent qua upsert theo `code`. Code khớp enum Department cũ để backfill/dual-write.
 *
 * Chạy: pnpm db:seed:departments  (hoặc gọi từ prisma/seed.ts).
 */
import { PrismaClient } from "@prisma/client";
import { PHONG_BAN_CHUAN, PHONG_BAN_NGUNG_DUNG } from "../lib/hr/chuc-danh";

const DEPARTMENTS = PHONG_BAN_CHUAN;

export async function seedDepartments(db: PrismaClient): Promise<void> {
  for (const d of DEPARTMENTS) {
    await db.departmentDef.upsert({
      where: { code: d.code },
      update: { name: d.name, displayOrder: d.displayOrder, isTeaching: d.isTeaching, isActive: true },
      create: d,
    });
  }
  // 10/12/2026: còn 6 phòng chuẩn; code cũ ẩn khỏi form (không xoá — enum Department còn trong DB).
  await db.departmentDef.updateMany({ where: { code: { in: [...PHONG_BAN_NGUNG_DUNG] } }, data: { isActive: false } });
  console.log(`✅ Seeded ${DEPARTMENTS.length} DepartmentDef`);
}

if (require.main === module) {
  const db = new PrismaClient();
  seedDepartments(db)
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => db.$disconnect());
}
