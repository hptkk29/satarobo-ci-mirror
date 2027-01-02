import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { GHI_CHU_PHAN_CONG, maLuoiTuTruc, quyetDinhDongBo } from "@/lib/parttime/dong-bo-luoi-ca";

describe("[DBL-LC] Phân công ghi ngược lưới ca", () => {
  it("[DBL-LC-01] ghép ca trực thành mã lưới theo thứ tự S, C, T", () => {
    expect(maLuoiTuTruc(["C", "S"])).toBe("SC");
    expect(maLuoiTuTruc(["T", "C"])).toBe("CT");
    expect(maLuoiTuTruc(["T", "S", "C"])).toBe("SCT");
    expect(maLuoiTuTruc(["C"])).toBe("C");
    expect(maLuoiTuTruc(["ZZ"])).toBeNull();
    expect(maLuoiTuTruc([])).toBeNull();
  });

  it("[DBL-LC-02] ô nghỉ/đổi ca do đơn đã duyệt KHÔNG bị đụng", () => {
    for (const source of ["LEAVE", "SWAP"]) {
      expect(quyetDinhDongBo(["S"], { source, templateCode: "P", note: null }).loai).toBe("BO_QUA");
    }
  });

  it("[DBL-LC-03] ô ngoài họ ca dạy (HC, LD, X) KHÔNG bị đè, kể cả khi có trực", () => {
    for (const templateCode of ["HC", "LD", "X"]) {
      expect(quyetDinhDongBo(["S", "C"], { source: "IMPORT", templateCode, note: null }).loai).toBe("BO_QUA");
    }
  });

  it("[DBL-LC-04] ô Excel cũ cùng họ ca thì bị thay bằng ca theo Phân công; chưa có ô thì tạo", () => {
    expect(quyetDinhDongBo(["S", "C"], { source: "IMPORT", templateCode: "C", note: null })).toEqual({ loai: "GHI", code: "SC" });
    expect(quyetDinhDongBo(["S"], null)).toEqual({ loai: "GHI", code: "S" });
  });

  it("[DBL-LC-05] hết trực: CHỈ ô do Phân công ghi mới bị xoá; ô của người khác giữ", () => {
    expect(quyetDinhDongBo([], { source: "MANUAL", templateCode: "SC", note: GHI_CHU_PHAN_CONG })).toEqual({ loai: "XOA" });
    expect(quyetDinhDongBo([], { source: "IMPORT", templateCode: "C", note: null }).loai).toBe("BO_QUA");
    expect(quyetDinhDongBo([], null).loai).toBe("BO_QUA");
  });

  it("[DBL-LC-06] ô HC do Phân công ghi trước đó vẫn đổi được khi trực đổi", () => {
    expect(quyetDinhDongBo(["T"], { source: "MANUAL", templateCode: "SC", note: GHI_CHU_PHAN_CONG })).toEqual({ loai: "GHI", code: "T" });
  });
});

describe("[DBL-LW] dây nối: giao/huỷ trực phải gọi đồng bộ lưới (lời gọi, không phải import)", () => {
  const src = readFileSync(resolve(process.cwd(), "lib/parttime/truc-van-hanh-db.ts"), "utf8")
    .replace(/\/\/.*$/gm, "");
  it("[DBL-LW-01] giaoTruc và huyTruc đều gọi dongBoLuoiTuTruc( — đúng 2 lời gọi", () => {
    expect(src.match(/dongBoLuoiTuTruc\(/g)?.length).toBe(2);
  });
});

describe("[DBL-LF] mọi câu tra «có ô ca không» phải bỏ ô ghi ngược Theo Phân công", () => {
  const DS = [
    "lib/cham-cong/cham-ngoai-db.ts",
    "lib/cham-cong/timelog.ts",
    "lib/cham-cong/recompute.ts",
    "lib/cham-cong/bang-cong-thang-db.ts",
    "lib/parttime/ngu-canh-cham-cong-db.ts",
    "lib/parttime/chay-bong-db.ts",
  ];
  for (const f of DS) {
    it(`[DBL-LF] ${f} gắn ...LOAI_O_THEO_PHAN_CONG vào câu tra ô ca`, () => {
      const src = readFileSync(resolve(process.cwd(), f), "utf8").replace(/\/\/.*$/gm, "");
      expect(src.match(/\.\.\.LOAI_O_THEO_PHAN_CONG/g)?.length ?? 0).toBeGreaterThanOrEqual(1);
    });
  }
});
