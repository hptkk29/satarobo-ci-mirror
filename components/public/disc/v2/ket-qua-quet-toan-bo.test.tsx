// @vitest-environment jsdom
/**
 * [GGD-KQ-QUET] Lần thứ HAI cùng một loại lỗi (QA L6-02, rồi L7-01/L7-03/C2–C6): mỗi lần vá một mục thì mục khác còn câu trái điểm. Ca này
 * không canh từng mục mà quét TOÀN BỘ đầu ra: lấy MỌI chuỗi chữ engine trả cho lượt chấm THẬT; chuỗi nào không nằm trong danh sách ĐƯỢC
 * PHÉP (ghi TAY cho từng dạng điểm, theo đường dẫn trường) thì KHÔNG câu nào của nó được có mặt trên màn web và trên mọi trang hồ sơ.
 * Trường chữ mới sinh ra sau này tự bị cấm cho tới khi được khai. Danh sách được phép cũng phải CÓ MẶT (đối chứng dương).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { engineThat } from "@/lib/disc/engine-that";
import { chamCongKhai } from "@/lib/disc/ket-qua-cong-khai/cham";
import type { KetQuaCongKhai, KetQuaMotNguoi, MaNhom } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { KHONG_TACH_DUOC_CAP, MOT_NUA_CAP_DUOI_GIUA_THANG, NOI_BAT_DUOI_GIUA_THANG, docTheoDiem } from "@/lib/disc/chu-theo-diem";
import { chuCuaKhoi, tachCau, trangHoSoCuaCon, type TrangHoSo } from "@/lib/goc-gia-dinh/qua/disc-ho-so";
import { doCau, NAM_MAU, traLoi } from "@/lib/goc-gia-dinh/qua/disc-ho-so.mau";
import { CAU_KHONG_CHAN_DOAN, KetQuaV2 } from "./ket-qua";
import { MoManRobot as MoManRobotTomTat, coMoMan as coMoManTomTat } from "./mo-man-robot";
import { rutTomTat } from "@/lib/disc/ket-qua-cong-khai/tom-tat";
import type { KetQuaCongKhai as KQDayDu } from "@/lib/disc/ket-qua-cong-khai/kieu";

// HF4 (W1): màn lộ diện nhận bản TÓM TẮT (máy chủ rút bằng `rutTomTat`, đúng đường `/api/disc/ket-qua`). Test vẫn chấm bằng engine thật rồi rút như máy chủ.
const coMoMan = (k: KQDayDu) => coMoManTomTat(rutTomTat(k));
const MoManRobot = ({ ketQua, onXem }: { ketQua: KQDayDu; onXem: () => void }) => <MoManRobotTomTat ketQua={rutTomTat(ketQua)} onXem={onXem} />;

vi.mock("@/components/public/goc-gia-dinh/khoi-nhan-qua", () => ({ KhoiNhanQua: () => null }));
afterEach(cleanup);

type Duoc = Extract<KetQuaMotNguoi, { ok: true }>;
type Diem = readonly [number, number, number, number];
const NHOM = ["D", "I", "S", "C"] as const;
/** Bộ mầm non: 5 câu mỗi xu hướng, thang 5 mức ⇒ điểm là bội của 5 (đủ để dựng 90, 95, 45, 40/30/20/10). Bộ ba/mẹ: 6 câu ⇒ bội của 1/24. */
const CON = { namSinh: NAM_MAU - 4, bacHoc: "MN" } as const;

/** Đáp án cho đúng điểm muốn có: dồn mức cao vào các câu đầu, phần lẻ ở một câu, còn lại mức thấp nhất (tránh «trả lời phẳng»). */
function dapAn(maBoDe: string, muon: Diem) {
  const { cau, max } = doCau(maBoDe);
  const buoc = max - 1;
  return traLoi(maBoDe, (t, thu) => {
    const soCau = cau.filter((c) => c.truc === t).length;
    const tong = Math.round((muon[NHOM.indexOf(t)]! / 100) * soCau * buoc);
    return 1 + Math.max(0, Math.min(buoc, tong - thu * buoc));
  });
}

function cham(con: Diem, ph: Diem): KetQuaCongKhai {
  const boPH = engineThat.chonBoDe({ vai: "PH", namSinh: NAM_MAU - 35, namNay: NAM_MAU })!;
  const boHS = engineThat.chonBoDe({ vai: "HS", ...CON, namNay: NAM_MAU })!;
  const r = chamCongKhai({ con: CON, bai: { phuHuynh: { maBoDe: boPH.ma, traLoi: dapAn(boPH.ma, ph) }, hocSinh: { maBoDe: boHS.ma, traLoi: dapAn(boHS.ma, con) } } }, engineThat, NAM_MAU);
  if (!r.ok || !r.ketQua.hocSinh.ok || !r.ketQua.phuHuynh.ok) throw new Error(`không chấm được ${con.join("/")} + ${ph.join("/")}`);
  return r.ketQua;
}
const diemCua = (k: Duoc) => NHOM.map((m) => Math.round(k.diem[m] * 10) / 10);

