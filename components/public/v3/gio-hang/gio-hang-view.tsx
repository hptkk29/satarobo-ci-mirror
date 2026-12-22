/**
 * Giỏ hàng — thành phần THUẦN nhận DTO (Figma «Giỏ hàng · Desktop/Tablet/Mobile» + các trạng thái: Trống, Đang tải, Lỗi tải, Cần xử lý, Mã khuyến mãi sai, Chọn học viên, Chưa đăng nhập).
 * KHÔNG đọc kho, cờ, phiên; KHÔNG tính tiền: mọi con số là chuỗi ĐÃ ĐỊNH DẠNG do người gọi đưa vào. Phần giảm giá / mã khuyến mãi / phí / học viên chỉ vẽ khi DTO có — trang thật
 * (giỏ chỉ có giá niêm yết đọc từ nguồn công khai) không đưa các phần đó; chúng chỉ sống ở trang kiểm `/test-ui/pub3/gio-hang`.
 */
import { CircleAlert, RefreshCw, Trash2, TriangleAlert, UserRound, UserRoundPlus } from "lucide-react";
import { DuongDan } from "../ui/duong-dan";
import { Nut } from "../ui/nut";
import { CacBuoc } from "./cac-buoc";

export type DongGioDto = {
  id: string;
  ten: string;
  href: string;
  nhan: string;
  gia: { hien: string; goc: string | null } | null;
  /** Học viên nhận khoá (chỉ khi đã có phiên + hồ sơ con). */
  hocVien?: { ten: string } | null;
  /** Dòng không thể thanh toán (hết bán, tạm ngừng…): câu hướng dẫn cụ thể. */
  canXuLy?: string | null;
  /** Chưa chọn học viên nhận khoá (Figma «Cart Item · Chưa chọn học viên»): nút «Chọn học viên» + câu hướng dẫn. Việc chọn thật cần phiên + hồ sơ con (Workstream A). */
  chonHocVien?: { nhan: string; loi: string } | null;
  /** Đang đọc lại giá / tồn kho (Figma «Đang cập nhật»): dòng mờ, thay giá bằng «Đang tính lại». */
  dangCapNhat?: boolean;
};

export type KhuyenMaiDto = { ma: string; moTa: string; loi?: string | null };

export type TomTatDto = {
  tamTinh: string;
  /** «4 sản phẩm» */
  soDong: string;
  /** Mã đã áp (Figma «Có mã KM» / «Nhiều khuyến mãi»); mã sai mang `loi`. */
  khuyenMai?: KhuyenMaiDto[];
  /** Ô nhập mã (Figma «Chưa có mã» / «Mã sai»). Hành động áp mã là của Workstream A; ở đây chỉ vẽ. */
  nhapMa?: { giaTri: string; loi?: string | null } | null;
  /** Đang tính lại tổng theo giá / tồn kho mới (Figma «Đang tính lại»): khung xương + nút thanh toán khoá. */
  dangTinhLai?: boolean;
  giamGia?: { nhan: string; phu?: string | null; so: string } | null;
  phi?: { nhan: string; phu?: string | null; so: string } | null;
  /** Chỉ khi hệ thống đã tính xong (trang kiểm). Trang thật KHÔNG có dòng này. */
  tong?: string | null;
  ghiChu: string[];
};

export type GioHangViewProps = {
  trangThai: "dang-tai" | "loi" | "trong" | "co-hang" | "chua-dang-nhap";
  dong: DongGioDto[];
  tomTat: TomTatDto | null;
  /** Dòng phụ dưới tiêu đề: «2 khoá online». */
  moTaNgan?: string | null;
  /** Đích «Tiến hành thanh toán»; null ⇒ nút bị khoá. */
  hrefThanhToan: string | null;
  /** Nhãn nút chính (mặc định «Tiến hành thanh toán»; khi thanh toán chưa bật đích là «Nhờ tư vấn đặt khoá»). */
  nhanThanhToan?: string;
  /** Số dòng đã bị loại vì không còn bán / không phải khoá online (banner «Cần xử lý»). */
  soDongBoQua?: number;
  onXoa?: (id: string) => void;
  onThuLai?: () => void;
};

