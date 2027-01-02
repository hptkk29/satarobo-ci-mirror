/**
 * Trang tổng `/goc-gia-dinh` (Owner 27/12/2026): tặng các bộ quà miễn phí; phụ huynh chọn một trải nghiệm bất kỳ và làm ngay.
 *
 * Vì sao KHÔNG đọc `AN_LOI_HUA_QUA`: lệnh Owner 05/12 ẩn lời giới thiệu quà ở mọi trang công khai vì nội dung cam kết chưa được duyệt; chỉ thị 27/12
 * đảo lệnh đó CHO TRANG NÀY. Hằng giữ nguyên `true`: `/disc`, `/suc-khoe`, `/tu-sach` vẫn ẩn.
 *
 * Nguồn sự thật: tên bộ, số món, tên món, quy mô = `BoQua` đã áp cấu hình quản trị; «đã nhận» = thẻ `sr_qua` HỢP quyền ghi theo tài khoản, máy chủ đọc; phút = `lib/goc-gia-dinh/thoi-luong`.
 * Tập tính tiến độ = bộ đang mời được HOẶC đã nhận. Bộ quản trị tắt quà vẫn hiện như một trải nghiệm nhưng không nhắc quà, không vào mẫu số.
 * Điều kiện nhận quà nói đúng mã: cả ba làm xong không cần số; DISC và Sức khỏe chỉ hỏi số ở phiếu nhận quà (DISC còn hỏi khi nhận hồ sơ qua email);
 * Tủ sách không có phiếu trên đường khách (30/12/2026): đăng nhập là quà vào tài khoản. Thẻ Tủ sách dẫn vào SÁCH; trò Robot chỉ là liên kết phụ.
 * Phụ huynh đang đăng nhập nhận quà bằng một lần bấm (`NhanBangTaiKhoan`), không qua phiếu số điện thoại.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowDown, Check, ChevronRight, Clock, Gift, Minus, Phone, Plus } from "lucide-react";
import "@/components/public/nap-token-v3";
import { LOP_PUB3 } from "@/components/public/v3/nen/goc";
import { Nut } from "@/components/public/v3/ui/nut";
import { TieuDeMuc } from "@/components/public/v3/ui/tieu-de-muc";
import { DUONG_DAN_QUA, THONG_BAO_MUC_DICH_NHAN_QUA, type BoQua, type NguonQua } from "@/lib/goc-gia-dinh/hop-dong";
import { MON_CAN_KET_LUAN_VE_CON } from "@/lib/goc-gia-dinh/qua/disc";
import { LOI_MOI_TAI_KHOAN } from "@/lib/goc-gia-dinh/qua-tai-khoan-hop-dong";
import type { ThoiLuong } from "@/lib/goc-gia-dinh/thoi-luong";
import { EBOOKS } from "@/lib/tu-sach/ebook";
import { SGK } from "@/lib/tu-sach/sgk";
import { chiaMonTheoAnh, duongDanAnhXemTruoc, KICH_XEM_TRUOC } from "@/lib/goc-gia-dinh/xem-truoc";
import { DUONG_TAO_TAI_KHOAN_GIA_DINH } from "@/lib/parents/cap-tai-khoan-thong-bao";
import { DUONG_DAN_QUA_DA_NHAN, NHAN_BO_QUA } from "../nhan-bo-qua";
import { DoHub } from "../v2/do-hub";
import { BonRobot } from "../v2/hinh-loi-vao";
import { LOP_GGD2 } from "../v2/phong";
import { DoiTheoMoc, LoiVaoKhoQua, MoTrongTaiKhoan, NutBatDau } from "./dao-trang-tong";
import "@/app/(public)/pub-design/ggd2-loi-vao.css";
import "./trang-tong.css";

type TraiNghiem = { ma: NguonQua; ten: string; loiIch: string; batDau: string; /** Ảnh khi bộ không có quà để xem trước. */ anhThay: readonly { src: string; rong: number; cao: number }[] };

