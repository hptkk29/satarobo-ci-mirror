"use client";

/**
 * HF6 W1 — «Thẻ Robot» và «Hình nền + sticker» của bộ quà DISC TRONG kho quà Cổng PH: XEM + TẢI.
 * Dùng lại LƯỚI thuần của Public Site (`LuoiTheRobot` / `LuoiHinhNen`) và chỉ thêm nút tải.
 *
 * QUYỀN: nhận `duongTaiGoc` từ `quyen` của hợp đồng W5 (`lib/portal/kho-qua/hop-dong.ts`). `null` ⇒ người xem không có quyền tải ⇒ CHỈ lưới xem, không nút.
 * Cổng thật nằm ở route `GET /api/portal/qua-tang/tai/disc/<mon>/<tep>` (auth + PARENT + quyền bộ + whitelist): mọi byte nguyên liệu (ảnh Robot,
 * sticker) đều lấy qua route đó, nên nút hiện ra mà quyền đã mất thì tải báo lỗi thật, không im lặng.
 *
 * Thẻ/hình nền vẽ canvas Ở TRÌNH DUYỆT (không có điểm/tuổi của con). Tên gọi trên thẻ chỉ nằm trong ô nhập, không lưu, không gửi đi.
 */
import { useRef, useState } from "react";
import { useKeoToiLoi } from "@/components/public/goc-gia-dinh/keo-toi-loi";
import { LuoiHinhNen } from "@/components/public/goc-gia-dinh/qua/disc/hinh-nen";
import { LuoiTheRobot, type TenRobot } from "@/components/public/goc-gia-dinh/qua/disc/the-suu-tam";
import { LOP_GGD2 } from "@/components/public/goc-gia-dinh/v2/phong";
import { MAU_NHOM, THONG_DIEP_THE } from "@/lib/goc-gia-dinh/qua/disc-noi-dung";
import { tenTaiDisc, tepRobot } from "@/lib/goc-gia-dinh/qua/disc-tai";
import { CO_NEN, CO_THE, veHinhNen, veThe, type DuLieuThe } from "@/lib/goc-gia-dinh/qua/disc-ve";
import { duongTaiKho } from "@/lib/portal/kho-qua/hop-dong";
import { taiTepTuRoute, taiVe, veRaPng } from "./tai-anh";

export const LOI_KHONG_TAI_DUOC = "Chưa tải được tệp này. Ba mẹ thử lại sau ít phút; nếu vẫn lỗi, mở Cổng phụ huynh bằng Chrome hoặc Safari.";
export const CHU_STICKER_CONG = "Mười hai sticker chính thức, tải từng tệp ảnh WebP. Đây là bản cỡ nhỏ: hợp để gửi trong tin nhắn hay dán vào tài liệu, in to sẽ mờ.";

export function duLieuThe(r: TenRobot, tenGoi?: string): DuLieuThe {
  return { nhanVat: r.nhanVat, thongDiep: THONG_DIEP_THE[r.ma], mau: MAU_NHOM[r.ma], ...(tenGoi?.trim() ? { tenGoi: tenGoi.trim() } : {}) };
}

function useBaoLoi() {
  const [loi, setLoi] = useState("");
  const o = useRef<HTMLParagraphElement>(null);
  const keo = useKeoToiLoi(() => o.current);
  return {
    loi,
    o,
    xoa: () => setLoi(""),
    bao: (chu: string) => {
      setLoi(chu);
      keo();
    },
  };
}

function KhoiLoi({ b }: { b: ReturnType<typeof useBaoLoi> }) {
  return b.loi ? (
    <p ref={b.o} className={`${LOP_GGD2} g2-bao g2-bao--loi`} role="alert" data-testid="disc-tai-loi">
      {b.loi}
    </p>
  ) : null;
}