const gon = (s: string) => s.replace(/\s+/g, " ").trim();
const cauCua = (s: string) => tachCau(gon(s)).filter((c) => c.length >= 12);

/** MỌI chuỗi chữ của một đối tượng kết quả, kèm đường dẫn trường. */
function moiChuoi(x: unknown, duong: string): [string, string][] {
  if (typeof x === "string") return [[duong, x]];
  if (Array.isArray(x)) return x.flatMap((v, i) => moiChuoi(v, `${duong}.${i}`));
  if (x && typeof x === "object") return Object.entries(x).flatMap(([k, v]) => moiChuoi(v, `${duong}.${k}`));
  return [];
}
/** Nhãn cố định (tên xu hướng, tên Robot, mã) và câu nói về LƯỢT LÀM BÀI — không phải nhận định về người chọn theo điểm. */
const LA_NHAN = /\.(ma|ten|nhanVat|vai|loai|viTri|lyDo)$|\.(cauRao|thongBao|canhBao\.\d+)$/;

type Phep = {
  /** «Thường trông / thế mạnh / chỗ cần để ý» (+ tình huống và ba câu hỏi ở bài của con). */
  phanMot: boolean;
  /** Đoạn «pha» (chỉ bài của con). */
  pha: boolean;
  /** Lời khuyên (con) / «khi quá tải, thử tập thêm» (ba/mẹ). */
  loiKhuyen: boolean;
  /** Xu hướng được bày đoạn ở «Đọc về cả bốn» (chỉ bài của con). */
  the: readonly MaNhom[];
  tieuDe: string;
  /** Tên Robot ở đầu màn (chỉ bài của con). */
  robot: readonly string[];
  cauThay: string | null;
};

const R = { D: "Rô Xung Phong", I: "Rô Kể Chuyện", S: "Rô Giữ Nhịp", C: "Rô Tỉ Mỉ" } as const;
const DEU_TD = "Bốn xu hướng khá cân bằng";
const DUOI = (n: number | string): Omit<Phep, "the"> => ({ phanMot: false, pha: false, loiKhuyen: false, tieuDe: `Chưa xu hướng nào tới giữa thang (cao nhất ${n}/100)`, robot: [], cauThay: NOI_BAT_DUOI_GIUA_THANG });
const MOT = (ten: string, robot: string, the: readonly MaNhom[]): Phep => ({ phanMot: true, pha: false, loiKhuyen: true, tieuDe: `Xu hướng nổi bật: ${ten}`, robot: [robot], cauThay: null, the });
const BA_DINH: Phep = { phanMot: false, pha: false, loiKhuyen: true, tieuDe: "Chủ động, Ảnh hưởng và Ổn định bằng điểm nhau, cùng cao nhất (100/100)", robot: [R.D, R.I, R.S], cauThay: KHONG_TACH_DUOC_CAP, the: ["D", "I", "S"] };

