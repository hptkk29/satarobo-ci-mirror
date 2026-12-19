/**
 * [DISC-R16-*] BỘ 16 CÂU mỗi người (cờ `DISC_BO_DE_16_ENABLED`, Owner 19/12/2026: «44–48 câu quá nhiều, mỗi thành viên khoảng 15–18 câu»).
 *
 * Ghim: (01) đúng danh sách câu giữ của từng bộ + khuôn 3 thuận + 1 đảo mỗi trục + luật thứ tự; (02) cờ đổi bộ đề phát ra và phiên bản;
 * (03) máy chủ chấm cả bài đầy đủ lẫn bài 16 câu BẤT KỂ cờ (bài đang làm dở lúc bật/tắt không mất), điểm bộ 16 = engine gốc chấm trên đúng
 * 16 câu đó, còn bài thiếu/lai thì từ chối; (04) ước lượng phút co theo số câu thật.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { napBoDe } from "@/lib/disc/engine-goc/modules/core/bo-de/nap";
import { cham as chamGoc } from "@/lib/disc/engine-goc/modules/report/cham";
import { PHIEN_BAN_BO_DE } from "@/lib/disc/engine-goc/config/disc-cau-hoi";
import { phutMotLuot, phutTheoPhan } from "@/lib/disc/ket-qua-cong-khai/cham";
import { cauRutGon, engineThat, HAU_TO_RUT_GON } from "./engine-that";

const NAM_NAY = 2026;
afterEach(() => vi.unstubAllEnvs());

const BO = ["MN", "TH", "THCS", "PH"] as const;
const GIU: Record<(typeof BO)[number], string> = {
  MN: "D1 D2 D3 D5 I1 I2 I3 I5 S1 S2 S3 S5 C1 C2 C3 C5",
  TH: "D1 D2 D3 D5 I1 I2 I3 I5 S1 S2 S3 S5 C1 C2 C3 C5",
  THCS: "D1 D2 D3 D6 I1 I2 I3 I6 S1 S2 S3 S6 C1 C2 C3 C6",
  PH: "D1 D2 D3 D6 I1 I2 I3 I6 S1 S2 S3 S6 C1 C2 C3 C6",
};

/** Trả lời đủ một tập câu, giá trị so le để không «phẳng» (HL-1) và không một cột (HL-2). */
function traLoi(ma: string[], mucToiDa: number): Record<string, number> {
  return Object.fromEntries(ma.map((m, i) => [m, (i % mucToiDa) + 1]));
}

describe("[DISC-R16-01] luật chọn câu", () => {
  it.each(BO)("%s — đúng 16 câu đã ghim, 3 thuận + 1 đảo mỗi trục, câu đầu thuận, không hai câu đảo liền nhau", (ma) => {
    const goc = napBoDe(ma);
    const giu = cauRutGon(ma);
    expect([...giu].map((m) => m.replace(`${ma}-`, "")).sort()).toEqual(GIU[ma].split(" ").sort());
    const theoThuTu = goc.cau.filter((c) => giu.has(c.ma));
    for (const t of ["D", "I", "S", "C"]) {
      const cua = theoThuTu.filter((c) => c.truc === t);
      expect(cua.filter((c) => !c.dao), `${ma} trục ${t} thuận`).toHaveLength(3);
      expect(cua.filter((c) => c.dao), `${ma} trục ${t} đảo`).toHaveLength(1);
    }
    expect(theoThuTu[0]!.dao).toBe(false);
    expect(theoThuTu.some((c, i) => i > 0 && c.dao && theoThuTu[i - 1]!.dao)).toBe(false);
  });
  it("bộ QS (đã 16 câu) giữ nguyên", () => {
    expect(cauRutGon("QS").size).toBe(napBoDe("QS").cau.length);
  });
});

