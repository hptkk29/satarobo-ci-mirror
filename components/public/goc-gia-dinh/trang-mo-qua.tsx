/**
 * TRANG BỘ QUÀ (Figma 227:224255 · 390: 227:243021): đường dẫn → tên bộ → món «Bắt đầu từ đây» → các món còn lại, mỗi món một SR/Gift
 * Item có bìa là hình xem trước của CHÍNH món đó → «In ở nhà cho đẹp» (chỉ câu dặn in đã có) → lưu và mở lại. Chỉ vẽ món đang bật
 * (`boQua` đã áp cấu hình quản trị ở `page.tsx`, nơi cũng gác thẻ `sr_qua`). Bản vẽ còn «Dành cho nhà …», ngày nhận, «Tải PDF / Tải
 * xuống», định lượng giấy và đoạn mời mục khác: KHÔNG dựng — thẻ không giữ tên hay ngày, không món nào có tệp tải thẳng.
 * Màn «mở quà» đứng trước trang này là `man-mo-qua.tsx`.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { cauHanMay, cauLoiMoLai, DUONG_DAN_QUA_DA_NHAN, DUONG_DAN_TINH_NANG, NHAN_BO_QUA } from "./nhan-bo-qua";
import { DuongDanTrang } from "./duong-dan-trang";
import { xepMonBatDauTruoc } from "./mon-bat-dau";
import { DUONG_DAN_MON_QUA, type BoQua, type LoaiMonQua, type MonQua, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { TUOI_THE_QUA_GIAY } from "@/lib/goc-gia-dinh/the-qua";
import { RENDERER_QUA } from "./qua/registry";
import { NutLinkMoLai } from "./nut-link-mo-lai";
import { GhiDauDaNhan } from "./ghi-dau-da-nhan";
import { HAN_LINK_MO_LAI_NGAY } from "@/lib/goc-gia-dinh/han-link-mo-lai";
import { GhiChuHoSo, KhungXemTruoc, RobotChung, XemTruocHoSo } from "./trang-mo-qua-may";
import { LOP_GGD2 } from "./v2/phong";
import { NiemVuiTiepTheo, type BoKhac } from "./niem-vui-tiep-theo";
import { BiaChu, MonQuaV2 } from "./v2/mon-qua";
import { CACH_DUNG } from "./cach-dung";
import { KhoiGuiTaiLieu } from "./khoi-gui-tai-lieu";
import "@/app/(public)/pub-design/goc-gia-dinh-mo-qua.css";

const NUT: Record<LoaiMonQua, string> = { xem: "Mở ngay", in: "Mở ngay", anh: "Mở ngay", choi: "Chơi ngay" };

/** Hồ sơ Robot là món duy nhất dựng từ kết quả đang nằm trong tab ⇒ hình xem trước và lời dặn lưu riêng (nó đứng đầu bộ DISC: `mon-bat-dau.ts`). */
const MON_HO_SO = { nguon: "disc", id: "ho-so-robot" } as const;
const laHoSo = (nguon: NguonQua, m: MonQua) => nguon === MON_HO_SO.nguon && m.id === MON_HO_SO.id;

/** Bề rộng dựng thật của trang thu nhỏ (px). */
const RONG_BIA = 440;

/** Hình xem trước là CHÍNH phần hiển thị của món. Trò chơi không dựng sẵn ở đây (nó chạy và đo lượt chơi) ⇒ bìa chữ + sticker chính thức. */
function XemTruoc({ boQua, mon }: { boQua: BoQua; mon: MonQua }) {
  const nguon = boQua.nguon;
  const NoiDung = mon.loai === "choi" ? undefined : RENDERER_QUA[nguon][mon.id];
  if (!NoiDung) {
    return <BiaChu bo={nguon} dau={`Sata Robo · ${boQua.ten}`} ten={mon.ten} hinh={`/portal/sticker/${mon.loai === "choi" ? "may-tinh" : "qua"}.webp`} />;
  }
  const noiDung: ReactNode = <NoiDung mon={mon} />;
  return laHoSo(nguon, mon) ? (
    <XemTruocHoSo rong={RONG_BIA}>{noiDung}</XemTruocHoSo>
  ) : (
    <KhungXemTruoc rong={RONG_BIA}>{noiDung}</KhungXemTruoc>
  );
}

