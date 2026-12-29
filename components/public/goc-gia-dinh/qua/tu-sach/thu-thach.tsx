/** Quà A: 30 thử thách — phần đề trước (mỗi trang 5 câu), đáp án + giải thích TÁCH trang ở cuối. */
import { deBai, THU_THACH, type DuLieu } from "@/lib/goc-gia-dinh/qua/tu-sach-thu-thach";
import { chiaNhom, LuoiO, LuoiRobot, TrangA4 } from "./trang-a4";
import { XemTungTo } from "./xem-tung-to";

const o = (chu: string, lop?: string) => ({ chu, lop });
const luoiChu = (dong: readonly (readonly (string | number | null)[])[]) => dong.map((h) => h.map((v) => o(v === null || v === "." ? "" : String(v))));
const toDen = (dong: readonly string[]) => dong.map((h) => [...h].map((c) => o("", c === "■" ? "den" : undefined)));

export function HinhThuThach({ du }: { du: DuLieu }) {
  switch (du.loai) {
    case "dem-o-vuong":
      return <LuoiO nhan="Lưới ô vuông" o={Array.from({ length: du.hang }, () => Array.from({ length: du.cot }, () => o("")))} />;
    case "dem-chu-nhat":
      return <LuoiO nhan="Băng giấy chia ô" o={[Array.from({ length: du.o }, () => o(""))]} />;
    case "dem-tam-giac": {
      const chan = Array.from({ length: du.duong + 2 }, (_, i) => 4 + (112 * i) / (du.duong + 1));
      return (
        <svg className="tsq-tam-giac" viewBox="0 0 120 84" role="img" aria-label={`Tam giác có ${du.duong} đoạn kẻ từ đỉnh xuống đáy`}>
          {chan.map((x) => (
            <line key={x} x1="60" y1="4" x2={x} y2="80" />
          ))}
          <line x1="4" y1="80" x2="116" y2="80" />
        </svg>
      );
    }
    case "dem-khoi":
    case "nhin-truoc":
      return <LuoiO nhan="Số khối ở mỗi ô" o={luoiChu(du.cao)} />;
    case "xoay-phai":
    case "soi-guong":
      return <LuoiO nhan="Hình ô đậm nhạt" o={toDen(du.luoi)} />;
    case "gap-hop": {
      const cot = Math.max(...du.mat.map((m) => m[0])) + 1;
      const hang = Math.max(...du.mat.map((m) => m[1])) + 1;
      return (
        <LuoiO
          nhan="Tấm bìa gấp hộp"
          o={Array.from({ length: hang }, (_, y) =>
            Array.from({ length: cot }, (_, x) => {
              const m = du.mat.find((k) => k[0] === x && k[1] === y);
              return m ? o(m[2]) : o("", "rong");
            }),
          )}
        />
      );
    }
    case "sudoku-4":
      return <LuoiO nhan="Ô số 4 × 4" o={du.luoi.map((h, y) => [...h].map((v, x) => o(v === "." ? "" : v, [x === 1 ? "vach-phai" : "", y === 1 ? "vach-duoi" : ""].join(" ").trim() || undefined)))} />;
    case "ma-phuong":
      return <LuoiO nhan="Bảng 3 × 3" o={luoiChu([0, 3, 6].map((i) => du.o.slice(i, i + 3)))} />;
    case "duong-ngan":
      return <LuoiO nhan="Lưới đường: kiến đi từ góc dưới bên trái tới góc trên bên phải" o={Array.from({ length: du.doc }, () => Array.from({ length: du.ngang }, () => o("")))} />;
    case "robot":
      return <LuoiRobot ban={du.ban} anTram />;
    default:
      return null;
  }
}

const SAO = (n: number) => "★".repeat(n) + "☆".repeat(3 - n);
const NHOM = ["6-7", "8-9", "10-12"] as const;
/** Khung «Dùng worksheet»: chỉ nói lại những gì bộ quà đã nói (đề ở trang đầu, đáp án tách ở trang cuối, không chấm điểm). */
const CACH_DUNG_TO = [
  "In tờ này (hoặc cả bộ) ra giấy A4 để con viết câu trả lời.",
  "Ba mẹ đọc đề cùng con, để con nói cách nghĩ trước khi mở đáp án.",
  "Bấm «Xem đáp án» khi con đã thử: mở đúng đáp án và lời giải của nhóm tuổi đang làm.",
  "Mỗi ngày một, hai câu. Tuổi chỉ là gợi ý: con thích câu nào làm câu đó.",
] as const;

export function QuaThuThach() {
  const trangDe = NHOM.flatMap((n) => chiaNhom(THU_THACH.filter((c) => c.nhom === n), 5).map((ds) => ({ nhom: n, ds })));
  const trangDap = NHOM.map((n) => ({ nhom: n, ds: THU_THACH.filter((c) => c.nhom === n) }));
  const tong = trangDe.length + trangDap.length;
  const stt = (id: string) => THU_THACH.findIndex((c) => c.id === id) + 1;
  const cacTo = [
    ...trangDe.map((t, i) => ({ ngan: String(i + 1).padStart(2, "0"), day: `đề, bé ${t.nhom} tuổi` })),
    ...trangDap.map((t, i) => ({ ngan: String(trangDe.length + i + 1).padStart(2, "0"), day: `đáp án, bé ${t.nhom} tuổi` })),
  ];
  return (
    <XemTungTo cacTo={cacTo} cachDung={CACH_DUNG_TO} capDapAn={trangDe.map((t) => trangDe.length + NHOM.indexOf(t.nhom) + 1)}>
      {trangDe.map((t, i) => (
        <TrangA4 key={i} nhan="30 thử thách tư duy" so={i + 1} tong={tong}>
          <h2>Bé {t.nhom} tuổi</h2>
          {i === 0 ? <p className="tsq-ghi">Mỗi ngày một, hai câu. Ba mẹ đọc đề cùng con, để con nói cách nghĩ trước khi mở đáp án ở các trang cuối. Tuổi chỉ là gợi ý: con thích câu nào làm câu đó.</p> : null}
          <ol className="tsq-cau" start={stt(t.ds[0]!.id)}>
            {t.ds.map((c) => (
              <li key={c.id}>
                <p className="tsq-cau-ten">
                  <b>{c.ten}</b>
                  <span>
                    {c.kyNang} · <span aria-label={`độ khó ${c.doKho} trên 3`}>{SAO(c.doKho)}</span>
                  </span>
                </p>
                <div className="tsq-cau-than">
                  <p>{deBai(c.du)}</p>
                  <HinhThuThach du={c.du} />
                </div>
                <p className="tsq-tra-loi">Con trả lời:</p>
              </li>
            ))}
          </ol>
        </TrangA4>
      ))}
      {trangDap.map((t, i) => (
        <TrangA4 key={t.nhom} nhan="Đáp án" so={trangDe.length + i + 1} tong={tong}>
          <h2>Đáp án — bé {t.nhom} tuổi</h2>
          <ol className="tsq-dap" start={stt(t.ds[0]!.id)}>
            {t.ds.map((c) => (
              <li key={c.id}>
                <b>
                  {c.ten}: {c.dapAn}.
                </b>{" "}
                {c.giai}
              </li>
            ))}
          </ol>
        </TrangA4>
      ))}
    </XemTungTo>
  );
}