/** Thứ tự theo chỉ thị Owner: DISC · Tủ sách · Sức khỏe. */
const TRAI_NGHIEM: readonly TraiNghiem[] = [
  {
    ma: "disc",
    ten: "Khám phá DISC",
    loiIch: "Ba mẹ và con cùng trả lời, rồi xem con thường phản ứng ra sao và nên nói với con thế nào cho thuận.",
    batDau: "/disc/bat-dau",
    anhThay: [],
  },
  {
    ma: "tu-sach",
    ten: "Tủ sách gia đình",
    loiIch: `${EBOOKS.length} cẩm nang cho ba mẹ và con, ${SGK.length} sách giáo khoa lớp 1–12. Chọn một cuốn và đọc cùng con.`,
    batDau: "/tu-sach",
    anhThay: [1, 2, 3].map((n) => ({ src: `/tu-sach/bia/${n}.jpg`, rong: 600, cao: 849 })),
  },
  {
    ma: "suc-khoe",
    ten: "Sức khỏe cả nhà",
    loiIch: "Con ngủ đủ chưa, xem màn hình bao lâu là vừa? Ba mẹ xem kết quả kèm việc nhỏ cả nhà làm được ngay.",
    batDau: "/suc-khoe",
    anhThay: [{ src: "/portal/sticker/tim.webp", rong: 420, cao: 364 }],
  },
];

const SO_CHU = ["", "một", "hai", "ba"] as const;
const hoaDau = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export type TrangTongProps = {
  /** Tính năng đang bật (cờ). */
  bat: Readonly<Record<NguonQua, boolean>>;
  /** Bộ quà đang được MỜI; `null` ⇒ không nhắc quà của bộ đó. */
  boQua: Readonly<Record<NguonQua, BoQua | null>>;
  /** Bộ máy này mở lại được (máy chủ đọc thẻ). */
  daNhan: readonly NguonQua[];
  /** Bộ đã ghi vào tài khoản phụ huynh đang đăng nhập; `null` = không phải phụ huynh đang đăng nhập. */
  trongTaiKhoan: readonly NguonQua[] | null;
  thoiLuong: Readonly<Record<NguonQua, ThoiLuong | null>>;
  /** Động cơ DISC sẵn sàng. Tắt lời mời quà KHÔNG chặn làm bài và nhận hồ sơ. */
  discMo: boolean;
  /** Luồng tự tạo tài khoản gia đình đang mở. */
  coTuDangKy: boolean;
  /** DISC «Hiểu nhau trong nhà» đang bật: không phiếu số điện thoại, không hồ sơ Robot qua email; đăng nhập là lưu và xem tiếp. */
  discV3?: boolean;
  /** Sức khỏe đang chạy kiểu nào: `phieu` = công cụ cũ, quà theo phiếu số điện thoại; `may` = báo cáo mới, chỉ lưu trên máy; `tai-khoan` = lưu được vào tài khoản. */
  sucKhoe?: KieuSucKhoe;
};
export type KieuSucKhoe = "phieu" | "may" | "tai-khoan";

const KHONG_MOI: TrangTongProps["boQua"] = { disc: null, "suc-khoe": null, "tu-sach": null };

export function TrangTongGocGiaDinh(p: TrangTongProps) {
  return (
    <div className={`${LOP_PUB3} tq3`} data-pub3="goc-gia-dinh">
      <DoHub />
      <DoiTheoMoc moi={<Than {...p} />} thay={<Than {...p} boQua={KHONG_MOI} anTienDo />} />
    </div>
  );
}

