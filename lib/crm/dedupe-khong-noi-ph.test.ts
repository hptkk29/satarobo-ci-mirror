// @vitest-environment node
/**
 * [FA-N2] W6b lần 2 — nhánh «không nối phụ huynh» (parentUserId rỗng) KHÔNG được tắt dedupe theo SĐT:
 * lượt chốt thứ hai của CÙNG bé phải dùng lại hồ sơ cũ, không sinh Student trùng.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({ db: {} }));

import { findExistingStudent } from "./dedupe";

type Where = { parentUserId?: string | null; parentPhone?: { in: string[] }; centerId?: string; deletedAt: null };
const kho = (ds: { id: string; name: string; dateOfBirth: Date | null; parentUserId: string | null; parentPhone: string; centerId: string }[]) => {
  const goi: Where[] = [];
  const client = {
    student: {
      findMany: async ({ where }: { where: Where }) => {
        goi.push(where);
        return ds.filter(
          (s) =>
            s.parentUserId === where.parentUserId &&
            (!where.parentPhone || where.parentPhone.in.includes(s.parentPhone)) &&
            (!where.centerId || s.centerId === where.centerId),
        );
      },
    },
  } as never;
  return { client, goi };
};
const S1 = { id: "s1", name: "Bé An", dateOfBirth: null, parentUserId: null, parentPhone: "84912345678", centerId: "c1" };

describe("[FA-N2] findExistingStudent với parentUserId rỗng (không nối phụ huynh)", () => {
  it("[FA-N2-1] vẫn dedupe theo SĐT + cơ sở + tên: hồ sơ lần chốt trước (parentUserId=null) được dùng lại, KHÔNG tạo trùng", async () => {
    const { client, goi } = kho([S1]);
    const id = await findExistingStudent({ parentUserId: "", name: "bé an", dob: null, parentPhone: "0912345678", centerId: "c1" }, client);
    expect(id).toBe("s1");
    // Chỉ chạy lớp 2 (parentUserId = null); KHÔNG truy vấn theo phụ huynh rỗng.
    expect(goi).toHaveLength(1);
    expect(goi[0]!.parentUserId).toBeNull();
  });

  it("[FA-N2-2] không khớp tên / khác cơ sở / không có SĐT ⇒ null (không gộp nhầm)", async () => {
    const { client } = kho([S1]);
    expect(await findExistingStudent({ parentUserId: "", name: "Bé Bình", dob: null, parentPhone: "0912345678", centerId: "c1" }, client)).toBeNull();
    expect(await findExistingStudent({ parentUserId: "", name: "Bé An", dob: null, parentPhone: "0912345678", centerId: "c2" }, client)).toBeNull();
    expect(await findExistingStudent({ parentUserId: "", name: "Bé An", dob: null, parentPhone: null, centerId: "c1" }, client)).toBeNull();
  });

  it("[FA-N2-3] hai hồ sơ cùng tên cùng SĐT ⇒ không đoán (null)", async () => {
    const { client } = kho([S1, { ...S1, id: "s2" }]);
    expect(await findExistingStudent({ parentUserId: "", name: "Bé An", dob: null, parentPhone: "0912345678", centerId: "c1" }, client)).toBeNull();
  });

  it("[FA-N2-4] có phụ huynh thật ⇒ vẫn chạy lớp 1 TRƯỚC (hành vi cũ nguyên)", async () => {
    const { client, goi } = kho([{ ...S1, id: "s9", parentUserId: "p1" }]);
    const id = await findExistingStudent({ parentUserId: "p1", name: "Bé An", dob: null, parentPhone: "0912345678", centerId: "c1" }, client);
    expect(id).toBe("s9");
    expect(goi[0]!.parentUserId).toBe("p1");
  });
});
