"use client";
/**
 * Màn đầu của Tủ sách V2 (Figma «Tủ sách V2 · Landing» 229:112802 / 229:128266): mở lời + ô tìm → hai cửa → SGK theo lớp → trò chơi nổi bật →
 * ebook cho ba mẹ → còn gì trong Kho khám phá → ghi chú nguồn sách.
 * Chữ và số theo DỮ LIỆU THẬT, không theo chữ mẫu trong Figma: không có «bộ sách» / «vở bài tập»; STEM, Robot giấy và bài không cần máy tính là
 * MÓN QUÀ nên danh sách «còn trong Kho khám phá» chỉ liệt kê thứ mở được ngay (câu đố).
 */
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, ChevronRight, Search } from "lucide-react";
import { BanXemTruoc } from "@/components/public/goc-gia-dinh/tro-choi/ban-xem-truoc";
import { CAU_DO_MAU } from "@/lib/goc-gia-dinh/tro-choi/cau-do-mau";
import { MAN_CHOI } from "@/lib/goc-gia-dinh/tro-choi/man";
import { EBOOKS } from "@/lib/tu-sach/ebook";
import { SGK } from "@/lib/tu-sach/sgk";
import { ghiBe } from "@/lib/goc-gia-dinh/be-dang-chon";
import type { TuSachVm } from "../vm";
import { TheEbook, TheSgk, sachLenKe } from "./bia-sach";
import { bieuTuongCauDo, tomTatCauDo } from "./the-cau-do";

const LOP = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
const LOP_TREN_KE = [3, 4, 5, 6] as const;
/** Năm cuốn lên kệ ở màn đầu (đúng bộ của Figma). */
const EBOOK_LEN_KE = [1, 9, 17, 8, 19] as const;

export type TrangChuProps = {
  vm: TuSachVm;
  onTim: (q: string) => void;
  onLop: (lop: number) => void;
  onThuVien: () => void;
  onEbookTatCa: () => void;
  /** Khối trò chơi nổi bật (giữ hành vi «chơi tiếp màn N»). */
  khoiTroChoi: ReactNode;
  banChoiNho: (typeof MAN_CHOI)[number];
  onKhamPha: () => void;
  /** Mở đúng câu đố được bấm (đếm từ 1). */
  onCauDo: (so: number) => void;
};

function ChipLop({ lop, on, onClick }: { lop: number; on?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="tsv-chip" aria-pressed={on} onClick={onClick}>
      Lớp {lop}
    </button>
  );
}

export function OTimLon({ onTim }: { onTim: (q: string) => void }) {
  const [q, setQ] = useState("");
  const gui = (e: FormEvent) => {
    e.preventDefault();
    onTim(q.trim());
  };
  return (
    <form role="search" className="tsv-o-lon" onSubmit={gui}>
      <Search size={22} aria-hidden="true" />
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên sách, môn học hoặc lớp" aria-label="Tìm sách" autoComplete="off" enterKeyHint="search" />
      <button type="submit">Tìm sách</button>
    </form>
  );
}