function Than({ bat, boQua, daNhan: trenMay, trongTaiKhoan, thoiLuong, discMo, coTuDangKy, discV3 = false, sucKhoe = "tai-khoan", anTienDo = false }: TrangTongProps & { anTienDo?: boolean }) {
  const daNhan = [...new Set([...trenMay, ...(trongTaiKhoan ?? [])])];
  const dangNhap = trongTaiKhoan !== null;
  const ds = TRAI_NGHIEM.filter((t) => bat[t.ma]);
  const coQua = anTienDo ? [] : ds.filter((t) => boQua[t.ma] || daNhan.includes(t.ma));
  const tong = coQua.length;
  const soNhan = coQua.filter((t) => daNhan.includes(t.ma)).length;
  const du = tong > 0 && soNhan === tong;
  return (
    <>
      <DauTrang ds={ds} coQua={coQua} boQua={boQua} soNhan={soNhan} du={du} coTrenMay={coQua.some((t) => trenMay.includes(t.ma))} />
      <section className="pub-khoi tq3-chon" id="chon-trai-nghiem" aria-labelledby="tq3-chon-t">
        <div className="pub-khoi-trong">
          <div className="tq3-chon-dau">
            <TieuDeMuc id="tq3-chon-t" tieuDe={ds.length > 1 ? "Nhà mình bắt đầu từ đâu?" : "Bắt đầu ở đây"} moTa={ds.length > 1 ? `Trải nghiệm nào trước cũng được.${tong > 0 ? " Mỗi bộ quà nhận riêng, không phải làm hết mới có quà." : ""}` : undefined} />
            {tong > 0 ? <TienDo coQua={coQua} daNhan={daNhan} soNhan={soNhan} /> : null}
          </div>
          <div className="tq3-ds">
            {ds.map((t) => (
              <MotBo key={t.ma} t={t} bo={boQua[t.ma]} daNhan={trenMay.includes(t.ma) ? "may" : daNhan.includes(t.ma) ? "tai-khoan" : null} dangNhap={dangNhap} thoiLuong={thoiLuong[t.ma]} mo={t.ma !== "disc" || discMo} khongPhieu={t.ma === "disc" ? discV3 : t.ma === "suc-khoe" && sucKhoe !== "phieu"} luuTaiKhoan={t.ma !== "suc-khoe" || sucKhoe === "tai-khoan"} />
            ))}
          </div>
        </div>
      </section>
      {coTuDangKy && !dangNhap ? <LoiMoiTaiKhoan coQua={tong > 0} /> : null}
      <HoiDap ds={ds} coQua={tong > 0} />
    </>
  );
}

function DauTrang({ ds, coQua, boQua, soNhan, du, coTrenMay }: { ds: readonly TraiNghiem[]; coQua: readonly TraiNghiem[]; boQua: TrangTongProps["boQua"]; soNhan: number; du: boolean; /** Máy này mở lại được ít nhất một bộ. */ coTrenMay: boolean }) {
  const n = coQua.length;
  const anh = coQua.flatMap((t) => {
    const bo = boQua[t.ma];
    const mon = bo ? chiaMonTheoAnh(t.ma, bo.mon).coAnh[0] : undefined;
    return mon ? [{ ma: t.ma, src: duongDanAnhXemTruoc(t.ma, mon.id), alt: `Xem trước «${mon.ten}», quà của ${t.ten}` }] : [];
  });
  return (
    <section className="pub-khoi tq3-dau">
      <div className="pub-khoi-trong tq3-dau-luoi">
        <div className="tq3-dau-chu">
          <nav aria-label="Đường dẫn">
            <ol className="pub-vun">
              <li className="pub-vun-muc pub-t-small">
                <Link href="/">Trang chủ</Link>
                <ChevronRight size={14} aria-hidden="true" />
              </li>
              <li className="pub-vun-muc pub-vun-muc--cuoi pub-t-small-sb">
                <span aria-current="page">Góc gia đình</span>
              </li>
            </ol>
          </nav>
          {du ? (
            <div className="tq3-du" data-testid="tq3-du-bo">
              <h1 className="pub-t-d1">{n > 1 ? `Nhà mình đã nhận đủ ${SO_CHU[n]} bộ quà` : "Nhà mình đã nhận bộ quà"}</h1>
              <p className="pub-t-body-l">Chọn một món, in ra hoặc mở lên rồi làm cùng con ngay hôm nay.</p>
              <div className="tq3-nut" data-loi-vao-qua="">
                {coTrenMay ? (
                  <>
                    <Nut href={DUONG_DAN_QUA_DA_NHAN} lon muiTen>
                      Mở quà trên máy này
                    </Nut>
                    <LoiVaoKhoQua nhan="Vào kho quà trong tài khoản" className="pub-nut pub-nut--phu pub-nut--lon" />
                  </>
                ) : (
                  <MoTrongTaiKhoan nhan="Vào kho quà trong tài khoản" />
                )}
              </div>
            </div>
          ) : (
            <>
              <h1 className="pub-t-d1">{n > 0 ? `${hoaDau(SO_CHU[n]!)} bộ quà miễn phí cho cả gia đình` : "Trải nghiệm miễn phí cho cả gia đình"}</h1>
              <p className="pub-t-body-l">
                {ds.length > 1 ? "Chọn một trải nghiệm và làm ngay" : "Làm ngay"}, không cần đăng nhập hay số điện thoại{n > 0 ? ". Làm xong thì nhận quà để cả nhà cùng dùng" : ""}. Không cần mua khóa học.
              </p>
              <div className="tq3-nut">
                <a href="#chon-trai-nghiem" className="pub-nut pub-nut--chinh pub-nut--lon" data-testid="tq3-cta-dau">
                  <span>{soNhan > 0 ? "Chọn trải nghiệm tiếp theo" : "Bắt đầu trải nghiệm"}</span>
                  <ArrowDown className="pub-nut-icon" size={18} aria-hidden="true" />
                </a>
              </div>
            </>
          )}
        </div>
        {anh.length > 0 ? (
          <div className="tq3-xoe" data-so={anh.length}>
            {anh.map((a) => (
              // Ảnh xem trước tĩnh 3–12 KB chụp từ chính món quà ⇒ phục vụ nguyên, không qua bộ tối ưu ảnh.
              <img key={a.ma} className="tq3-to" src={a.src} alt={a.alt} width={KICH_XEM_TRUOC.rong} height={KICH_XEM_TRUOC.cao} />
            ))}
            <img className="tq3-hop-qua" src="/portal/sticker/qua.webp" alt="" width={289} height={420} />
          </div>
        ) : (
          <div className="tq3-xoe tq3-xoe--linh-vat">
            <img src="/portal/sticker/chao.webp" alt="" width={292} height={420} />
          </div>
        )}
      </div>
    </section>
  );
}

