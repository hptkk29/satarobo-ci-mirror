/**
 * Quà C: Robot giấy tự lắp — bản DẠNG KHỐI chuyển thể từ Robot Sata Robo chính thức (OD-08): thân xanh ngọc, mũ + tai nghe + ăng-ten cam,
 * khớp và bảng ngực tím, mặt màn hình xanh đậm với mắt xanh sáng, logo tròn và sticker CHÍNH THỨC. Không có nhân vật hay hình tải ngoài.
 * Hình vẽ theo đúng số đo mi-li-mét của `lib/…/tu-sach-robot-giay.ts` (SVG đặt `width` bằng mm ⇒ in đúng cỡ).
 *
 * Phân biệt đường cắt / gấp cả khi in ĐEN TRẮNG: mọi mảng màu lùi vào ≥ `LE_MAU` so với mép mặt, đường cắt LIỀN đậm, đường gấp NÉT ĐỨT
 * đen trên lót trắng.
 */
import { AN_TOAN_ROBOT_GIAY, BUOC_LAP, LE_MAU, MAU_ROBOT, ROBOT_GIAY, VAT_LIEU_ROBOT_GIAY, type LuoiHop, type Mat } from "@/lib/goc-gia-dinh/qua/tu-sach-robot-giay";
import { TrangA4 } from "./trang-a4";

const NET_CAT = { stroke: "#000000", strokeWidth: 0.6, fill: "none" } as const;
const NET_GAP = { stroke: "#000000", strokeWidth: 0.4, strokeDasharray: "2.4 1.8", fill: "none" } as const;
const LOT_GAP = { stroke: "#ffffff", strokeWidth: 1.4, fill: "none" } as const;
const { than: THAN, cam: CAM, tim: TIM, man: MAN, mat: MAT } = MAU_ROBOT;

function NenMat({ m, mau = THAN }: { m: Mat; mau?: string }) {
  return <rect className="tsq-mau" x={m.x + LE_MAU} y={m.y + LE_MAU} width={m.rong - 2 * LE_MAU} height={m.cao - 2 * LE_MAU} rx="2.5" fill={mau} />;
}

function TrangTriDau({ m }: { m: Mat }) {
  const cx = m.x + m.rong / 2;
  switch (m.ten) {
    case "truoc":
      return (
        <g data-mat="dau-truoc">
          <NenMat m={m} />
          <rect x={m.x + 5} y={m.y + 7} width={m.rong - 10} height={m.cao - 15} rx="9" fill={MAN} stroke={CAM} strokeWidth="1.8" />
          <ellipse cx={cx - 7} cy={m.y + 18} rx="3.6" ry="4.2" fill={MAT} />
          <ellipse cx={cx + 7} cy={m.y + 18} rx="3.6" ry="4.2" fill={MAT} />
          <path d={`M${cx - 4.5} ${m.y + 25} Q${cx} ${m.y + 29.5} ${cx + 4.5} ${m.y + 25}`} fill="none" stroke={MAT} strokeWidth="1.8" strokeLinecap="round" />
        </g>
      );
    case "trai":
    case "phai":
      return (
        <g data-mat={`dau-${m.ten}`}>
          <NenMat m={m} />
          <circle cx={cx} cy={m.y + 24} r="10" fill={CAM} />
          <circle cx={cx} cy={m.y + 24} r="5" fill={TIM} />
        </g>
      );
    case "tren":
      return (
        <g data-mat="dau-tren">
          <NenMat m={m} />
          <rect x={cx - 11} y={m.y + 9} width="22" height={m.cao - 18} rx="5" fill={CAM} />
        </g>
      );
    case "sau":
      return (
        <g data-mat="dau-sau">
          <NenMat m={m} />
          <text x={cx} y={m.y + m.cao / 2 + 1.6} textAnchor="middle" fontSize="4.6" fontWeight="700" fill={MAN}>
            SATA ROBO
          </text>
        </g>
      );
    default:
      return (
        <text x={cx} y={m.y + m.cao / 2} textAnchor="middle" fontSize="3.2" fill="#4b3f5c">
          Đáy đầu
        </text>
      );
  }
}