export function TheSuuTamTaiDuoc({ robot, duongTaiGoc }: { robot: readonly TenRobot[]; duongTaiGoc: string | null }) {
  const [ten, setTen] = useState("");
  const b = useBaoLoi();
  if (!duongTaiGoc) {
    return (
      <div data-testid="disc-the-suu-tam">
        <LuoiTheRobot robot={robot} />
      </div>
    );
  }
  const tai = async (r: TenRobot, tenGoi?: string) => {
    b.xoa();
    try {
      const d = duLieuThe(r, tenGoi);
      const png = await veRaPng(CO_THE, duongTaiKho(duongTaiGoc, tepRobot(r.ma)), (but, anh, font, logo) => veThe(but, anh, d, font, logo));
      taiVe(png, `the-robot-${r.ma.toLowerCase()}.png`, "the-suu-tam");
    } catch {
      b.bao(LOI_KHONG_TAI_DUOC);
    }
  };
  return (
    <div data-testid="disc-the-suu-tam">
      <div className={`${LOP_GGD2} g2-truong dv2-o-ten`}>
        <label className="g2-nhan" htmlFor="dv2-ten-the">
          Tên gọi trên thẻ (không bắt buộc, không lưu, không gửi đi)
        </label>
        <input id="dv2-ten-the" className="g2-o" maxLength={24} autoComplete="off" value={ten} onChange={(e) => setTen(e.target.value)} />
      </div>
      <KhoiLoi b={b} />
      <LuoiTheRobot
        robot={robot}
        nutCuaRobot={(r) => (
          <div className={`${LOP_GGD2} dv2-qua-nut`}>
            <button type="button" className="g2-nut g2-nut--cta" onClick={() => tai(r)} data-testid={`disc-the-chia-se-${r.ma}`}>
              Tải thẻ để chia sẻ (không tên)
            </button>
            {ten.trim() ? (
              <button type="button" className="g2-nut g2-nut--vien" onClick={() => tai(r, ten)} data-testid={`disc-the-co-ten-${r.ma}`}>
                Tải thẻ có tên, giữ trong nhà
              </button>
            ) : null}
          </div>
        )}
      />
    </div>
  );
}

export function HinhNenTaiDuoc({ robot, duongTaiGoc }: { robot: readonly TenRobot[]; duongTaiGoc: string | null }) {
  const b = useBaoLoi();
  if (!duongTaiGoc) {
    return (
      <div data-testid="disc-hinh-nen">
        <LuoiHinhNen robot={robot} />
      </div>
    );
  }
  const taiNen = async (r: TenRobot) => {
    b.xoa();
    try {
      const png = await veRaPng(CO_NEN, duongTaiKho(duongTaiGoc, tepRobot(r.ma)), (but, anh, font, logo) =>
        veHinhNen(but, anh, { thongDiep: THONG_DIEP_THE[r.ma], mau: MAU_NHOM[r.ma] }, font, logo),
      );
      taiVe(png, `hinh-nen-robot-${r.ma.toLowerCase()}.png`, "hinh-nen");
    } catch {
      b.bao(LOI_KHONG_TAI_DUOC);
    }
  };
  const taiSticker = async (tep: string) => {
    b.xoa();
    try {
      await taiTepTuRoute(duongTaiKho(duongTaiGoc, tep), tenTaiDisc({ loai: "sticker", tep }), "hinh-nen");
    } catch {
      b.bao(LOI_KHONG_TAI_DUOC);
    }
  };
  return (
    <div data-testid="disc-hinh-nen">
      <KhoiLoi b={b} />
      <LuoiHinhNen
        robot={robot}
        chuSticker={CHU_STICKER_CONG}
        nutCuaRobot={(r) => (
          <div className={`${LOP_GGD2} dv2-qua-nut`}>
            <button type="button" className="g2-nut g2-nut--cta" onClick={() => taiNen(r)} data-testid={`disc-nen-tai-${r.ma}`}>
              Tải hình nền {r.nhanVat}
            </button>
          </div>
        )}
        nutCuaSticker={(s) => (
          <div className={`${LOP_GGD2} dv2-qua-nut`}>
            <button type="button" className="g2-nut g2-nut--vien" onClick={() => taiSticker(s.tep)} data-testid={`disc-sticker-tai-${s.tep}`}>
              Tải “{s.ten}”
            </button>
          </div>
        )}
      />
    </div>
  );
}
