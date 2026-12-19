"use client";
/**
 * Giao diện «Đưa Robot về trạm năng lượng». Mọi LUẬT nằm ở engine thuần `lib/goc-gia-dinh/tro-choi` — component này chỉ xếp khối và phát lại từng bước.
 * Dùng cho 12 màn công khai ở /tu-sach và các màn nâng cao trong bộ quà. Không cần đăng nhập; tiến độ chỉ lưu trên máy người chơi.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  chayChuongTrinh,
  docBanDo,
  khoaO,
  soKhoi,
  trangThaiDau,
  SO_LAN_LAP,
  THAN_LAP_TOI_DA,
  type KetQuaChay,
  type Khoi,
  type Lenh,
  type ManChoi,
} from "@/lib/goc-gia-dinh/tro-choi/engine";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";
import "@/app/(public)/pub-design/tu-sach-tro-choi.css";

const CONG_CU = "robot-nang-luong";
const NHIP_MS = 420;
export const TRE_CUON_KHI_THANG_MS = 450;

const TEN_LENH: Readonly<Record<Lenh, string>> = { tien: "Tiến", trai: "Quay trái", phai: "Quay phải" };
const DAU_LENH: Readonly<Record<Lenh, string>> = { tien: "↑", trai: "↶", phai: "↷" };
const TEN_HUONG = ["lên trên", "sang phải", "xuống dưới", "sang trái"] as const;

type TienDo = { xong: number[]; dang: number };

/** Tiến độ đã nhớ trên máy này (màn đã qua + màn đang đứng); `null` khi chưa chơi hoặc máy không cho đọc. */
export function docTienDo(khoa: string): TienDo | null {
  try {
    const o = JSON.parse(window.localStorage.getItem(khoa) ?? "null") as Partial<TienDo> | null;
    if (!o || !Array.isArray(o.xong)) return null;
    return { xong: o.xong.filter((n): n is number => Number.isInteger(n)), dang: Number.isInteger(o.dang) ? (o.dang as number) : 0 };
  } catch {
    return null;
  }
}

function ghiTienDo(khoa: string, td: TienDo) {
  try {
    window.localStorage.setItem(khoa, JSON.stringify(td));
  } catch {
    /* chế độ riêng tư / bộ nhớ đầy: vẫn chơi được, chỉ không nhớ tiến độ */
  }
}

export type TroChoiRobotProps = {
  man: readonly ManChoi[];
  /** Khoá localStorage riêng cho từng bộ màn. */
  khoaTienDo: string;
  /** Cộng vào số màn khi gửi đo lường, để bộ màn nâng cao không lẫn với 12 màn công khai. */
  lechBuocDo?: number;
  /** Gọi mỗi lần thắng một màn. */
  onThang?: (so: number) => void;
  /** Báo số màn đang đứng (thanh trên của màn chơi toàn màn hình in «Màn x / n»). */
  onDoiMan?: (so: number) => void;
};