function TrangTriThan({ m }: { m: Mat }) {
  const cx = m.x + m.rong / 2;
  switch (m.ten) {
    case "truoc":
      return (
        <g data-mat="than-truoc">
          <NenMat m={m} />
          <rect x={cx - 17} y={m.y + 9} width="34" height="32" rx="6" fill={TIM} />
          <circle cx={cx} cy={m.y + 25} r="13.6" fill="#ffffff" />
          <image href="/brand/logo-satarobo-tron.png" x={cx - 13} y={m.y + 12} width="26" height="26" />
          <rect x={m.x + 5} y={m.y + m.cao - 13} width={m.rong - 10} height="5.5" rx="2" fill={TIM} />
        </g>
      );
    case "trai":
    case "phai":
      return (
        <g data-mat={`than-${m.ten}`}>
          <NenMat m={m} />
          <circle cx={cx} cy={m.y + 13} r="8" fill={CAM} />
          <circle cx={cx} cy={m.y + 13} r="3.6" fill={TIM} />
          <rect x={m.x + 5} y={m.y + m.cao - 13} width={m.rong - 10} height="5.5" rx="2" fill={TIM} />
        </g>
      );
    case "sau":
      return (
        <g data-mat="than-sau">
          <NenMat m={m} />
          <circle cx={cx} cy={m.y + 28} r="21" fill="#ffffff" />
          {/* Sticker CHÍNH THỨC của Sata Robo. */}
          <image href="/portal/sticker/chao.webp" x={cx - 15} y={m.y + 8} width="30" height="40" preserveAspectRatio="xMidYMid meet" />
          <text x={cx} y={m.y + m.cao - 5} textAnchor="middle" fontSize="4.2" fontWeight="700" fill={MAN}>
            SATA ROBO
          </text>
        </g>
      );
    case "tren":
      return (
        <g data-mat="than-tren">
          <NenMat m={m} />
          <circle cx={cx} cy={m.y + m.cao / 2} r="9" fill={TIM} />
        </g>
      );
    default:
      return (
        <text x={cx} y={m.y + m.cao / 2} textAnchor="middle" fontSize="3.2" fill="#4b3f5c">
          Đáy thân
        </text>
      );
  }
}

function HinhLuoi({ l, khoi }: { l: LuoiHop; khoi: "thân" | "đầu" }) {
  return (
    <svg className="tsq-svg" viewBox={`-1 -1 ${l.khung.rong + 2} ${l.khung.cao + 2}`} width={`${l.khung.rong + 2}mm`} height={`${l.khung.cao + 2}mm`} role="img" aria-label={`Lưới gấp khối ${khoi} của Robot giấy`}>
      {l.cacTai.map((t) => (
        <g key={t.so}>
          <polygon points={t.da.map((p) => p.join(",")).join(" ")} fill="#e9e4f0" />
          <text x={t.da.reduce((s, p) => s + p[0], 0) / 4} y={t.da.reduce((s, p) => s + p[1], 0) / 4 + 1.5} textAnchor="middle" fontSize="4.2" fill="#000000">
            {t.so}
          </text>
        </g>
      ))}
      {l.mat.map((m) => (khoi === "đầu" ? <TrangTriDau key={m.ten} m={m} /> : <TrangTriThan key={m.ten} m={m} />))}
      {l.netCat.map(([a, b], i) => (
        <line key={`c${i}`} data-net="cat" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} {...NET_CAT} />
      ))}
      {[...l.netGap, ...l.cacTai.map((t) => t.goc)].map(([a, b], i) => (
        <g key={`g${i}`}>
          <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} {...LOT_GAP} />
          <line data-net="gap" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} {...NET_GAP} />
        </g>
      ))}
    </svg>
  );
}

function ChuGiai() {
  return (
    <p className="tsq-chu-giai">
      Đường LIỀN đậm = cắt · Đường NÉT ĐỨT = gấp ra sau · Ô xám có số = tai bôi hồ. Khi in, chọn tỷ lệ 100% (kích thước thật) để các mảnh vừa nhau.
    </p>
  );
}

