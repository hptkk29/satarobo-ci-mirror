import { danhSachTinTucDto, type BaiTinTucDto } from "@/lib/public-site/bindings/tin-tuc-dto";
import { TheBai } from "../the-bai";
import "../pub3-tin-tuc.css";

/** Bài hiện ngay: 1 bài nổi bật + 8 bài (hai nhóm «lớn + 3 ngang»). Các bài sau ẩn tới khi bấm «Xem thêm» (checkbox + nhãn, không JS; nội dung vẫn có trong HTML). */
const SO_HIEN_NGAY = 9;
const SO_BAI_MOI_NHOM = 4;

export function Luoi({ props, data }: { props: { tieuDe: string; nhanXemThem: string; nhanThuGon: string; rong: string }; data: Readonly<Record<string, unknown>> }) {
  const d = danhSachTinTucDto.parse(data["tin-tuc.danh-sach"]);
  if (d.bai.length === 0) {
    return (
      <section className="pub-khoi pub-tt-luoi-khoi">
        <div className="pub-khoi-trong">
          <h2 className="pub-tt-an-nhan">{props.tieuDe}</h2>
          <p className="pub-tt-rong pub-t-body-l">{props.rong}</p>
        </div>
      </section>
    );
  }
  const [noiBat, ...con] = d.bai;
  const nhom: BaiTinTucDto[][] = [];
  for (let i = 0; i < con.length; i += SO_BAI_MOI_NHOM) nhom.push(con.slice(i, i + SO_BAI_MOI_NHOM));
  // Chỉ số toàn cục của bài (bài nổi bật = 0) ⇒ bài từ thứ SO_HIEN_NGAY trở đi bị ẩn tới khi «Xem thêm».
  const coAn = d.bai.length > SO_HIEN_NGAY;
  const an = (chiSo: number) => (chiSo >= SO_HIEN_NGAY ? " pub-tt-the--an" : "");
  return (
    <section className="pub-khoi pub-tt-luoi-khoi">
      <div className="pub-khoi-trong">
        <h2 className="pub-tt-an-nhan">{props.tieuDe}</h2>
        {/* Checkbox «Xem thêm» CHỈ có khi có bài bị ẩn (> SO_HIEN_NGAY). Quy tắc bàn phím: ô vô hình CHỈ nằm trong thứ tự Tab khi NHÃN-NÚT của nó đang hiện (tiêu điểm hiện trên nhãn, `:focus-visible ~ .pub-tt-them-nut`):
            mở rồi ⇒ nhãn đổi thành «Thu gọn» (vẫn hiện, bật/tắt lại được); đang lọc chuyên mục ⇒ cả nhãn lẫn ô bị `display:none` (ra khỏi thứ tự Tab). Tên truy cập lấy từ NHÃN (đổi theo trạng thái). */}
        {coAn ? <input type="checkbox" id="pub-tt-them" className="pub-tt-radio" /> : null}
        <div className="pub-tt-luoi">
          <TheBai b={noiBat!} lopThem="pub-tt-the--noi-bat" sizes="(max-width: 1023px) 100vw, 820px" uuTien />
          {nhom.map((g, k) => {
            const dau = 1 + k * SO_BAI_MOI_NHOM; // chỉ số toàn cục của bài đầu nhóm
            const [lon, ...ngang] = g;
            const hetAn = dau >= SO_HIEN_NGAY;
            return (
              <div key={lon!.slug} className={`pub-tt-nhom${k % 2 === 1 ? " pub-tt-nhom--dao" : ""}${hetAn ? " pub-tt-nhom--an" : ""}`}>
                <TheBai b={lon!} lopThem={`pub-tt-the--lon${an(dau)}`} sizes="(max-width: 1023px) 100vw, 620px" />
                {ngang.length > 0 ? (
                  <div className="pub-tt-nhom-ben">
                    {ngang.map((b, j) => (
                      <TheBai key={b.slug} b={b} lopThem={`pub-tt-the--ngang${an(dau + 1 + j)}`} sizes="200px" />
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        {coAn ? (
          <label htmlFor="pub-tt-them" className="pub-nut pub-nut--phu pub-tt-them-nut">
            <span className="pub-tt-them-mo">{props.nhanXemThem}</span>
            <span className="pub-tt-them-dong">{props.nhanThuGon}</span>
          </label>
        ) : null}
      </div>
    </section>
  );
}