/** Bảy dạng đề bắt buộc (6) + đối chứng, cộng dạng để MỖI xu hướng một lần là thấp nhất duy nhất. */
const DANG_CON: readonly (readonly [string, Diem, Phep])[] = [
  ["đề: 100/100/100/90", [100, 100, 100, 90], BA_DINH],
  ["đề: 4×100", [100, 100, 100, 100], { phanMot: true, pha: false, loiKhuyen: false, tieuDe: DEU_TD, robot: [], cauThay: null, the: [] }],
  ["đề: 100/0/0/0", [100, 0, 0, 0], MOT("Chủ động", R.D, ["D"])],
  ["đề: 100/100/0/0", [100, 100, 0, 0], { phanMot: true, pha: false, loiKhuyen: true, tieuDe: "Chủ động và Ảnh hưởng bằng điểm nhau, cùng cao nhất (100/100)", robot: [R.D, R.I], cauThay: null, the: ["D", "I"] }],
  ["đề: 40/30/20/10", [40, 30, 20, 10], { ...DUOI(40), the: [] }],
  ["đề: 100/100/100/0", [100, 100, 100, 0], BA_DINH],
  ["D thấp nhất duy nhất: 90/100/100/100", [90, 100, 100, 100], { ...BA_DINH, tieuDe: "Ảnh hưởng, Ổn định và Cẩn trọng bằng điểm nhau, cùng cao nhất (100/100)", robot: [R.I, R.S, R.C], the: ["I", "S", "C"] }],
  ["I thấp nhất duy nhất: 100/90/100/100", [100, 90, 100, 100], { ...BA_DINH, tieuDe: "Chủ động, Ổn định và Cẩn trọng bằng điểm nhau, cùng cao nhất (100/100)", robot: [R.D, R.S, R.C], the: ["D", "S", "C"] }],
  ["S thấp nhất duy nhất: 100/100/90/100", [100, 100, 90, 100], { ...BA_DINH, tieuDe: "Chủ động, Ảnh hưởng và Cẩn trọng bằng điểm nhau, cùng cao nhất (100/100)", robot: [R.D, R.I, R.C], the: ["D", "I", "C"] }],
  ["đối chứng: pha có thứ tự rõ 100/95/20/10", [100, 95, 20, 10], { phanMot: true, pha: true, loiKhuyen: true, tieuDe: "Chủ động dẫn đường, Ảnh hưởng đi kèm", robot: [R.D, R.I], cauThay: null, the: ["D", "I"] }],
  ["hai xu hướng đứng nhì bằng nhau 100/95/95/0", [100, 95, 95, 0], { ...MOT("Chủ động", R.D, ["D", "I", "S"]), phanMot: false, cauThay: KHONG_TACH_DUOC_CAP }],
  ["một nửa cặp dưới giữa thang 50/45/10/0", [50, 45, 10, 0], { ...MOT("Chủ động", R.D, ["D"]), phanMot: false, cauThay: MOT_NUA_CAP_DUOI_GIUA_THANG }],
  ["đối chứng: phân bố thường 75/50/25/0", [75, 50, 25, 0], MOT("Chủ động", R.D, ["D", "I"])],
  ["đối chứng: đúng giữa thang 50/0/0/0", [50, 0, 0, 0], MOT("Chủ động", R.D, ["D"])],
  ["đồng đỉnh dưới giữa thang 45/45/0/0", [45, 45, 0, 0], { ...DUOI(45), the: [] }],
  ["ba đồng đỉnh dưới giữa thang 45/45/45/0 (cặp tuỳ ý cũng không được gán Robot)", [45, 45, 45, 0], { ...DUOI(45), the: [] }],
  ["phổ đều dưới giữa thang 25×4", [25, 25, 25, 25], { ...DUOI(25), the: [] }],
  ["bốn trục đều 0", [0, 0, 0, 0], { ...DUOI(0), the: [] }],
];

type PhepPH = { phanMot: boolean; choCanDeY: boolean; tuMinh: boolean; tieuDe: string; cauThay: string | null };
const PH_MOT = (ten: string): PhepPH => ({ phanMot: true, choCanDeY: true, tuMinh: true, tieuDe: `Xu hướng nổi bật: ${ten}`, cauThay: null });
const DANG_PH: readonly (readonly [string, Diem, PhepPH])[] = [
  ["4×100 (C6: không có đoạn nói về «trẻ đang lớn»)", [100, 100, 100, 100], { phanMot: true, choCanDeY: false, tuMinh: false, tieuDe: DEU_TD, cauThay: null }],
  // Chênh 8,3 (≥ 8) nên engine xếp «pha», không phải phổ đều.
  ["100/100/100/91.7 (ba đồng đỉnh)", [100, 100, 100, 91.7], { phanMot: false, choCanDeY: false, tuMinh: true, tieuDe: "Chủ động, Ảnh hưởng và Ổn định bằng điểm nhau, cùng cao nhất (100/100)", cauThay: KHONG_TACH_DUOC_CAP }],
  ["phổ đều có ba trục bằng đỉnh 100/100/100/95.8", [100, 100, 100, 95.8], { phanMot: true, choCanDeY: false, tuMinh: false, tieuDe: DEU_TD, cauThay: null }],
  ["100/0/0/0", [100, 0, 0, 0], PH_MOT("Chủ động")],
  ["100/100/0/0", [100, 100, 0, 0], { ...PH_MOT("x"), tieuDe: "Chủ động và Ảnh hưởng bằng điểm nhau, cùng cao nhất (100/100)" }],
  ["33.3/25/16.7/8.3", [33.3, 25, 16.7, 8.3], { phanMot: false, choCanDeY: false, tuMinh: false, tieuDe: "Chưa xu hướng nào tới giữa thang (cao nhất 33.3/100)", cauThay: NOI_BAT_DUOI_GIUA_THANG }],
  ["100/100/100/0", [100, 100, 100, 0], { phanMot: false, choCanDeY: false, tuMinh: true, tieuDe: BA_DINH.tieuDe, cauThay: KHONG_TACH_DUOC_CAP }],
];

const BON_THE = (k: Duoc, the: readonly MaNhom[]) => k.bonNhom.flatMap((l, i) => (the.includes(l.ma) ? [`con.bonNhom.${i}.than`, `con.bonNhom.${i}.choCanDeY`] : []));

