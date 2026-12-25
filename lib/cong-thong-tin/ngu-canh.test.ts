// [CTT-NC] Ngữ cảnh đi vào ghi chú lead: chỉ mã chung theo bộ; không tên công cụ sức khỏe, không mã lạ.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MA_CONG_CU } from "@/lib/suc-khoe/cong-cu/adapter";
import { nguCanhChoCrm } from "./ngu-canh";

describe("[CTT-NC-01] sức khỏe", () => {
  it("mọi mã kèm tên công cụ (và sổ gia đình) thu về `ket-qua`", () => {
    for (const ma of [...MA_CONG_CU, "so-gia-dinh"]) expect(nguCanhChoCrm("suc-khoe", `ket-qua-${ma}`), ma).toBe("ket-qua");
  });
  it("tự gõ thẳng tên công cụ / số đo / chuỗi lạ ⇒ bỏ hẳn", () => {
    for (const x of ["bmi", "chieu-cao", "bmi:31", "xem-ket-qua-bmi", "beo-phi", "ebook:3"]) expect(nguCanhChoCrm("suc-khoe", x), x).toBeNull();
  });
  it("đối chứng dương: mã chung và mã sẵn có của hộp cũ giữ nguyên", () => {
    for (const x of ["ket-qua", "trang-qua", "xem-ket-qua", "tai-pdf"]) expect(nguCanhChoCrm("suc-khoe", x), x).toBe(x);
  });
});

describe("[CTT-NC-02] DISC và Tủ sách", () => {
  it("mã sẵn có giữ nguyên", () => {
    expect(nguCanhChoCrm("disc", "ket-qua")).toBe("ket-qua");
    for (const x of ["sau-tro-choi", "trang-qua", "ebook:12", "cong-phu-huynh"]) expect(nguCanhChoCrm("tu-sach", x), x).toBe(x);
  });
  it("DISC không giữ gì gợi ra nhóm tính cách / tuổi của bé", () => {
    for (const x of ["nhom-D", "lop-5", "ket-qua:DI"]) expect(nguCanhChoCrm("disc", x), x).toBeNull();
  });
  it("rỗng / null ⇒ null", () => {
    expect(nguCanhChoCrm("disc", null)).toBeNull();
    expect(nguCanhChoCrm("disc", "")).toBeNull();
  });
});

describe("[CTT-NC-03] một chỗ ghi: lõi tạo lead chuẩn hoá TRƯỚC khi dựng ghi chú", () => {
  it("`taoLeadTuCong` thay `nguCanh` của phiếu ngay đầu hàm", () => {
    const s = readFileSync(resolve(process.cwd(), "lib/cong-thong-tin/tao-lead.ts"), "utf8");
    expect(s.match(/const p: PhieuLead = \{ \.\.\.phieu, nguCanh: nguCanhChoCrm\(phieu\.nguon, phieu\.nguCanh\) \};/g)).toHaveLength(1);
  });
});