describe("[DISC-R16-02] cờ đổi bộ đề phát ra", () => {
  const boCon = (bac: string) => engineThat.chonBoDe({ vai: "HS", bacHoc: bac, namNay: NAM_NAY })!;
  it("TẮT ⇒ bộ đầy đủ 20/24 câu, phiên bản gốc", () => {
    vi.stubEnv("DISC_BO_DE_16_ENABLED", "");
    const ph = engineThat.chonBoDe({ vai: "PH", namNay: NAM_NAY })!;
    expect(ph.cauHoi).toHaveLength(24);
    expect(ph.phienBan).toBe(PHIEN_BAN_BO_DE);
    expect(boCon("2").cauHoi).toHaveLength(20);
    expect(boCon("7").cauHoi).toHaveLength(24);
  });
  it("BẬT ⇒ mọi bộ 16 câu, đúng thứ tự gốc, phiên bản `-r16`, không lộ trục/đảo", () => {
    vi.stubEnv("DISC_BO_DE_16_ENABLED", "true");
    for (const bo of [engineThat.chonBoDe({ vai: "PH", namNay: NAM_NAY })!, boCon("MN"), boCon("4"), boCon("7")]) {
      expect(bo.cauHoi, bo.ma).toHaveLength(16);
      expect(bo.phienBan).toBe(`${PHIEN_BAN_BO_DE}${HAU_TO_RUT_GON}`);
      const thuTuGoc = napBoDe(bo.ma as "PH").cau.map((c) => c.ma).filter((m) => cauRutGon(bo.ma as "PH").has(m));
      expect(bo.cauHoi.map((c) => c.id)).toEqual(thuTuGoc);
      for (const c of bo.cauHoi) expect(Object.keys(c).sort()).toEqual(["id", "noiDung"]);
    }
  });
  it('"TRUE" / "1" không bật', () => {
    for (const v of ["TRUE", "1"]) {
      vi.stubEnv("DISC_BO_DE_16_ENABLED", v);
      expect(engineThat.chonBoDe({ vai: "PH", namNay: NAM_NAY })!.cauHoi).toHaveLength(24);
    }
  });
});

describe("[DISC-R16-03] chấm cả hai dạng, bất kể cờ", () => {
  it.each([
    ["", "PH"],
    ["true", "PH"],
    ["", "THCS"],
    ["true", "MN"],
  ] as const)("cờ=%j · %s", (co, ma) => {
    vi.stubEnv("DISC_BO_DE_16_ENABLED", co);
    const goc = napBoDe(ma);
    const giu = cauRutGon(ma);
    const maDay = goc.cau.map((c) => c.ma);
    const ma16 = maDay.filter((m) => giu.has(m));

    const day = engineThat.cham(ma, traLoi(maDay, goc.mucToiDa));
    expect(day.ok && day.ketQua.phienBanBoDe).toBe(PHIEN_BAN_BO_DE);

    const tl16 = traLoi(ma16, goc.mucToiDa);
    const r16 = engineThat.cham(ma, tl16);
    expect(r16.ok && r16.ketQua.phienBanBoDe).toBe(`${PHIEN_BAN_BO_DE}${HAU_TO_RUT_GON}`);
    const mong = chamGoc({ ...goc, cau: goc.cau.filter((c) => giu.has(c.ma)) }, tl16, null);
    expect(r16.ok && r16.ketQua.diem).toEqual(mong.hopLe ? { D: mong.diem.D, I: mong.diem.I, S: mong.diem.S, C: mong.diem.C } : null);

    // thiếu một câu của bộ 16 ⇒ từ chối
    const thieu = { ...tl16 };
    delete thieu[ma16[3]!];
    expect(engineThat.cham(ma, thieu)).toEqual({ ok: false, lyDo: "THIEU_CAU_TRA_LOI" });
    // bộ 16 + một câu ngoài bộ 16 (không đủ bộ đầy đủ) ⇒ lai, từ chối
    const ngoai = maDay.find((m) => !giu.has(m))!;
    expect(engineThat.cham(ma, { ...tl16, [ngoai]: 2 })).toEqual({ ok: false, lyDo: "THIEU_CAU_TRA_LOI" });
  });
});

describe("[DISC-R16-04] ước lượng phút co theo số câu thật", () => {
  const con = ["MN", "TH", "THCS", "THCS"];
  it("không truyền số câu ⇒ bảng gốc (11–16)", () => {
    expect(phutMotLuot(con)).toBe("11–16");
  });
  it("bộ 16 câu ⇒ co theo tỉ lệ, làm tròn ra ngoài", () => {
    const so = { PH: 16, MN: 16, TH: 16, THCS: 16 };
    expect(phutTheoPhan(con, so)).toEqual({ baMe: "4–6", con: "4–6" });
    expect(phutMotLuot(con, so)).toBe("8–12");
  });
});
