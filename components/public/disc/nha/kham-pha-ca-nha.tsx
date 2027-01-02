"use client";
/**
 * «Cả nhà trên một bản đồ» — ngay sau phần kết quả chính. Người đã làm là vòng đặc; người có thể thêm là vòng nét đứt, chạm để XEM THỬ (không tạo hồ sơ nào).
 * Một nút chính: Google, về đúng trang này, giữ nguyên kết quả.
 */
import { useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { BanDo, Cau, type DiemBanDo } from "@/components/disc-nha/hinh";
import { KhoiGoogle } from "@/components/public/v3/ui/khoi-google";
import { useTaiKhoanTrang } from "@/components/public/goc-gia-dinh/tai-khoan-context";
import { duongKemDich } from "@/lib/auth/route-policy";
import type { CapVM, ChanDungVM } from "@/lib/disc/hieu-nhau/kieu";
import { CAU_DANG_NHAP_GOOGLE } from "@/lib/goc-gia-dinh/qua-tai-khoan-hop-dong";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import { danhDauDuongVe, danhDauVuaBam } from "@/lib/goc-gia-dinh/vao-cong";
import { legalHref } from "@/lib/legal-pages";
import { TEN_VAI, type MayNha } from "./may";

const DICH = "/disc/bat-dau";
export const NUT_CA_NHA = "Khám phá DISC của cả gia đình";

/** `onMo`: đã đăng nhập ⇒ mở phần lưu vào Sổ ngay dưới khối này. Trước khi bấm, trang không có ô nhập hay câu đồng ý nào. */
export function NutCaNha({ daVao, coQua, dangMo, truocKhiDi, onMo }: { daVao: boolean; coQua: boolean; dangMo: boolean; truocKhiDi: () => void; onMo: () => void }) {
  const tk = useTaiKhoanTrang();
  const google = tk?.kieu === "khach" ? tk.google : null;
  if (daVao) {
    return (
      <button type="button" className="dn-gg-nut" aria-expanded={dangMo} onClick={() => (ghiSuKien("portal_cta_click", { tinhNang: "disc" }), onMo())}>
        {NUT_CA_NHA}
        <ArrowRight size={20} aria-hidden="true" />
      </button>
    );
  }
  const bam = (e: React.MouseEvent) => {
    if (!(e.target instanceof Element) || !e.target.closest("[data-dang-nhap]")) return;
    truocKhiDi();
    ghiSuKien("portal_cta_click", { tinhNang: "disc" });
    ghiSuKien("auth_start", { tinhNang: "disc" });
    danhDauDuongVe();
    if (coQua) danhDauVuaBam("disc");
  };
  return (
    <div className="dn-gg" onClick={bam} data-testid="disc-v3-google">
      {google ? (
        <KhoiGoogle nut={google.kieu === "lien-ket" ? { ...google, href: new URL(DICH, google.href).href } : google} nhan={NUT_CA_NHA} ngan="" dich={DICH} lop={{ khoi: "dn-gg", nut: "dn-gg-nut", ngan: "" }} />
      ) : (
        <a className="dn-gg-nut" data-dang-nhap="" href={duongKemDich("/login", DICH)}>
          {NUT_CA_NHA}
          <ArrowRight size={20} aria-hidden="true" />
        </a>
      )}
      <p className="dn-phu">Giữ nguyên kết quả vừa làm. Không hỏi số điện thoại.</p>
      <p className="dn-phu">
        {coQua ? `${CAU_DANG_NHAP_GOOGLE} ` : ""}Đăng nhập là ba mẹ đồng ý với{" "}
        <a href={legalHref("dieu-khoan-su-dung")} style={{ color: "inherit" }}>
          Điều khoản
        </a>{" "}
        và{" "}
        <a href={legalHref("chinh-sach-bao-mat")} style={{ color: "inherit" }}>
          Chính sách bảo mật
        </a>
        .
      </p>
    </div>
  );
}

export function KhamPhaCaNha({ may, cap, con, mau, nut }: { may: MayNha; cap: CapVM | null; con: ChanDungVM | null; mau: { lon: string; con: string }; nut: ReactNode }) {
  const [them, setThem] = useState<readonly string[]>([]);
  const vai = may.lon?.xong ? may.lon.vai : null;
  const kia = vai === "me" ? "bo" : "me";
  const coCon = !!may.con?.xong;
  const nguoi = [
    { id: "lon", ten: vai ? TEN_VAI[vai] : "Mẹ", laTre: false, mau: vai ? mau.lon : "p-me", co: !!vai },
    { id: "lon2", ten: vai ? TEN_VAI[kia] : "Bố", laTre: false, mau: vai && kia === "me" ? "p-me" : "p-bo", co: false },
    { id: "con", ten: coCon ? "Bé" : "Bé 1", laTre: true, mau: mau.con, co: coCon },
    { id: "con2", ten: "Bé 2", laTre: true, mau: "p-c2", co: false },
  ];
  const diem = nguoi.map((n): DiemBanDo => {
    const thu = them.includes(n.id);
    return { ...n, trong: !n.co, thu, tinh: n.co, phu: n.co ? "Đã làm" : thu ? "Xem thử" : "Có thể thêm", nhanDoc: `${thu ? "Bỏ xem thử" : "Xem thử khi thêm"} ${n.ten.toLowerCase()}` };
  });
  const dang = nguoi.filter((n) => n.co || them.includes(n.id));
  const soCap = (dang.length * (dang.length - 1)) / 2;
  const moi = dang.flatMap((p, i) => dang.slice(i + 1).filter((q) => !(p.co && q.co)).map((q) => `${p.ten.toLowerCase()} và ${q.ten.toLowerCase()}`));
  const cau = moi.length ? `Xem thêm được: ${moi.join(", ")}.` : dang.length < 2 ? "Thêm một người nữa là có mối quan hệ đầu tiên. Chạm vòng nét đứt để xem thử." : "Thêm một người nữa thì sao? Chạm vòng nét đứt để xem thử.";
  const canh = cap?.khia.find((k) => k.khia === cap.chinh)?.canh ?? null;
  const cauVoiCon = canh && canh.aiNoi === cap!.a.id ? canh.thuNoi : (con?.net.find((n) => n.noi)?.noi ?? null);
  return (
    <section className="dn-dem dn-nha" id="ca-nha" aria-labelledby="ca-nha-td" style={{ scrollMarginTop: 72 }}>
      <div className="dn-k dn-nha-2">
        <div>
          <h2 id="ca-nha-td" className="dn-h2">
            Hiểu con là bước đầu. Hiểu cách cả gia đình kết nối mới là điều quan trọng.
          </h2>
          {soCap ? (
            <p className="dn-dem-so" aria-live="polite">
              <b>{soCap}</b> mối quan hệ
            </p>
          ) : null}
          <p className="dn-dan dn-nha-cau">{cau}</p>
          {nut}
        </div>
        <BanDo diem={diem} noi={cap ? [{ a: "lon", b: "con", nhan: cap.nhan }] : []} chon={cap ? ["lon", "con"] : []} onDiem={(id) => setThem((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]))} />
      </div>
      <ul className="dn-k dn-gt3">
        <li>
          <h3 className="dn-h3">Bản đồ bố, mẹ và các con</h3>
          <p className="dn-phu">Ai cũng có một chỗ, thêm người lúc nào cũng được.</p>
        </li>
        <li>
          <h3 className="dn-h3">Điểm giống và khác của từng cặp</h3>
          <p className="dn-phu">{cap ? `${cap.a.ten} và ${cap.b.ten.toLowerCase()}: ${cap.nhan.toLowerCase()}.` : "Mỗi cặp một câu, theo đúng câu trả lời của hai người."}</p>
        </li>
        <li>
          <h3 className="dn-h3">Cách giao tiếp với từng thành viên</h3>
          {cauVoiCon ? <Cau>{cauVoiCon}</Cau> : <p className="dn-phu">Câu nên nói với từng người, theo câu trả lời của họ.</p>}
        </li>
        <li>
          <h3 className="dn-h3">Kế hoạch riêng của gia đình</h3>
          <p className="dn-phu">Tối nay, giữa tuần, cuối tuần: mỗi lúc một việc nhỏ.</p>
        </li>
      </ul>
    </section>
  );
}