/** Tách đầu ra web thành ba vùng: bài của con, phần ba/mẹ, chỗ khác nhịp. */
function veWeb(kq: KetQuaCongKhai) {
  render(<KetQuaV2 ketQua={kq} onLamBaiConLai={() => {}} />);
  const goc = screen.getByTestId("disc-v2-ket-qua");
  const muc = (ten: string) => Array.from(goc.querySelectorAll("details")).find((d) => d.querySelector("summary")!.textContent === ten);
  // Phần ba/mẹ là một tab riêng (không còn là mục gập): tách bằng mã vùng, thiếu vùng thì ca phải đỏ chứ không lặng lẽ quét rỗng.
  const phu = goc.querySelector('[data-testid="disc-v2-phan-ba-me"]')!;
  expect(phu).not.toBeNull();
  const ghep = muc("Ba mẹ và con: chỗ khác nhịp");
  const ban = goc.cloneNode(true) as HTMLElement;
  ban.querySelector('[data-testid="disc-v2-phan-ba-me"]')!.remove();
  for (const d of Array.from(ban.querySelectorAll("details"))) {
    if (d.querySelector("summary")!.textContent === "Ba mẹ và con: chỗ khác nhịp") d.remove();
  }
  // Nối từng nút chữ bằng khoảng trắng: tiêu đề và đoạn kề nhau không dính thành một «câu».
  const chu = (el: Node | undefined): string => {
    if (!el) return "";
    if (el.nodeType === 3) return el.textContent ?? "";
    return Array.from(el.childNodes).map(chu).join(el instanceof HTMLElement && el.tagName === "P" ? "" : " ");
  };
  return { goc, con: gon(chu(ban)), phu: gon(chu(phu)), ghep: gon(chu(ghep)) };
}
const chuHoSo = (trang: readonly TrangHoSo[]) => trang.map((p) => gon(p.khoi.flatMap(chuCuaKhoi).join(" ")));

/** Câu của chuỗi BỊ CẤM không được có mặt (trừ khi chính câu đó cũng nằm trong chuỗi được phép); chuỗi được phép phải có mặt. */
function soi(nhan: string, chuoi: readonly [string, string][], duocPhep: ReadonlySet<string>, dauRa: readonly [string, string][], loi: string[]) {
  const cauDuoc = new Set(chuoi.filter(([d]) => duocPhep.has(d)).flatMap(([, v]) => cauCua(v)));
  for (const [duong, v] of chuoi) {
    if (LA_NHAN.test(duong) || duocPhep.has(duong)) continue;
    for (const c of cauCua(v)) {
      if (cauDuoc.has(c)) continue;
      for (const [noi, chu] of dauRa) if (chu.includes(c)) loi.push(`${nhan} · ${noi} · LỘ ${duong}: ${c.slice(0, 70)}`);
    }
  }
}