function DongGio({ d, onXoa }: { d: DongGioDto; onXoa?: (id: string) => void }) {
  return (
    <li className="pub-gh-dong" data-can-xu-ly={d.canXuLy || d.chonHocVien ? "" : undefined} data-dang-cap-nhat={d.dangCapNhat ? "" : undefined}>
      <div className="pub-gh-dong-anh" aria-hidden="true" />
      <div className="pub-gh-dong-chu">
        <p className="pub-gh-dong-nhan pub-t-small">{d.nhan}</p>
        <h3 className="pub-gh-dong-ten pub-t-title">
          <DuongDan href={d.href}>{d.ten}</DuongDan>
        </h3>
        {d.hocVien ? (
          <p className="pub-gh-hoc-vien pub-t-small-sb">
            <UserRound size={14} aria-hidden="true" /> Học viên: {d.hocVien.ten}
          </p>
        ) : null}
        {d.chonHocVien ? (
          <>
            <button type="button" className="pub-gh-chon-hv pub-t-small-sb">
              <UserRoundPlus size={14} aria-hidden="true" /> {d.chonHocVien.nhan}
            </button>
            <p className="pub-gh-loi-dong pub-t-small" role="alert">
              <TriangleAlert size={14} aria-hidden="true" /> {d.chonHocVien.loi}
            </p>
          </>
        ) : null}
        {d.canXuLy ? (
          <p className="pub-gh-can-xu-ly pub-t-small" role="alert">
            <TriangleAlert size={14} aria-hidden="true" /> {d.canXuLy}
          </p>
        ) : null}
      </div>
      <div className="pub-gh-dong-phai">
        <p className="pub-gh-dong-gia">
          {d.dangCapNhat ? (
            <span className="pub-gh-dang-tinh pub-t-small" role="status">
              <RefreshCw size={14} aria-hidden="true" /> Đang tính lại
            </span>
          ) : (
            <>
              <span className="pub-t-title">{d.gia ? d.gia.hien : "Liên hệ trung tâm"}</span>
              {d.gia?.goc ? <span className="pub-gh-dong-goc pub-t-small">{d.gia.goc}</span> : null}
            </>
          )}
        </p>
        {onXoa ? (
          <button type="button" className="pub-gh-xoa pub-t-small-sb" onClick={() => onXoa(d.id)} aria-label={`Xoá ${d.ten} khỏi giỏ`}>
            <Trash2 size={14} aria-hidden="true" /> Xoá
          </button>
        ) : null}
      </div>
    </li>
  );
}

function TomTat({ t, hrefThanhToan, nhan, khoa }: { t: TomTatDto; hrefThanhToan: string | null; nhan: string; khoa: boolean }) {
  return (
    <aside className="pub-gh-tom-tat" aria-label="Tóm tắt đơn">
      <h2 className="pub-gh-tom-tat-tieu-de pub-t-h3">TÓM TẮT ĐƠN</h2>
      {t.khuyenMai?.map((k) => (
        <div key={k.ma} className="pub-gh-km" data-loi={k.loi ? "" : undefined}>
          <p className="pub-t-small-sb">{k.ma}</p>
          <p className="pub-t-caption">{k.loi ?? k.moTa}</p>
        </div>
      ))}
      {t.nhapMa ? (
        <div className="pub-gh-ma">
          <label htmlFor="gh-ma" className="pub-t-label">
            Mã khuyến mãi
          </label>
          <div className="pub-gh-ma-hang">
            <input id="gh-ma" className="pub-gh-ma-o pub-t-body" defaultValue={t.nhapMa.giaTri} placeholder="Nhập mã" aria-invalid={t.nhapMa.loi ? true : undefined} aria-describedby={t.nhapMa.loi ? "gh-ma-loi" : undefined} />
            <button type="button" className="pub-nut pub-nut--phu">
              <span>Áp dụng</span>
            </button>
          </div>
          {t.nhapMa.loi ? (
            <p id="gh-ma-loi" className="pub-o-loi pub-t-caption" role="alert">
              <TriangleAlert size={16} aria-hidden="true" />
              <span>{t.nhapMa.loi}</span>
            </p>
          ) : null}
        </div>
      ) : null}
      {t.dangTinhLai ? (
        <div className="pub-gh-tinh-lai" role="status">
          <ul className="pub-gh-khung pub-gh-khung--nho" aria-hidden="true">
            <li />
            <li />
            <li />
          </ul>
          <p className="pub-gh-dang-tinh pub-t-small">
            <RefreshCw size={14} aria-hidden="true" /> Đang tính lại tổng theo giá và tồn kho mới…
          </p>
        </div>
      ) : (
      <dl className="pub-gh-dong-tien pub-t-body">
        <div>
          <dt>
            Tạm tính <span className="pub-t-caption">({t.soDong})</span>
          </dt>
          <dd>{t.tamTinh}</dd>
        </div>
        {t.giamGia ? (
          <div>
            <dt>
              {t.giamGia.nhan}
              {t.giamGia.phu ? <span className="pub-t-caption"> {t.giamGia.phu}</span> : null}
            </dt>
            <dd>{t.giamGia.so}</dd>
          </div>
        ) : null}
        {t.phi ? (
          <div>
            <dt>
              {t.phi.nhan}
              {t.phi.phu ? <span className="pub-t-caption"> {t.phi.phu}</span> : null}
            </dt>
            <dd>{t.phi.so}</dd>
          </div>
        ) : null}
        {t.tong ? (
          <div className="pub-gh-tong">
            <dt className="pub-t-title">Tổng cộng</dt>
            <dd className="pub-t-title-l">{t.tong}</dd>
          </div>
        ) : null}
      </dl>
      )}
      {hrefThanhToan && !khoa && !t.dangTinhLai ? (
        <Nut href={hrefThanhToan} kieu="chinh" muiTen>
          {nhan}
        </Nut>
      ) : (
        <button type="button" className="pub-nut pub-nut--chinh" disabled>
          <span>{nhan}</span>
        </button>
      )}
      <DuongDan href="/khoa-online" className="pub-gh-tiep-tuc pub-t-small-sb">
        Tiếp tục mua sắm
      </DuongDan>
      <ul className="pub-gh-ghi-chu pub-t-caption">
        {t.ghiChu.map((g) => (
          <li key={g}>{g}</li>
        ))}
      </ul>
    </aside>
  );
}