export function TrangChuTuSach({ vm, onTim, onLop, onThuVien, onEbookTatCa, khoiTroChoi, banChoiNho, onKhamPha, onCauDo }: TrangChuProps) {
  const [lopKe, setLopKe] = useState(4);
  /** Lớp trên kệ đang là lớp SUY từ ngày sinh (chưa phải ba mẹ chọn) ⇒ ghi chú «ước tính». */
  const [keUocTinh, setKeUocTinh] = useState(false);
  // «Bé đang chọn» ở công cụ khác (đọc sau mount trong `useTuSachVm`): kệ mở sẵn đúng lớp đó, MỘT lần.
  const daNapKe = useRef(false);
  useEffect(() => {
    if (daNapKe.current || vm.lopHoSo === null) return;
    daNapKe.current = true;
    setLopKe(vm.lopHoSo);
    setKeUocTinh(vm.lopUocTinh);
  }, [vm.lopHoSo, vm.lopUocTinh]);
  // Kệ chỉ có lớp 3–6; bé học lớp khác thì thêm đúng lớp đó vào hàng chọn (không đẩy bé về lớp gần nhất).
  const lopTrenKe: readonly number[] = vm.lopHoSo !== null && !(LOP_TREN_KE as readonly number[]).includes(vm.lopHoSo) ? [...LOP_TREN_KE, vm.lopHoSo].sort((a, b) => a - b) : LOP_TREN_KE;
  const sachKe = sachLenKe(lopKe, 5);
  const ebookKe = EBOOK_LEN_KE.map((so) => vm.ebooks.find((e) => e.so === so)).filter((e): e is TuSachVm["ebooks"][number] => !!e);
  // [Owner 19/12/2026] Ebook (bìa thật) lên trên, thay chỗ SGK ở kệ đầu trang và ô «Thư viện sách». Ba chỗ dùng ba nhóm cuốn khác nhau.
  const ebookKhac = vm.ebooks.filter((e) => !(EBOOK_LEN_KE as readonly number[]).includes(e.so));
  const ebookMo = ebookKhac.slice(0, 3);
  const ebookCua = ebookKhac.slice(3, 6);

  return (
    <div className="tsv-tc">
      <section className="tsv-hop tsv-mo" aria-labelledby="tsv-h1">
        <div className="tsv-mo-chu">
          <p className="tsv-nhan">Góc gia đình · Tủ sách</p>
          <h1 id="tsv-h1">
            Mở sách, <span>mở cả một thế giới</span> <span>khám phá</span>
          </h1>
          <p className="tsv-mo-dan">
            {EBOOKS.length} cuốn Sata Robo viết cho ba mẹ, sách giáo khoa lớp 1–12 theo lớp và môn, và một kho trò chơi, câu đố để con khám phá. Không cần tài khoản.
          </p>
          <OTimLon onTim={onTim} />
          <div className="tsv-nhanh" role="group" aria-label="Chọn nhanh theo lớp">
            <span>Chọn nhanh</span>
            {LOP.map((l) => (
              <ChipLop key={l} lop={l} onClick={() => onLop(l)} />
            ))}
          </div>
        </div>
        <div className="tsv-mo-ke" aria-hidden="true">
          {ebookMo.map((e) => (
            <img key={e.so} className="tsv-bia-that" src={e.cover} alt="" width={600} height={849} />
          ))}
        </div>
      </section>

      <div className="tsv-hop tsv-cua">
        <section className="tsv-cua-sach" aria-labelledby="tsv-cua-sach">
          <h2 id="tsv-cua-sach">Thư viện sách</h2>
          <p>
            {EBOOKS.length} cuốn Sata Robo đọc trọn ngay trong trang, cùng {SGK.length} sách giáo khoa lớp 1–12 theo lớp và môn (đọc tại trang của Nhà xuất bản Giáo dục Việt Nam, mở ở thẻ mới).
          </p>
          <ul className="tsv-cua-bia">
            {ebookCua.map((e) => (
              <li key={e.so}>
                <TheEbook so={e.so} ten={e.ten} cover={e.cover} phu={`${e.doiTuong} · ${e.soTrang} trang`} />
              </li>
            ))}
          </ul>
          <button type="button" className="tsv-nut-vien" onClick={onThuVien}>
            Vào thư viện sách <ArrowRight size={18} aria-hidden="true" />
          </button>
        </section>
        <section className="tsv-cua-kp" aria-labelledby="tsv-cua-kp">
          <h2 id="tsv-cua-kp">Kho khám phá Sata Robo</h2>
          <p>Trò chơi đưa Robot về trạm năng lượng và các câu đố ngắn. Chơi thử ngay, không cần đăng ký.</p>
          <div className="tsv-cua-hinh">
            <BanXemTruoc man={banChoiNho} />
            <img src="/portal/sticker/chao.webp" alt="" width={150} height={150} />
          </div>
          <button type="button" className="tsv-nut-vien tsv-nut-sang" onClick={onKhamPha}>
            Vào Kho khám phá <ArrowRight size={18} aria-hidden="true" />
          </button>
        </section>
      </div>

      <section className="tsv-hop tsv-khoi-ke" aria-labelledby="tsv-ebook-ke">
        <h2 id="tsv-ebook-ke">Sata Robo viết cho ba mẹ</h2>
        <p>{EBOOKS.length} cuốn ngắn về tư duy, kỹ năng sống, gia đình, học tập, STEM. Đọc trọn cuốn, không cần điền gì.</p>
        <ul className="tsv-ke-luoi">
          {ebookKe.map((e) => (
            <li key={e.so}>
              <TheEbook so={e.so} ten={e.ten} cover={e.cover} phu={`${e.doiTuong} · ${e.soTrang} trang`} />
            </li>
          ))}
        </ul>
        <button type="button" className="tsv-lien-ket" onClick={onEbookTatCa}>
          Xem {EBOOKS.length} cuốn Sata Robo <ArrowRight size={16} aria-hidden="true" />
        </button>
      </section>

      <section className="tsv-vach" aria-labelledby="tsv-sgk-lop">
        <div className="tsv-hop">
          <div className="tsv-dau-ke">
            <div>
              <h2 id="tsv-sgk-lop">Sách giáo khoa theo lớp</h2>
              <p role="status">
                Đang xem Lớp {lopKe}
              </p>
              {keUocTinh ? <p data-testid="tsv-lop-uoc-tinh">Lớp ước tính theo ngày sinh. Chọn lớp khác nếu chưa đúng.</p> : null}
            </div>
            <div className="tsv-nhanh" role="group" aria-label="Chọn lớp trên kệ">
              {lopTrenKe.map((l) => (
                <ChipLop
                  key={l}
                  lop={l}
                  on={l === lopKe}
                  onClick={() => {
                    setLopKe(l);
                    setKeUocTinh(false);
                    ghiBe({ lop: l, nguon: "tu-sach" });
                  }}
                />
              ))}
            </div>
          </div>
          <ul className="tsv-ke-luoi">
            {sachKe.map((b) => (
              <li key={b.id}>
                <TheSgk sach={b} />
              </li>
            ))}
          </ul>
          <button type="button" className="tsv-lien-ket" onClick={() => onLop(lopKe)}>
            Xem toàn bộ sách Lớp {lopKe} <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </section>

      {khoiTroChoi}


      <section className="tsv-hop tsv-con" aria-labelledby="tsv-con">
        <div>
          <h2 id="tsv-con">Còn trong Kho khám phá</h2>
          <p>Mỗi câu một hai phút, có lời giải. Ba mẹ đưa máy cho con, hoặc cùng con làm.</p>
        </div>
        <ul>
          {CAU_DO_MAU.map((c, i) => {
            const BieuTuong = bieuTuongCauDo(c);
            return (
              <li key={c.id}>
                <button type="button" onClick={() => onCauDo(i + 1)}>
                  <span className="tsv-con-hinh">
                    <BieuTuong size={24} aria-hidden="true" />
                  </span>
                  <span className="tsv-con-chu">
                    <b>{c.nhom}</b>
                    <small>
                      Câu đố {i + 1}/{CAU_DO_MAU.length}
                    </small>
                    <small className="tsv-do-hoi">{tomTatCauDo(c).hoi}</small>
                  </span>
                  <ChevronRight size={20} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="tsv-hop">
        <div className="tsv-ghi-chu">
          <ArrowUpRight size={22} aria-hidden="true" />
          <div>
            <b>Sách giáo khoa được đọc tại trang của nhà xuất bản</b>
            <p>Tủ sách sắp xếp và dẫn đường. Khi ba mẹ mở sách, trang của Nhà xuất bản Giáo dục Việt Nam mở ở thẻ mới, không cần đăng nhập hay để lại số điện thoại.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