describe("[GGD-KQ-QUET-01] bài của con: quét mọi chuỗi engine trên web và mọi trang hồ sơ", () => {
  it.each(DANG_CON)("%s", (_ten, muon, phep) => {
    const kq = cham(muon, [100, 0, 0, 0]);
    const k = kq.hocSinh as Duoc;
    expect(diemCua(k)).toEqual([...muon]); // điểm chấm THẬT đúng dạng đang thử
    const web = veWeb(kq);
    const trang = trangHoSoCuaCon(kq, k, "", "RAO");
    const pdf = chuHoSo(trang);
    const chuoi = moiChuoi(k, "con");
    const noiBat = k.noiBat.map((n) => k.bonNhom.findIndex((l) => l.ma === n.ma));
    const duoc = new Set<string>([
      ...(phep.phanMot ? ["con.trongNhuTheNao", "con.diemManh", "con.choCanDeY", ...k.cauHoiToiNay.map((_, i) => `con.cauHoiToiNay.${i}`), ...noiBat.map((i) => `con.bonNhom.${i}.bieuHien`)] : []),
      // Tầng ĐIỂM THẤP (Owner 02/12): máy chủ gắn 3 gợi ý chung đã duyệt — được hiện, kể cả khi bài không «phanMot».
      ...(k.goiYChung?.length ? k.goiYChung.map((_, i) => `con.goiYChung.${i}.noiDung`) : []),
      ...(phep.pha ? ["con.pha.tieuDe", "con.pha.than"] : []),
      ...(phep.loiKhuyen ? [...moiChuoi(k.loiKhuyen, "con.loiKhuyen").map(([d]) => d), "con.noiBat.0.motDong"] : []),
      ...BON_THE(k, phep.the),
    ]);
    const loi: string[] = [];
    soi("con", chuoi, duoc, [["web", web.con], ...pdf.map((c, i): [string, string] => [`hồ sơ trang ${i + 1}`, c])], loi);
    expect(loi).toEqual([]);

    // Đối chứng dương: thứ được phép phải HIỆN (web; riêng đoạn của từng xu hướng được phép thì có cả ở hồ sơ trừ thẻ đứng đầu bị bỏ vì trùng).
    const thieu = chuoi.filter(([d, v]) => duoc.has(d) && !d.endsWith(".motDong") && !/\.bieuHien$/.test(d) && !web.con.includes(gon(v))).map(([d]) => d);
    expect(thieu).toEqual([]);

    // Dòng đầu, tên Robot, câu thay.
    expect(document.getElementById("dv2-kq-td")!.textContent).toBe(phep.tieuDe);
    expect(screen.queryByTestId("disc-v2-ten-robot")?.textContent ?? "").toBe(phep.robot.join(" + "));
    expect(web.goc.querySelectorAll(".dv2-kq-anh img")).toHaveLength(phep.robot.length || 4);
    const bia = trang[0]!.khoi.find((x) => x.k === "bia")!;
    expect(bia.k === "bia" && bia.ma).toHaveLength(phep.robot.length || 4);
    expect(bia.k === "bia" && bia.phu.startsWith(phep.robot.length ? `${phep.robot.join(" + ")} · ` : phep.tieuDe)).toBe(true);
    for (const c of [NOI_BAT_DUOI_GIUA_THANG, MOT_NUA_CAP_DUOI_GIUA_THANG, KHONG_TACH_DUOC_CAP]) {
      expect([c.slice(0, 40), web.con.includes(c), pdf.join(" ").includes(c)]).toEqual([c.slice(0, 40), c === phep.cauThay, c === phep.cauThay]);
    }
    // Trang «đồng hành» chỉ khi có lời khuyên.
    expect(trang.some((p) => p.dau === "dong-hanh")).toBe(phep.loiKhuyen);

    // Cặp câu trái nhau theo CÂU CHỮ (kể cả chữ giao diện tự viết).
    const tatCa = [web.con, ...pdf].join(" ").replace(CAU_KHONG_CHAN_DOAN, "");
    expect(tatCa).not.toContain("Nhẹ ở nhóm này");
    if (!phep.pha) expect(tatCa).not.toMatch(/dẫn đường|đi kèm/);
    if (phep.tieuDe.includes("bằng điểm nhau")) expect(tatCa).not.toMatch(/\(xu hướng đứng đầu\)|đứng đầu bảng|Xu hướng nổi bật|Phần 1 đã/);
    if (phep.cauThay === NOI_BAT_DUOI_GIUA_THANG) {
      expect(tatCa).not.toMatch(/Xu hướng nổi bật|quá tải|cản đường|quyết đoán|Thử nói|Nên tránh|Việc tối nay|đứng đầu bảng|\(xu hướng đứng đầu\)/);
      // Không GÁN Robot nào: đầu màn và trang bìa không nêu tên. (Trang 2 vẫn xếp đủ bốn thẻ «tên Robot · xu hướng (điểm)».)
      expect([web.con, pdf[0]].join(" ")).not.toMatch(/Rô /);
      expect(web.goc.querySelector('[aria-label="Ba ý chính"]')).toBeNull();
      expect(screen.queryByTestId("disc-v2-ba-y")).toBeNull();
    }
  });

  it("đối chứng dương: engine VẪN đưa đúng các câu QA đã thấy — chữ vắng là do lớp trình bày", () => {
    const a = cham([100, 100, 100, 90], [100, 0, 0, 0]).hocSinh as Duoc;
    expect(a.bonNhom.find((l) => l.ma === "C")!.than).toContain("Nhẹ ở nhóm này");
    expect(a.pha!.tieuDe).toBe("Chủ động dẫn đường, Ảnh hưởng đi kèm");
    const b = cham([40, 30, 20, 10], [100, 0, 0, 0]).hocSinh as Duoc;
    expect(b.loiKhuyen!.khiCangThang).toContain("Quá tải");
    expect(b.loiKhuyen!.noiTheNao).toContain("cản đường");
    expect(b.loiKhuyen!.kyNangThem).toContain("quyết đoán");
  });
});