export function GioHangView(p: GioHangViewProps) {
  const canSua = p.dong.filter((d) => d.canXuLy || d.chonHocVien).length;
  const khoa = canSua > 0 || p.trangThai !== "co-hang";
  // Còn dòng phải xử lý ⇒ nút chính nói thật việc cần làm (Figma «Cần xử lý»: «Sửa n dòng để thanh toán»).
  const nhanChinh = canSua > 0 ? `Sửa ${canSua} dòng để thanh toán` : (p.nhanThanhToan ?? "Tiến hành thanh toán");
  return (
    <section className="pub-sec pub-gh" aria-busy={p.trangThai === "dang-tai" ? true : undefined}>
      <div className="pub-sec-trong">
        {p.moTaNgan ? <p className="pub-gh-mo-ta pub-t-body">{p.moTaNgan}</p> : null}
        <CacBuoc hienTai={1} />
        {p.trangThai === "dang-tai" ? (
          <div className="pub-gh-trang-thai" role="status">
            <p className="pub-t-title">Đang tải giỏ hàng…</p>
            <ul className="pub-gh-khung" aria-hidden="true">
              <li />
              <li />
            </ul>
          </div>
        ) : p.trangThai === "loi" ? (
          <div className="pub-gh-trang-thai" role="alert">
            <p className="pub-gh-loi pub-t-title">
              <CircleAlert size={18} aria-hidden="true" /> Chưa tải được giỏ hàng.
            </p>
            <p className="pub-t-body">Giá khoá học đang không đọc được. Giỏ của ba mẹ vẫn còn trên máy này, vui lòng thử lại.</p>
            {p.onThuLai ? (
              <button type="button" className="pub-nut pub-nut--phu" onClick={p.onThuLai}>
                <span>Thử lại</span>
              </button>
            ) : (
              <Nut href="/gio-hang" kieu="phu">
                Thử lại
              </Nut>
            )}
          </div>
        ) : p.trangThai === "chua-dang-nhap" ? (
          <div className="pub-gh-trang-thai">
            <h2 className="pub-t-h2">ĐĂNG NHẬP ĐỂ THANH TOÁN</h2>
            <p className="pub-t-body">Giỏ hàng vẫn giữ nguyên. Ba mẹ đăng nhập để chọn học viên nhận khoá và thanh toán.</p>
            <Nut href="/login?callbackUrl=%2Fgio-hang" kieu="chinh">
              Đăng nhập
            </Nut>
          </div>
        ) : p.trangThai === "trong" ? (
          <div className="pub-gh-trang-thai pub-gh-trong">
            {p.soDongBoQua ? (
              <p className="pub-gh-can-xu-ly pub-t-small" role="alert">
                <TriangleAlert size={16} aria-hidden="true" /> {p.soDongBoQua} sản phẩm trong giỏ không còn bán trực tuyến nên đã được gỡ.
              </p>
            ) : null}
            <h2 className="pub-t-h2">GIỎ HÀNG ĐANG TRỐNG</h2>
            <p className="pub-t-lead">Giỏ lưu trên trình duyệt này. Ba mẹ chọn khoá online rồi thêm vào giỏ để thanh toán một lần.</p>
            <p className="pub-t-small">Khoá học tại trung tâm đăng ký qua tư vấn viên, không qua giỏ hàng.</p>
            <div className="pub-gh-hanh-dong">
              <Nut href="/khoa-online" kieu="toi">
                Xem khoá online
              </Nut>
            </div>
          </div>
        ) : (
          <div className="pub-gh-than">
            <div className="pub-gh-ds">
              {p.soDongBoQua ? (
                <p className="pub-gh-can-xu-ly pub-gh-banner pub-t-small" role="alert">
                  <TriangleAlert size={16} aria-hidden="true" /> {p.soDongBoQua} sản phẩm trong giỏ không còn bán trực tuyến nên đã được gỡ khỏi danh sách.
                </p>
              ) : null}
              <h2 className="pub-gh-nhom pub-t-h3">
                KHOÁ ONLINE <span className="pub-gh-nhom-dem">{p.dong.length}</span>
              </h2>
              <ul className="pub-gh-ul">
                {p.dong.map((d) => (
                  <DongGio key={d.id} d={d} onXoa={p.onXoa} />
                ))}
              </ul>
            </div>
            {p.tomTat ? <TomTat t={p.tomTat} hrefThanhToan={p.hrefThanhToan} nhan={nhanChinh} khoa={khoa} /> : null}
          </div>
        )}
      </div>
    </section>
  );
}