export function TrangMoQua({ boQua, duongDanMoLai, hanLinkNgay = HAN_LINK_MO_LAI_NGAY, hanMayNgay = Math.floor(TUOI_THE_QUA_GIAY / 86_400), dsKhac = [] }: {
  boQua: BoQua;
  /** Bộ quà THẬT đang bật ở tính năng khác (khu «Niềm vui chưa dừng lại»). */
  dsKhac?: readonly BoKhac[];
  /** Số ngày thẻ của bộ này trên MÁY NÀY còn lại (máy mở bằng link ngắn hơn hạn thường — QA L7-07). */
  hanMayNgay?: number;
  /** Link mở lại đã ký (OD-07); null ⇒ không bày nút. */
  duongDanMoLai?: string | null;
  /** Số ngày link CÒN dùng được (bộ mở bằng link thì ít hơn hạn thường). */
  hanLinkNgay?: number;
}) {
  const nguon = boQua.nguon;
  const dsMon = xepMonBatDauTruoc(boQua);

  if (dsMon.length === 0) {
    return (
      <section className={`wrap ggd-qua ggd-mo ${LOP_GGD2}`}>
        <div className="ggd-mo-trong">
          <RobotChung />
          <h1 className="g2-h2">Chưa có món nào để mở</h1>
          <p className="g2-body">Bộ «{boQua.ten}» hiện chưa có món nào đang mở. Ba mẹ lưu dấu trang này nếu muốn xem lại.</p>
        </div>
      </section>
    );
  }

  const [chinh, ...conLai] = dsMon;
  const the = (m: MonQua, laChinh: boolean) => (
    <li key={m.id} className="ggd-mo-hang" data-testid={laChinh ? "ggd-mon-chinh" : undefined}>
      <MonQuaV2
        bo={nguon}
        ten={m.ten}
        capTieuDe={laChinh ? "h2" : "h3"}
        nhanTren={laChinh ? "Bắt đầu từ đây" : undefined}
        className={laChinh ? "g2-mon--chinh" : ""}
        // Hồ sơ: lời dặn theo đúng thứ đang có trên máy thay cho câu mô tả chung của danh mục.
        congDung={laHoSo(nguon, m) ? <GhiChuHoSo /> : m.moTa}
        dinhDang={
          <>
            <b>{CACH_DUNG[m.loai]}</b> · {m.quyMo}
          </>
        }
        bia={<XemTruoc boQua={boQua} mon={m} />}
        href={DUONG_DAN_MON_QUA(nguon, m.id)}
        nhanMo={NUT[m.loai]}
      />
    </li>
  );

  return (
    <div className={`ggd-qua ggd-mo ggd-bo ${LOP_GGD2}`}>
      <GhiDauDaNhan nguon={nguon} />
      <DuongDanTrang muc={[{ nhan: "Góc gia đình", href: "/goc-gia-dinh" }, { nhan: NHAN_BO_QUA[nguon], href: DUONG_DAN_TINH_NANG[nguon] }, { nhan: "Bộ quà của con" }]} />
      <section className="wrap ggd-bo-than">
        <header className="ggd-bo-dau">
          <p className="g2-eyebrow">Bộ quà của con · {NHAN_BO_QUA[nguon]}</p>
          <h1 className="g2-d2">{boQua.ten}</h1>
          <p className="g2-caption">{dsMon.length} món. Mở dùng được ngay.</p>
        </header>

        {/* HF5 §2 (Owner): trang quà Sức khỏe có luồng nhận tài liệu qua email — ngay dưới tên bộ (không nằm dưới cả danh sách món); khối dùng chung,
            máy chủ quyết gửi, chưa gửi được thì nói thật. Trang này chỉ dựng khi máy chủ đã thấy thẻ quà ⇒ không bắt nhập lại SĐT. Cảnh báo / mốc ẩn
            lời mời ⇒ khối tự không vẽ. Chỉ Sức khỏe. */}
        {nguon === "suc-khoe" ? (
          <div className="ggd-bo-email" data-testid="trang-qua-email-tai-lieu">
            <KhoiGuiTaiLieu loai="suc-khoe" daCoQuyenLoi />
          </div>
        ) : null}

        <div className="ggd-mo-con" id="bo-qua">
          <ul className="ggd-mo-ds ggd-mo-ds--chinh">{the(chinh!, true)}</ul>
          {conLai.length > 0 ? (
            <>
              <h2 className="g2-h2">{conLai.length} món còn lại</h2>
              <ul className="ggd-mo-ds">{conLai.map((m) => the(m, false))}</ul>
            </>
          ) : null}
        </div>

        <div className="ggd-bo-hop">
          <div className="ggd-mo-luu">
            <h2 className="g2-title-l">Lưu và mở lại</h2>
            <p>Cách chắc nhất: lưu dấu trang này để mở lại trên đúng máy và trình duyệt này.</p>
            <p>{cauLoiMoLai(nguon)}</p>
            <p>
              {cauHanMay(hanMayNgay)}. Đổi máy, dùng tab ẩn danh hoặc xoá dữ liệu duyệt web thì{" "}
              {duongDanMoLai ? "mở lại bằng link sao chép ở dưới." : "cần nhận lại."}
            </p>
            {duongDanMoLai ? <NutLinkMoLai duongDan={duongDanMoLai} hanNgay={hanLinkNgay} /> : null}
            <Link className="g2-lk" href={DUONG_DAN_QUA_DA_NHAN} prefetch={false}>
              Mở quà đã nhận
            </Link>
          </div>
        </div>
        <NiemVuiTiepTheo dsKhac={dsKhac} />
      </section>
    </div>
  );
}