describe("[GGD-KQ-QUET-02] phần của ba/mẹ: cùng cách quét", () => {
  it.each(DANG_PH)("%s", (_ten, muon, phep) => {
    const kq = cham([100, 0, 0, 0], muon);
    const k = kq.phuHuynh as Duoc;
    expect(diemCua(k)).toEqual([...muon]);
    const web = veWeb(kq);
    const duoc = new Set<string>([
      ...(phep.phanMot ? ["ph.trongNhuTheNao", "ph.diemManh"] : []),
      ...(k.goiYChung?.length ? k.goiYChung.map((_, i) => `ph.goiYChung.${i}.noiDung`) : []),
      ...(phep.choCanDeY ? ["ph.choCanDeY"] : []),
      ...(phep.tuMinh ? moiChuoi(k.tuMinh, "ph.tuMinh").map(([d]) => d) : []),
    ]);
    const chuoi = moiChuoi(k, "ph");
    const loi: string[] = [];
    soi("ba/mẹ", chuoi, duoc, [["web", web.phu]], loi);
    expect(loi).toEqual([]);
    expect(chuoi.filter(([d, v]) => duoc.has(d) && !web.phu.includes(gon(v))).map(([d]) => d)).toEqual([]);
    expect(web.phu).toContain(phep.tieuDe);
    for (const c of [NOI_BAT_DUOI_GIUA_THANG, MOT_NUA_CAP_DUOI_GIUA_THANG, KHONG_TACH_DUOC_CAP]) expect(web.phu.includes(c)).toBe(c === phep.cauThay);
    expect(web.phu).not.toMatch(/trẻ đang lớn|Nhẹ ở nhóm này/);
    if (!phep.tieuDe.includes("dẫn đường")) expect(web.phu).not.toMatch(/dẫn đường|đi kèm/);
    if (phep.cauThay === NOI_BAT_DUOI_GIUA_THANG) expect(web.phu).not.toMatch(/Xu hướng nổi bật|quá tải|Thử tập thêm/);
  });

  it("đối chứng dương C6: engine VẪN đưa «trẻ đang lớn» cho bài của người lớn phổ đều; bài của CON giữ nguyên đoạn đó", () => {
    const kq = cham([100, 100, 100, 100], [100, 100, 100, 100]);
    expect((kq.phuHuynh as Duoc).choCanDeY).toContain("trẻ đang lớn");
    expect(veWeb(kq).con).toContain(gon((kq.hocSinh as Duoc).choCanDeY));
  });
});

describe("[GGD-KQ-QUET-03] «chỗ khác nhịp» (câu về hành vi của hai người) đi theo điểm", () => {
  /** [tên, con, ba/mẹ, xu hướng được bày; `null` = bỏ cả mục] */
  const CA: readonly (readonly [string, Diem, Diem, readonly string[] | null])[] = [
    ["con dưới giữa thang", [40, 30, 20, 10], [100, 0, 0, 0], null],
    ["ba/mẹ dưới giữa thang", [100, 0, 0, 0], [33.3, 25, 16.7, 8.3], null],
    ["đối chứng: mỗi bên một đỉnh", [100, 0, 0, 0], [0, 0, 100, 0], ["Chủ động", "Ổn định"]],
    ["chỗ vênh lớn nhất mà cả hai bên đều dưới giữa thang bị bỏ", [100, 0, 0, 0], [100, 41.7, 0, 0], null],
  ];
  it.each(CA)("%s", (_ten, con, ph, mong) => {
    const kq = cham(con, ph);
    expect(kq.ghepDoi).not.toBeNull(); // đối chứng: engine có đưa mục này
    const web = veWeb(kq);
    const pdf = chuHoSo(trangHoSoCuaCon(kq, kq.hocSinh as Duoc, "", "RAO")).join(" ");
    const g = kq.ghepDoi!;
    const hien = g.choVenh.filter((v) => web.ghep.includes(gon(v.choBoMe))).map((v) => v.ten);
    expect(hien).toEqual(mong ?? []);
    expect(web.ghep === "").toBe(mong === null);
    for (const v of g.choVenh) expect([v.ten, pdf.includes(gon(v.choBoMe))]).toEqual([v.ten, !!mong?.includes(v.ten)]);
    if (mong === null) {
      expect(pdf).not.toContain(gon(g.moTa));
      if (g.ratGiongNhau) expect(`${web.goc.textContent} ${pdf}`).not.toContain(gon(g.ratGiongNhau));
    }
  });
});

/**
 * Màn lộ diện Robot là nơi bày chữ theo điểm THỨ BA (sau màn kết quả và tệp hồ sơ). Soi bằng CÙNG bảng kỳ vọng ghi tay `DANG_CON`, hai lớp:
 *  a) quét mọi chuỗi engine (cả bài ba/mẹ, chỗ khác nhịp, bảng bốn nhóm): ngoài tiêu đề cặp pha (khi được phép) KHÔNG câu nào được hiện;
 *  b) thế giới đóng: MỖI nút chữ trên màn phải thuộc danh sách cho phép — chữ giao diện tự viết thêm cũng bị bắt.
 */