export function TroChoiRobot({ man, khoaTienDo, lechBuocDo = 0, onThang, onDoiMan }: TroChoiRobotProps) {
  const [viTri, setViTri] = useState(0);
  const [xong, setXong] = useState<number[]>([]);
  const [chuongTrinh, setChuongTrinh] = useState<Khoi[]>([]);
  /** Chỉ số khối lặp đang được thêm lệnh vào; `null` = thêm lệnh ra ngoài. */
  const [lapMo, setLapMo] = useState<number | null>(null);
  const [kq, setKq] = useState<KetQuaChay | null>(null);
  /** Số bước đã phát lại. 0 = Robot đang ở vạch xuất phát. */
  const [daPhat, setDaPhat] = useState(0);
  const [tuChay, setTuChay] = useState(false);
  const daBatDau = useRef(new Set<number>());
  const san = useRef<HTMLDivElement>(null);
  const oBao = useRef<HTMLDivElement>(null);
  const nutSang = useRef<HTMLButtonElement>(null);
  /** Điện thoại: nút Chạy nằm dưới sân. Sân khuất phía trên thì kéo về để thấy Robot đi. */
  const hienSan = () => {
    const el = san.current;
    if (el && el.getBoundingClientRect().top < 72) el.scrollIntoView?.({ block: "start" });
  };

  const m = man[viTri]!;
  const banDo = docBanDo(m.ban);
  useEffect(() => {
    onDoiMan?.(m.so);
  }, [m.so, onDoiMan]);
  /** Khi danh sách lệnh bị giới hạn chiều cao (điện thoại), thêm khối thì khối mới nhất phải nằm trong tầm mắt. */
  const dsLenh = useRef<HTMLOListElement>(null);
  const soKhoiTruoc = useRef(0);
  useEffect(() => {
    const el = dsLenh.current;
    const so = soKhoi(chuongTrinh);
    if (el && so > soKhoiTruoc.current) el.scrollTop = el.scrollHeight;
    soKhoiTruoc.current = so;
  }, [chuongTrinh]);

  useEffect(() => {
    const td = docTienDo(khoaTienDo);
    if (!td) return;
    setXong(td.xong);
    const i = man.findIndex((x) => x.so === td.dang);
    if (i >= 0) setViTri(i);
  }, [khoaTienDo, man]);

  const datLaiRobot = useCallback(() => {
    setKq(null);
    setDaPhat(0);
    setTuChay(false);
  }, []);

  const doiMan = (i: number) => {
    setViTri(i);
    setChuongTrinh([]);
    setLapMo(null);
    datLaiRobot();
    ghiTienDo(khoaTienDo, { xong, dang: man[i]!.so });
  };

  const xongPhat = kq !== null && daPhat >= kq.buoc.length;

  // Phát lại từng bước
  useEffect(() => {
    if (!tuChay || !kq || daPhat >= kq.buoc.length) return;
    const h = window.setTimeout(() => setDaPhat((d) => d + 1), NHIP_MS);
    return () => window.clearTimeout(h);
  }, [tuChay, kq, daPhat]);

  // Ghi nhận thắng ĐÚNG khi Robot đã đi tới trạm trên màn hình
  const daGhiThang = useRef<KetQuaChay | null>(null);
  useEffect(() => {
    if (!kq?.thang || !xongPhat || daGhiThang.current === kq) return;
    daGhiThang.current = kq;
    const moi = xong.includes(m.so) ? xong : [...xong, m.so];
    setXong(moi);
    ghiTienDo(khoaTienDo, { xong: moi, dang: m.so });
    ghiSuKien("game_complete", { tinhNang: "tu-sach", congCu: CONG_CU, buoc: lechBuocDo + m.so });
    onThang?.(m.so);
  }, [kq, xongPhat, xong, m.so, khoaTienDo, lechBuocDo, onThang]);

  const batDauChay = (): KetQuaChay => {
    const r = chayChuongTrinh(m, chuongTrinh);
    setKq(r);
    setDaPhat(0);
    if (r.buoc.length && !daBatDau.current.has(m.so)) {
      daBatDau.current.add(m.so);
      ghiSuKien("game_start", { tinhNang: "tu-sach", congCu: CONG_CU, buoc: lechBuocDo + m.so });
    }
    return r;
  };
  const chay = () => {
    hienSan();
    batDauChay();
    setLapMo(null);
    setTuChay(true);
  };
  const tungBuoc = () => {
    hienSan();
    setTuChay(false);
    if (!kq || xongPhat) {
      const r = batDauChay();
      setDaPhat(r.buoc.length ? 1 : 0);
    } else setDaPhat((d) => d + 1);
  };

  const dung = soKhoi(chuongTrinh);
  const hetCho = dung >= m.gioiHan;
  const khoiMo = lapMo === null ? null : chuongTrinh[lapMo];
  const lapDangMo = khoiMo && typeof khoiMo !== "string" ? khoiMo : null;
  const lapDay = !!lapDangMo && lapDangMo.than.length >= THAN_LAP_TOI_DA;
  const lapRong = chuongTrinh.some((k) => typeof k !== "string" && k.than.length === 0);

  const sua = (moi: Khoi[]) => {
    setChuongTrinh(moi);
    datLaiRobot();
  };
  const themLenh = (l: Lenh) => {
    if (hetCho) return;
    if (lapDangMo) {
      if (lapDay) return;
      sua(chuongTrinh.map((k, i) => (i === lapMo && typeof k !== "string" ? { ...k, than: [...k.than, l] } : k)));
    } else sua([...chuongTrinh, l]);
  };
  const themLap = () => {
    // cần chỗ cho khối lặp + ít nhất một lệnh bên trong
    if (dung + 2 > m.gioiHan) return;
    sua([...chuongTrinh, { lap: 2, than: [] }]);
    setLapMo(chuongTrinh.length);
  };
  const doiSoLan = (i: number, n: number) => sua(chuongTrinh.map((k, j) => (j === i && typeof k !== "string" ? { ...k, lap: n } : k)));
  const xoaKhoi = (i: number) => {
    setLapMo(null);
    sua(chuongTrinh.filter((_, j) => j !== i));
  };
  const xoaLenhTrongLap = (i: number, t: number) =>
    sua(chuongTrinh.map((k, j) => (j === i && typeof k !== "string" ? { ...k, than: k.than.filter((_, x) => x !== t) } : k)));
  const xoaCuoi = () => {
    if (lapDangMo && lapDangMo.than.length) xoaLenhTrongLap(lapMo!, lapDangMo.than.length - 1);
    else if (chuongTrinh.length) xoaKhoi(chuongTrinh.length - 1);
  };

  const phim = (e: React.KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const lenh: Lenh | null = e.key === "ArrowUp" ? "tien" : e.key === "ArrowLeft" ? "trai" : e.key === "ArrowRight" ? "phai" : null;
    if (lenh) {
      e.preventDefault();
      themLenh(lenh);
    } else if (e.key === "Backspace") {
      e.preventDefault();
      xoaCuoi();
    }
  };

  const buocHien = kq && daPhat > 0 ? kq.buoc[daPhat - 1] : undefined;
  const robot = buocHien?.tt ?? trangThaiDau(banDo);
  const thang = !!kq?.thang && xongPhat;
  const thua = !!kq && !kq.thang && xongPhat;
  const sau = viTri + 1 < man.length ? viTri + 1 : null;

  // Thắng trên điện thoại: ô báo nằm DƯỚI bảng lệnh, ngoài khung nhìn ⇒ đưa nó + nút «Sang màn» vào tầm mắt và đặt tiêu điểm vào nút.
  // Chờ một nhịp ngắn cho Robot đi nốt bước cuối (CSS 0,32s); ai chọn giảm chuyển động thì không có gì để chờ và không cuộn mượt.
  useEffect(() => {
    if (!thang) return;
    const giam = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const h = window.setTimeout(
      () => {
        oBao.current?.scrollIntoView?.({ block: "nearest", behavior: giam ? "auto" : "smooth" });
        nutSang.current?.focus({ preventScroll: true });
      },
      giam ? 0 : TRE_CUON_KHI_THANG_MS,
    );
    return () => window.clearTimeout(h);
  }, [thang, kq]);
  const [tx, ty] = banDo.tram.split(",").map(Number) as [number, number];

  return (
    <div className="tc" data-testid="tro-choi-robot">
      <nav className="tc-man" aria-label="Chọn màn chơi">
        {man.map((x, i) => (
          <button
            key={x.so}
            type="button"
            className={"tc-so" + (i === viTri ? " dang" : "") + (xong.includes(x.so) ? " xong" : "")}
            aria-current={i === viTri ? "step" : undefined}
            aria-label={`Màn ${x.so}: ${x.ten}${xong.includes(x.so) ? " (đã qua)" : ""}`}
            onClick={() => doiMan(i)}
          >
            {x.so}
          </button>
        ))}
      </nav>

      <div className="tc-khung">
        <div className="tc-trai">
          <p className="tc-ten">
            <b>
              Màn {m.so}. {m.ten}
            </b>
            <span>{m.goiY}</span>
          </p>
          <div
            className="tc-san"
            role="img"
            aria-label={`Sân ${banDo.cao} hàng ${banDo.rong} cột. Robot ở hàng ${robot.y + 1} cột ${robot.x + 1}, nhìn ${TEN_HUONG[robot.huong]}. Trạm năng lượng ở hàng ${ty + 1} cột ${tx + 1}. Chướng ngại: ${
              [...banDo.tuong].map((o) => o.split(",").map(Number) as [number, number]).map(([x, y]) => `hàng ${y + 1} cột ${x + 1}`).join("; ") || "không có"
            }.`}
            ref={san}
            style={{ gridTemplateColumns: `repeat(${banDo.rong}, 1fr)`, maxWidth: `${banDo.rong * 64}px`, "--tc-ti-le": banDo.rong / banDo.cao } as React.CSSProperties}
          >
            {Array.from({ length: banDo.cao }, (_, y) =>
              Array.from({ length: banDo.rong }, (_, x) => {
                const o = khoaO(x, y);
                const iPin = banDo.pin.indexOf(o);
                const conPin = iPin >= 0 && !(robot.pin & (1 << iPin));
                return (
                  <span key={o} className={"tc-o" + (banDo.tuong.has(o) ? " tuong" : "") + (o === banDo.tram ? " tram" : "")} data-o={o}>
                    {o === banDo.tram ? <span aria-hidden="true">⚡</span> : null}
                    {conPin ? <i className="tc-pin" aria-hidden="true" /> : null}
                  </span>
                );
              }),
            )}
            <span
              className={"tc-robot" + (thua ? " loi" : "")}
              style={{ width: `${100 / banDo.rong}%`, height: `${100 / banDo.cao}%`, transform: `translate(${robot.x * 100}%, ${robot.y * 100}%)` }}
              data-testid="tc-robot"
              data-o={khoaO(robot.x, robot.y)}
              data-huong={robot.huong}
            >
              <img src={thang ? "/portal/sticker/an-mung.webp" : "/portal/sticker/chao.webp"} alt="" width={64} height={64} />
              <span className="tc-mui" style={{ transform: `rotate(${robot.huong * 90}deg)` }} aria-hidden="true">
                <i />
              </span>
            </span>
          </div>
          <p className="tc-chu-thich">
            Mũi tên cam là hướng Robot đang nhìn. Ô sọc là chướng ngại.{banDo.pin.length ? " Chấm xanh là pin, nhặt được thì càng hay." : ""}
          </p>
        </div>

        <div className="tc-phai" role="group" aria-label="Xếp khối lệnh" onKeyDown={phim}>
          <p className="tc-dem">
            <b>Chương trình của con</b>
            <span>
              {dung}/{m.gioiHan} khối
            </span>
          </p>
          <ol className="tc-ct" aria-label="Các khối lệnh đã xếp" ref={dsLenh}>
            {chuongTrinh.length === 0 ? <li className="tc-trong">Bấm các nút bên dưới để xếp lệnh.</li> : null}
            {chuongTrinh.map((k, i) =>
              typeof k === "string" ? (
                <li key={i}>
                  <button type="button" className={"tc-khoi" + (buocHien?.khoi === i ? " sang" : "")} onClick={() => xoaKhoi(i)} aria-label={`Xoá khối ${i + 1}: ${TEN_LENH[k]}`}>
                    <span aria-hidden="true">{DAU_LENH[k]}</span> {TEN_LENH[k]} <i aria-hidden="true">×</i>
                  </button>
                </li>
              ) : (
                <li key={i} className={"tc-lap" + (lapMo === i ? " mo" : "") + (buocHien?.khoi === i ? " sang" : "")}>
                  <div className="tc-lap-dau">
                    <span>Lặp</span>
                    <div role="group" aria-label={`Số lần lặp của khối ${i + 1}`}>
                      {SO_LAN_LAP.map((n) => (
                        <button key={n} type="button" aria-pressed={k.lap === n} onClick={() => doiSoLan(i, n)}>
                          {n}
                        </button>
                      ))}
                    </div>
                    <span>lần</span>
                    <button type="button" className="tc-bo" onClick={() => xoaKhoi(i)} aria-label={`Xoá khối lặp ${i + 1}`}>
                      ×
                    </button>
                  </div>
                  <div className="tc-lap-than">
                    {k.than.map((l, t) => (
                      <button
                        key={t}
                        type="button"
                        className={"tc-khoi" + (buocHien?.khoi === i && buocHien.trongLap === t ? " sang" : "")}
                        onClick={() => xoaLenhTrongLap(i, t)}
                        aria-label={`Xoá lệnh ${t + 1} trong khối lặp: ${TEN_LENH[l]}`}
                      >
                        <span aria-hidden="true">{DAU_LENH[l]}</span> {TEN_LENH[l]} <i aria-hidden="true">×</i>
                      </button>
                    ))}
                    <button type="button" className="tc-lap-nut" aria-pressed={lapMo === i} onClick={() => setLapMo(lapMo === i ? null : i)}>
                      {lapMo === i ? "Xong khối lặp" : "Thêm lệnh vào lặp"}
                    </button>
                  </div>
                </li>
              ),
            )}
          </ol>

          <div className="tc-bang" role="group" aria-label="Thêm lệnh">
            {(["tien", "trai", "phai"] as const).map((l) => (
              <button key={l} type="button" className="tc-them" disabled={hetCho || lapDay} onClick={() => themLenh(l)}>
                <span aria-hidden="true">{DAU_LENH[l]}</span>
                {TEN_LENH[l]}
              </button>
            ))}
            {m.choLap ? (
              <button type="button" className="tc-them" disabled={dung + 2 > m.gioiHan || !!lapDangMo} onClick={themLap}>
                <span aria-hidden="true">⟳</span>
                Lặp
              </button>
            ) : null}
          </div>
          <div className="tc-dieu-khien">
            <button type="button" className="btn btn-acc" onClick={chay} disabled={lapRong}>
              ▶ Chạy
            </button>
            <button type="button" className="btn btn-line" onClick={tungBuoc} disabled={lapRong}>
              Từng bước
            </button>
            <button type="button" className="btn btn-line" onClick={datLaiRobot} disabled={!kq}>
              Về vạch xuất phát
            </button>
            <button
              type="button"
              className="btn btn-line"
              onClick={() => {
                setLapMo(null);
                sua([]);
              }}
              disabled={!chuongTrinh.length}
            >
              Xoá hết
            </button>
          </div>
          <p className="tc-phim">Dùng bàn phím: ↑ tiến, ← → quay, Backspace xoá khối cuối.</p>
          <div ref={oBao} className={"tc-bao" + (thang ? " thang" : thua || (kq && !kq.buoc.length) ? " thua" : "")} role="status" aria-live="polite">
            {lapRong ? <p>Khối lặp đang trống: thêm ít nhất một lệnh vào trong.</p> : null}
            {thang ? (
              <>
                <p>
                  <b>Robot đã tới trạm năng lượng!</b> Dùng {dung} khối{kq.tongPin ? `, nhặt ${kq.pinNhat}/${kq.tongPin} pin` : ""}.
                </p>
                {sau !== null ? (
                  <button ref={nutSang} type="button" className="btn btn-acc" onClick={() => doiMan(sau)}>
                    Sang màn {man[sau]!.so} →
                  </button>
                ) : (
                  <p>Con đã đi hết các màn ở đây. Có thể chơi lại và thử dùng ít khối hơn.</p>
                )}
              </>
            ) : null}
            {kq && !kq.thang && (xongPhat || !kq.buoc.length) ? <p>{kq.loiNhan}</p> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
