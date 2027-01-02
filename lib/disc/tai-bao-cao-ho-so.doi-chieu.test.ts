// @vitest-environment node
/**
 * [DISC-HSB-DC-*] ĐỐI CHIẾU: hồ sơ dựng lại từ điểm ĐÃ LƯU (trang `/disc/xem/<token>`) phải trùng khít màn kết quả người dùng thấy lúc làm bài
 * (`chamCongKhai` trên câu trả lời thô, engine THẬT). Khác biệt DUY NHẤT được phép: `canhBao` (không được lưu — xem ghi chú ở `tai-bao-cao-ho-so.ts`).
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { boDeChoKhach, type BoDeChoKhach } from "./engine";
import { engineThat } from "./engine-that";
import { chamCongKhai } from "./ket-qua-cong-khai/cham";
import type { KetQuaMotNguoi } from "./ket-qua-cong-khai/kieu";
import { dungKetQuaCongKhaiTuBai } from "./tai-bao-cao-ho-so";

const NAM = 2026;
const NAM_SINH_CON = 2016;
const boPH = boDeChoKhach(engineThat, { vai: "PH", namSinh: NAM - 35, namNay: NAM }) as BoDeChoKhach;
const boHS = boDeChoKhach(engineThat, { vai: "HS", bacHoc: "5", namSinh: NAM_SINH_CON, namNay: NAM }) as BoDeChoKhach;

function traLoi(bo: BoDeChoKhach, hat: number) {
  let x = hat * 2654435761;
  const muc = (bo.thang ?? []).map((m) => m.gia);
  return Object.fromEntries(
    bo.cauHoi.map((c) => {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      return [c.id, muc[(x >>> 16) % muc.length]!];
    }),
  );
}

const boCanhBao = (k: KetQuaMotNguoi) => (k.ok ? { ...k, canhBao: [] as string[] } : k);

describe("[DISC-HSB-DC-01] hồ sơ dựng lại == màn kết quả lúc làm bài (mọi chữ diễn giải, mọi số)", () => {
  const hat = Array.from({ length: 40 }, (_, i) => i + 1);
  it.each(hat)("hạt giống %i: ba/mẹ + con + ghép đôi giống hệt (trừ canhBao)", (h) => {
    const traPH = traLoi(boPH, h * 3 + 1);
    const traHS = traLoi(boHS, h * 7 + 2);
    const thang = chamCongKhai({ con: { namSinh: NAM_SINH_CON, bacHoc: "5" }, bai: { phuHuynh: { maBoDe: boPH.ma, traLoi: traPH }, hocSinh: { maBoDe: boHS.ma, traLoi: traHS } } }, engineThat, NAM);
    if (!thang.ok) return; // bài bị từ chối ở lúc làm bài thì không bao giờ được lưu ⇒ không có hồ sơ để đối chiếu
    const rPH = engineThat.cham(boPH.ma, traPH);
    const rHS = engineThat.cham(boHS.ma, traHS);
    if (!rPH.ok || !rHS.ok) return; // TRA_LOI_PHANG: không lưu
    const luu = (r: typeof rPH & { ok: true }) => ({ diem: r.ketQua.diem, maBoDe: r.ketQua.maBoDe, phienBanBoDe: r.ketQua.phienBanBoDe });
    const dung = dungKetQuaCongKhaiTuBai({
      createdAt: new Date(`${NAM}-12-02T03:00:00Z`),
      subjects: [
        { role: "PARENT", fullName: null, birthYear: null, grade: null, observedByAdult: false, result: luu(rPH) },
        // Có birthYear thật như bài cũ ⇒ tuổi cho lứa diễn giải giống lúc chấm.
        { role: "STUDENT", fullName: null, birthYear: NAM_SINH_CON, grade: "5", observedByAdult: false, result: luu(rHS) },
      ],
    });
    expect(dung).not.toBeNull();
    expect(dung!.nhom).toEqual(thang.ketQua.nhom);
    expect(dung!.phuHuynh).toEqual(boCanhBao(thang.ketQua.phuHuynh));
    expect(dung!.hocSinh).toEqual(boCanhBao(thang.ketQua.hocSinh));
    expect(dung!.ghepDoi).toEqual(thang.ketQua.ghepDoi);
  });
  it("đã có đủ ca có kết quả hợp lệ để phép đối chiếu có nghĩa (không âm thầm bỏ qua hết)", () => {
    let hopLe = 0;
    for (const h of hat) {
      const r = engineThat.cham(boHS.ma, traLoi(boHS, h * 7 + 2));
      if (r.ok) hopLe++;
    }
    expect(hopLe).toBeGreaterThan(10);
  });
});

describe("[DISC-HSB-DC-02] luồng MỚI (không năm sinh): hồ sơ dựng lại từ LỚP == màn kết quả lúc làm bài, đủ 13 bậc học", () => {
  const LOP = ["MN", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];
  it.each(LOP)("lớp %s: ba/mẹ + con + ghép đôi giống hệt (trừ canhBao); lứa chữ lấy từ lớp, không tuổi giả", (lop) => {
    const boCon = boDeChoKhach(engineThat, { vai: "HS", bacHoc: lop, namNay: NAM }) as BoDeChoKhach;
    let soCaSoSanh = 0;
    for (let h = 1; h <= 12; h++) {
      const traPH = traLoi(boPH, h * 5 + 3);
      const traHS = traLoi(boCon, h * 11 + 1);
      const thang = chamCongKhai({ con: { bacHoc: lop }, bai: { phuHuynh: { maBoDe: boPH.ma, traLoi: traPH }, hocSinh: { maBoDe: boCon.ma, traLoi: traHS } } }, engineThat, NAM);
      const rPH = engineThat.cham(boPH.ma, traPH);
      const rHS = engineThat.cham(boCon.ma, traHS);
      if (!thang.ok || !rPH.ok || !rHS.ok) continue;
      const luu = (r: typeof rPH & { ok: true }) => ({ diem: r.ketQua.diem, maBoDe: r.ketQua.maBoDe, phienBanBoDe: r.ketQua.phienBanBoDe });
      const dung = dungKetQuaCongKhaiTuBai({
        createdAt: new Date(`${NAM}-12-02T03:00:00Z`),
        subjects: [
          { role: "PARENT", fullName: null, birthYear: null, grade: null, observedByAdult: false, result: luu(rPH) },
          { role: "STUDENT", fullName: null, birthYear: null, grade: lop, observedByAdult: false, result: luu(rHS) },
        ],
      });
      expect(dung).not.toBeNull();
      expect(dung!.phuHuynh).toEqual(boCanhBao(thang.ketQua.phuHuynh));
      expect(dung!.hocSinh).toEqual(boCanhBao(thang.ketQua.hocSinh));
      expect(dung!.ghepDoi).toEqual(thang.ketQua.ghepDoi);
      soCaSoSanh++;
    }
    expect(soCaSoSanh).toBeGreaterThan(3); // phép đối chiếu có nghĩa: không âm thầm bỏ qua hết
  });
});