const CHU_GIAO_DIEN_LO_DIEN = ["Kết quả của con", "Bỏ qua hiệu ứng", "Robot tính cách của con là", "Xem kết quả của con", "Linh vật Sata Robo chính thức"] as const;
const MA_CUA = new Map<string, MaNhom>(NHOM.map((m) => [R[m], m]));

function cacNutChu(goc: Node): string[] {
  if (goc.nodeType === 3) return gon(goc.textContent ?? "") ? [gon(goc.textContent!)] : [];
  return Array.from(goc.childNodes).flatMap(cacNutChu);
}

describe("[GGD-KQ-QUET-04] màn lộ diện Robot: cùng cách quét", () => {
  it("bảng dạng điểm có đủ sáu dạng đề bắt buộc", () => {
    const ten = DANG_CON.map(([t]) => t);
    for (const t of ["đề: 100/100/100/90", "đề: 4×100", "đề: 100/0/0/0", "đề: 100/100/0/0", "đề: 40/30/20/10", "đề: 100/100/100/0"]) expect(ten).toContain(t);
  });

  it.each(DANG_CON)("%s", (_ten, muon, phep) => {
    const kq = cham(muon, [100, 0, 0, 0]);
    const k = kq.hocSinh as Duoc;
    expect(diemCua(k)).toEqual([...muon]);
    // Không được gọi tên Robot nào ⇒ không có màn.
    expect(coMoMan(kq)).toBe(phep.robot.length > 0);
    if (phep.robot.length === 0) return;

    render(<MoManRobot ketQua={kq} onXem={() => {}} />);
    const man = screen.getByTestId("disc-v2-mo-man");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(phep.robot.join(" + "));
    expect(man.querySelectorAll(".g2-robot")).toHaveLength(phep.robot.length);
    expect(man.querySelectorAll(".g2-robot img")).toHaveLength(phep.robot.length);
    expect(gon(man.textContent!)).toContain(phep.tieuDe);
    for (const c of k.canhBao) expect(gon(man.textContent!)).toContain(gon(c));

    // a) chuỗi engine.
    const chuoi = [...moiChuoi(k, "con"), ...moiChuoi(kq.phuHuynh, "ph"), ...moiChuoi(kq.ghepDoi, "ghep"), ...moiChuoi(kq.nhom, "nhom")];
    const loi: string[] = [];
    soi("lộ diện", chuoi, new Set(phep.pha ? ["con.pha.tieuDe"] : []), [["màn", cacNutChu(man).join(" ")]], loi);
    expect(loi).toEqual([]);

    // b) thế giới đóng.
    const duocHien = new Set<string>(
      [
        ...CHU_GIAO_DIEN_LO_DIEN,
        phep.robot.join(" + "),
        phep.tieuDe,
        k.canhBao.join(" "),
        k.cauRao,
        CAU_KHONG_CHAN_DOAN,
        ...phep.robot,
        ...phep.robot.map((r) => MA_CUA.get(r)!),
      ].map(gon),
    );
    expect(cacNutChu(man).filter((c) => !duocHien.has(c))).toEqual([]);
  });
});