function TienDo({ coQua, daNhan, soNhan }: { coQua: readonly TraiNghiem[]; daNhan: readonly NguonQua[]; soNhan: number }) {
  return (
    <div className="tq3-tien-do" data-testid="tq3-tien-do">
      <p className="pub-t-body-sb">
        Bộ quà đã nhận: {soNhan}/{coQua.length}
      </p>
      <ul className="pub-t-small-sb">
        {coQua.map((t) => {
          const co = daNhan.includes(t.ma);
          return (
            <li key={t.ma} data-nhan={co ? "co" : "chua"}>
              {co ? <Check size={16} aria-hidden="true" /> : <Gift size={16} aria-hidden="true" />}
              {NHAN_BO_QUA[t.ma]}
              <span className="tq3-an-chu">{co ? ": đã nhận" : ": chưa nhận"}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Điều kiện nhận quà, nói đúng hành vi mã (xem đầu tệp). `bo = null` ⇒ không nhắc quà, chỉ nói lúc nào hỏi số. */
function dieuKien(ma: NguonQua, bo: BoQua | null, dangNhap: boolean, khongPhieu: boolean, luuTaiKhoan: boolean): string {
  if (ma === "tu-sach") {
    const doc = "Xem và đọc sách không cần số điện thoại.";
    if (!bo) return doc;
    return dangNhap ? `${doc} Ba mẹ đang đăng nhập: bấm «Khám phá Tủ sách gia đình» là quà vào tài khoản.` : `${doc} Muốn nhận quà, ba mẹ bấm «Khám phá Tủ sách gia đình» rồi đăng nhập.`;
  }
  const lam = "Làm và xem kết quả không cần số điện thoại.";
  if (khongPhieu && !dangNhap && !luuTaiKhoan) return `${lam} Kết quả chỉ lưu trên máy này. Muốn khám phá tiếp cho cả nhà, ba mẹ đăng nhập ngay dưới kết quả.`;
  if (khongPhieu && !(dangNhap && ma === "suc-khoe")) return lam + (dangNhap ? " Ba mẹ đang đăng nhập: xem kết quả xong là lưu được vào tài khoản." : " Muốn lưu lại và khám phá tiếp cho cả nhà, ba mẹ đăng nhập ngay dưới kết quả.");
  const hoSo = " Muốn gửi hồ sơ về email, ba mẹ mới để lại số điện thoại.";
  if (!bo) return ma === "disc" ? lam + hoSo : lam;
  const nhan = dangNhap ? " Ba mẹ đang đăng nhập: nút nhận quà nằm dưới kết quả, bấm một lần là quà vào tài khoản." : " Phiếu nhận quà nằm dưới kết quả, để lại số điện thoại là nhận được.";
  return lam + nhan + (ma === "disc" && bo.mon.some((m) => m.id === MON_CAN_KET_LUAN_VE_CON) ? " Riêng hồ sơ Robot cần làm xong bài, số điện thoại và email để gửi tới." : "");
}

function MotBo({ t, bo, daNhan, dangNhap, thoiLuong, mo, khongPhieu, luuTaiKhoan }: { t: TraiNghiem; bo: BoQua | null; /** Nơi mở lại được bộ đã nhận. */ daNhan: "may" | "tai-khoan" | null; dangNhap: boolean; thoiLuong: ThoiLuong | null; mo: boolean; /** Không hỏi số điện thoại ở bất cứ bước nào của lối chính. */ khongPhieu: boolean; /** Kết quả lưu được vào tài khoản. */ luuTaiKhoan: boolean }) {
  const coAnh = bo ? chiaMonTheoAnh(t.ma, bo.mon).coAnh : [];
  return (
    <article className={`tq3-bo tq3-bo--${t.ma}`} data-bo={t.ma} aria-labelledby={`tq3-${t.ma}`}>
      <div className="tq3-khay">
        {coAnh.length > 0 ? (
          <ul className="tq3-khay-to" data-so={coAnh.length}>
            {coAnh.map((m) => (
              <li key={m.id}>
                <img className="tq3-to" src={duongDanAnhXemTruoc(t.ma, m.id)} alt={`Xem trước «${m.ten}»`} width={KICH_XEM_TRUOC.rong} height={KICH_XEM_TRUOC.cao} loading="lazy" />
              </li>
            ))}
          </ul>
        ) : t.anhThay.length > 0 ? (
          <div className="tq3-khay-thay">
            {t.anhThay.map((a) => (
              <img key={a.src} src={a.src} alt="" width={a.rong} height={a.cao} loading="lazy" />
            ))}
          </div>
        ) : null}
        {/* Bốn Robot giữ khoá vị trí `goc-gia-dinh/the-disc/*` (admin thay ảnh đúng chỗ này). */}
        {t.ma === "disc" ? (
          <div className={`${LOP_GGD2} tq3-robot`}>
            <BonRobot vtKhu="goc-gia-dinh/the-disc" />
          </div>
        ) : null}
      </div>

      <div className="tq3-chu">
        <h3 className="pub-t-h2" id={`tq3-${t.ma}`}>
          {t.ten}
        </h3>
        {daNhan ? (
          <p className="tq3-da pub-t-small-sb">
            <Check size={16} aria-hidden="true" /> Đã nhận quà
          </p>
        ) : null}
        <p className="pub-t-body-l tq3-loi-ich">{t.loiIch}</p>
        {bo ? (
          <div className="tq3-qua" data-testid={`tq3-qua-${t.ma}`}>
            <p className="pub-t-body-sb">
              Bộ quà «{bo.ten}» gồm {bo.mon.length} món
            </p>
            <ul className="pub-t-body">
              {bo.mon.map((m) => (
                <li key={m.id}>
                  <span>{m.ten}</span>
                  <span className="pub-t-small tq3-quy-mo">{m.quyMo}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <ul className="tq3-can pub-t-small">
          {/* Đọc sách không có thời lượng dự kiến; con số của Tủ sách là cho câu đố nên không in ở thẻ này. */}
          {thoiLuong && t.ma !== "tu-sach" ? (
            <li>
              <Clock size={18} aria-hidden="true" />
              <span>
                <b>Khoảng {thoiLuong.phut} phút</b> {thoiLuong.viec}.
              </span>
            </li>
          ) : null}
          {daNhan ? null : (
            <li>
              <Phone size={18} aria-hidden="true" />
              <span>{dieuKien(t.ma, bo, dangNhap, khongPhieu, luuTaiKhoan)}</span>
            </li>
          )}
        </ul>
        <div className="tq3-nut">
          {daNhan === "tai-khoan" ? <MoTrongTaiKhoan nhan="Mở trong kho quà" ten={t.ten} /> : null}
          {daNhan === "may" ? (
            <Link className="pub-nut pub-nut--chinh pub-nut--lon" href={DUONG_DAN_QUA(t.ma)} prefetch={false} data-loi-vao-qua="" aria-label={`Mở lại quà: ${t.ten}`}>
              Mở lại quà
            </Link>
          ) : null}
          {mo ? (
            <NutBatDau nguon={t.ma} ten={t.ten} href={t.batDau} phu={daNhan !== null} />
          ) : (
            <>
              <p className="pub-t-small-sb">Bài DISC đang tạm ngừng nhận lượt mới.</p>
              <Nut href="/disc" kieu="phu" lon>
                Tìm hiểu DISC
              </Nut>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

function LoiMoiTaiKhoan({ coQua }: { coQua: boolean }) {
  return (
    <section className="pub-khoi tq3-tk" aria-labelledby="tq3-tk-t" data-testid="tq3-tai-khoan">
      <div className="pub-khoi-trong tq3-tk-trong">
        <div className="tq3-tk-chu">
          <h2 className="pub-t-d2" id="tq3-tk-t">
            Tài khoản gia đình
          </h2>
          <p className="pub-t-title-l">{LOI_MOI_TAI_KHOAN}</p>
          <p className="pub-t-body tq3-tk-phu">Không bắt buộc. Ba mẹ vẫn làm trải nghiệm{coQua ? " và nhận quà" : ""} khi chưa có tài khoản.</p>
        </div>
        <div className="tq3-nut">
          <span data-ggd-auth="">
            <Nut href={DUONG_TAO_TAI_KHOAN_GIA_DINH} kieu="anh" lon muiTen>
              Tạo tài khoản miễn phí
            </Nut>
          </span>
          {coQua ? <LoiVaoKhoQua nhan="Đã có tài khoản? Mở kho quà" className="tq3-tk-lk pub-t-body-sb" /> : null}
        </div>
      </div>
    </section>
  );
}

function HoiDap({ ds, coQua }: { ds: readonly TraiNghiem[]; coQua: boolean }) {
  const cau: { hoi: string; dap: ReactNode }[] = [
    { hoi: "Có cần mua khóa học không?", dap: `Không. Ba mẹ dùng các trải nghiệm${coQua ? " và nhận quà" : ""} mà không cần đăng ký hay mua khóa học nào.` },
    { hoi: "Có cần cài ứng dụng không?", dap: "Không. Mọi thứ mở ngay trên trình duyệt của điện thoại hoặc máy tính." },
  ];
  if (ds.length > 1) {
    cau.push({
      hoi: `Có phải làm cả ${SO_CHU[ds.length]} không?`,
      dap: `Không. Ba mẹ chọn một trải nghiệm là đủ, làm theo thứ tự nào cũng được.${coQua ? " Mỗi bộ quà nhận riêng." : ""}`,
    });
  }
  if (coQua) {
    cau.push({
      hoi: "Có phải để lại số điện thoại không?",
      dap: (
        <>
          Không bắt buộc. Ba mẹ làm và xem kết quả mà không cần số điện thoại. Nếu ba mẹ để lại số: {THONG_BAO_MUC_DICH_NHAN_QUA}{" "}
          Để lại số ở đây không phải là đăng ký tư vấn khóa học. Xem <Link href="/chinh-sach-bao-mat">chính sách bảo mật</Link>.
        </>
      ),
    });
  }
  return (
    <section className="pub-khoi pub-hoi-dap tq3-hoi" aria-labelledby="tq3-hoi-t">
      <div className="pub-khoi-trong">
        <TieuDeMuc id="tq3-hoi-t" tieuDe="Ba mẹ thường hỏi" />
        <div className="pub-hoi-dap-ds">
          {cau.map((c, i) => (
            <details key={c.hoi} className="pub-hoi-dap-muc" open={i === 0}>
              <summary className="pub-hoi-dap-hoi pub-t-title">
                <span>{c.hoi}</span>
                <Plus className="pub-hoi-dap-mo" size={22} aria-hidden="true" />
                <Minus className="pub-hoi-dap-dong" size={22} aria-hidden="true" />
              </summary>
              <p className="pub-hoi-dap-dap pub-t-body">{c.dap}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