/** Hình trong MỘT nửa của mảnh gấp đôi (nửa kia in giống hệt để hai mặt đều có màu). */
function NuaManh({ ten, x, rong, cao }: { ten: string; x: number; rong: number; cao: number }) {
  const trong = rong - 2 * LE_MAU;
  const cx = x + rong / 2;
  if (ten === "Tay")
    return (
      <g>
        <rect x={cx - trong / 2} y={LE_MAU} width={trong} height="15" rx="5" fill={CAM} />
        <rect x={cx - trong / 2 + 1.5} y="17.5" width={trong - 3} height={cao - 32} rx="3" fill={THAN} />
        <rect x={cx - trong / 2} y={cao - 15} width={trong} height={15 - LE_MAU} rx="5.5" fill={TIM} />
      </g>
    );
  if (ten === "Chân")
    return (
      <g>
        <rect x={cx - trong / 2 + 2.5} y={LE_MAU} width={trong - 5} height="12" rx="4" fill={TIM} />
        <rect x={cx - trong / 2 + 2} y="14.5" width={trong - 4} height={cao - 30} rx="3" fill={THAN} />
        <rect x={cx - trong / 2} y={cao - 15} width={trong} height={15 - LE_MAU} rx="4.5" fill={CAM} />
      </g>
    );
  return (
    <g>
      <rect x={cx - 1.3} y="9" width="2.6" height={cao - 9 - LE_MAU} fill={CAM} />
      <circle cx={cx} cy={LE_MAU + 4.3} r="4.3" fill={CAM} />
      <line x1={x + 1} y1={cao - 10} x2={x + rong - 1} y2={cao - 10} stroke="#4b3f5c" strokeWidth="0.25" />
      <text x={cx} y={cao - 4} textAnchor="middle" fontSize="2.6" fill="#000000">
        dán
      </text>
    </g>
  );
}

function ManhPhang() {
  const manh = ROBOT_GIAY.manh.flatMap((m) => Array.from({ length: m.soManh }, (_, i) => ({ ...m, khoa: `${m.ten}-${i}` })));
  return (
    <div className="tsq-manh">
      {manh.map((m) => (
        <figure key={m.khoa}>
          <svg viewBox={`-1 -1 ${m.rong + 2} ${m.cao + 2}`} width={`${m.rong + 2}mm`} height={`${m.cao + 2}mm`} role="img" aria-label={`Mảnh ${m.ten}`} data-manh={m.ten}>
            <NuaManh ten={m.ten} x={0} rong={m.rong / 2} cao={m.cao} />
            <NuaManh ten={m.ten} x={m.rong / 2} rong={m.rong / 2} cao={m.cao} />
            <rect data-net="cat" x="0" y="0" width={m.rong} height={m.cao} rx="4" {...NET_CAT} />
            <line x1={m.rong / 2} y1="0" x2={m.rong / 2} y2={m.cao} {...LOT_GAP} />
            <line data-net="gap" x1={m.rong / 2} y1="0" x2={m.rong / 2} y2={m.cao} {...NET_GAP} />
          </svg>
          <figcaption>{m.ten}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export function QuaRobotGiay() {
  const tong = 4;
  return (
    <>
      <TrangA4 nhan="Robot giấy tự lắp" so={1} tong={tong}>
        <h2>Lắp Robot giấy của con</h2>
        <p>Robot Sata Robo phiên bản khối giấy: hai khối hộp (thân, đầu) cùng sáu mảnh dẹt (hai tay, hai chân, hai ăng-ten). Khoảng 45–60 phút, hợp với bé từ 6 tuổi khi có người lớn làm cùng.</p>
        <p className="tsq-an-toan">
          <b>An toàn:</b> {AN_TOAN_ROBOT_GIAY}
        </p>
        <h3>Chuẩn bị</h3>
        <ul>
          {VAT_LIEU_ROBOT_GIAY.map((v) => (
            <li key={v}>{v}</li>
          ))}
        </ul>
        <h3>Các bước</h3>
        <ol>
          {BUOC_LAP.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ol>
        <figure className="tsq-mau-robot">
          <img src="/portal/sticker/chao.webp" alt="Robot Sata Robo vẫy tay chào" />
          <figcaption>Robot Sata Robo. In đen trắng thì con tô theo hình này: thân xanh ngọc; mũ, tai và ăng-ten cam; khớp và bảng ngực tím.</figcaption>
        </figure>
      </TrangA4>
      <TrangA4 nhan="Robot giấy: khối thân" so={2} tong={tong}>
        <ChuGiai />
        <HinhLuoi l={ROBOT_GIAY.than} khoi="thân" />
      </TrangA4>
      <TrangA4 nhan="Robot giấy: khối đầu" so={3} tong={tong}>
        <ChuGiai />
        <HinhLuoi l={ROBOT_GIAY.dau} khoi="đầu" />
      </TrangA4>
      <TrangA4 nhan="Robot giấy: tay, chân, ăng-ten" so={4} tong={tong}>
        <ChuGiai />
        <ManhPhang />
      </TrangA4>
    </>
  );
}