/** QA N-12: đồng đỉnh thì mục gập nào dùng lời khuyên (viết cho MỘT xu hướng) cũng phải nói lại viết cho ai, ngay trong mục. */
describe("[GGD-KQ-N12] ghi chú «viết cho xu hướng X» đứng cạnh từng mục gập dùng lời của X", () => {
  const CAU = /Phần gợi ý này viết cho xu hướng/g;
  it.each(DANG_CON)("%s", (_ten, muon) => {
    const kq = cham(muon, [100, 0, 0, 0]);
    const k = kq.hocSinh as Duoc;
    const ghiChu = docTheoDiem(k, kq.nhom).ghiChuDongDinh;
    const web = veWeb(kq);
    const loiRieng = moiChuoi(k.loiKhuyen ?? {}, "lk").flatMap(([, v]) => cauCua(v));
    const gap = Array.from(web.goc.querySelectorAll("details")).filter((d) => d.querySelector("summary")!.textContent !== "Ba mẹ và con: chỗ khác nhịp");
    const dungLoiRieng = gap.filter((d) => loiRieng.some((c) => gon(d.textContent!).includes(c)));
    if (!ghiChu) {
      for (const d of gap) expect(d.textContent!.match(CAU)).toBeNull();
      return;
    }
    expect(dungLoiRieng.length).toBeGreaterThanOrEqual(3); // đối chứng: đúng là có mục dùng lời riêng để mà soi
    for (const d of gap) expect([d.querySelector("summary")!.textContent, d.textContent!.split(ghiChu).length - 1]).toEqual([d.querySelector("summary")!.textContent, dungLoiRieng.includes(d) ? 1 : 0]);
  });
  // Ô «Việc tối nay» và khối «Ba ý» đứng NGOÀI mục gập: cùng luật. Gỡ hết khối đã soi mà còn sót câu lời riêng là có chỗ mới chưa ai canh.
  const NGOAI_GAP = '[data-testid="disc-v2-viec-toi-nay"], section[aria-label="Ba ý chính"]';
  it.each(DANG_CON)("ngoài mục gập · %s", (_ten, muon) => {
    const kq = cham(muon, [100, 0, 0, 0]);
    const k = kq.hocSinh as Duoc;
    const ghiChu = docTheoDiem(k, kq.nhom).ghiChuDongDinh;
    const web = veWeb(kq);
    const loiRieng = moiChuoi(k.loiKhuyen ?? {}, "lk").flatMap(([, v]) => cauCua(v));
    const coLoiRieng = (el: Element) => loiRieng.some((c) => gon(el.textContent!).includes(c));
    const khoi = Array.from(web.goc.querySelectorAll(NGOAI_GAP));
    const ten = (el: Element) => el.getAttribute("data-testid") ?? el.getAttribute("aria-label");
    if (ghiChu) {
      expect(khoi.filter(coLoiRieng).map(ten).sort()).toEqual(["Ba ý chính", "disc-v2-viec-toi-nay"]); // đối chứng: cả hai khối đều dùng lời riêng
      for (const el of khoi) expect([ten(el), el.textContent!.split(ghiChu).length - 1]).toEqual([ten(el), coLoiRieng(el) ? 1 : 0]);
    } else for (const el of khoi) expect(el.textContent!.match(CAU)).toBeNull();
    const conLai = web.goc.cloneNode(true) as HTMLElement;
    for (const el of Array.from(conLai.querySelectorAll(`details, [data-testid="disc-v2-phan-ba-me"], ${NGOAI_GAP}`))) el.remove();
    expect(loiRieng.filter((c) => gon(conLai.textContent!).includes(c))).toEqual([]);
  });
  it("đối chứng dương: trong bảng dạng điểm có dạng đồng đỉnh viết được lời khuyên", () => {
    const k = cham([100, 100, 100, 90], [100, 0, 0, 0]);
    expect(docTheoDiem(k.hocSinh as Duoc, k.nhom).ghiChuDongDinh).toMatch(CAU);
  });
});

/** Cùng luật N-12 cho TỆP HỒ SƠ phụ huynh giữ lại: trang nào dùng lời khuyên (viết cho MỘT xu hướng) phải nói viết cho ai ngay trên trang đó. */
describe("[GGD-KQ-N12-HS] hồ sơ tải về: trang dùng lời của X nói rõ viết cho xu hướng X", () => {
  it.each(DANG_CON)("%s", (_ten, muon) => {
    const kq = cham(muon, [100, 0, 0, 0]);
    const k = kq.hocSinh as Duoc;
    const cd = docTheoDiem(k, kq.nhom);
    const trang = trangHoSoCuaCon(kq, k, "", "RAO");
    const chuTrang = chuHoSo(trang);
    const loiRieng = moiChuoi(k.loiKhuyen ?? {}, "lk").flatMap(([, v]) => cauCua(v));
    const dung = chuTrang.map((c, i) => [i, c] as const).filter(([, c]) => loiRieng.some((cau) => c.includes(cau)));
    if (!cd.loiKhuyen) {
      expect(dung.map(([i]) => i)).toEqual([]);
      return;
    }
    expect(dung.length).toBeGreaterThanOrEqual(1); // đối chứng: đúng là có trang dùng lời riêng
    const choAi = `viết cho xu hướng ${cd.vietCho!.ten} (${cd.vietCho!.nhanVat}), một trong các xu hướng cùng điểm cao nhất`;
    const theoDauBang = `theo xu hướng đứng đầu bảng của lượt làm này: ${cd.vietCho!.ten}`;
    for (const [i, c] of dung) {
      expect([i, c.includes(choAi)]).toEqual([i, cd.dongDinh]);
      expect([i, c.includes(theoDauBang)]).toEqual([i, !cd.dongDinh]);
    }
  });
  it("đối chứng dương: bảng dạng điểm có đủ cả dạng đồng đỉnh lẫn dạng một đỉnh viết được lời khuyên", () => {
    const loai = DANG_CON.map(([, muon]) => {
      const k = cham(muon, [100, 0, 0, 0]);
      const cd = docTheoDiem(k.hocSinh as Duoc, k.nhom);
      return cd.loiKhuyen ? (cd.dongDinh ? "dong-dinh" : "mot-dinh") : "khong";
    });
    expect(loai.filter((x) => x === "dong-dinh").length).toBeGreaterThanOrEqual(4);
    expect(loai.filter((x) => x === "mot-dinh").length).toBeGreaterThanOrEqual(3);
  });
});
