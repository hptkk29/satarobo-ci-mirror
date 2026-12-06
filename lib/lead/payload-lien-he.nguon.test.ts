// [PUB3-LP-NG] `nguon` / `ghiChu` TUỲ CHỌN của dungPayloadLienHe (PS-v3 B2): mặc định giữ NGUYÊN hành vi /lien-he; ghi đè chỉ khi truyền.
import { describe, expect, it } from "vitest";
import { leadCreateSchema } from "@/lib/validators/lead";
import { dungPayloadLienHe, type DauVaoPayloadLienHe } from "./payload-lien-he";

const goc = (them: Partial<DauVaoPayloadLienHe> = {}): DauVaoPayloadLienHe => ({
  giaTri: { hoTenCon: "Tran An", sdt: "0905123456", coSo: "Cơ sở 1 - 211 Nguyễn Hữu Thọ, Đà Nẵng", dongYCsbm: true },
  bien: "popup",
  searchParams: new URLSearchParams(),
  attribution: {},
  centerCode: "CS1",
  eventId: "hoc-thu-sata3-1700000042000-4fzzzx",
  timeOnPage: 5,
  landingPage: "http://localhost:3000/khoa-hoc/sata3",
  referrer: undefined,
  fbp: "",
  fbc: "",
  ...them,
});

describe("[PUB3-LP-NG] nguon / ghiChu tuỳ chọn", () => {
  it("[PUB3-LP-NG-a] vắng ⇒ source «lien-he» và note do dungGhiChuLienHe dựng (hành vi /lien-he)", () => {
    const b = dungPayloadLienHe(goc());
    expect(b.source).toBe("lien-he");
    expect(b.note).toContain("Đăng ký buổi học thử 1-1 miễn phí");
  });

  it("[PUB3-LP-NG-b] có ⇒ ghi đè đúng hai trường, phần còn lại không đổi; note cắt 500 ký tự; vẫn qua leadCreateSchema", () => {
    const mac = dungPayloadLienHe(goc());
    const b = dungPayloadLienHe(goc({ nguon: "sata3", ghiChu: "[ĐĂNG KÝ HỌC THỬ TỪ TRANG /khoa-hoc/sata3]\nKhóa quan tâm: Sata3" }));
    expect(b.source).toBe("sata3");
    expect(b.note).toBe("[ĐĂNG KÝ HỌC THỬ TỪ TRANG /khoa-hoc/sata3]\nKhóa quan tâm: Sata3");
    expect({ ...b, source: mac.source, note: mac.note }).toEqual(mac);
    expect(dungPayloadLienHe(goc({ ghiChu: "x".repeat(900) })).note).toHaveLength(500);
    const kq = leadCreateSchema.safeParse(JSON.parse(JSON.stringify(b)));
    expect(kq.success, kq.success ? "" : JSON.stringify(kq.error.issues.map((i) => i.path))).toBe(true);
  });
});
