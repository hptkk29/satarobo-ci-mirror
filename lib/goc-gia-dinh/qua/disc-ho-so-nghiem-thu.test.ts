/**
 * [GGD-NT] SINH HỒ SƠ NGHIỆM THU CHUYÊN MÔN (OD-02) từ DỮ LIỆU THẬT — không chép tay nội dung.
 *   Ghi tệp:  GHI_NGHIEM_THU=1 pnpm exec vitest run lib/goc-gia-dinh/qua/disc-ho-so-nghiem-thu.test.ts
 * Chạy thường chỉ kiểm bộ sinh còn chạy được và đủ độ phủ, KHÔNG ghi gì.
 * Phải là tệp test: chỉ ở đây engine máy chủ nạp được, và lưới [ENG-P09] không cho mã thường đọc `engine-goc`.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { chamCongKhai } from "@/lib/disc/ket-qua-cong-khai/cham";
import { hoSoRobotChung } from "@/lib/disc/ket-qua-cong-khai/noi-dung-qua";
import type { KetQuaCongKhai, KetQuaMotNguoi } from "@/lib/disc/ket-qua-cong-khai/kieu";
import { engineThat } from "@/lib/disc/engine-that";
import { CAU_KHONG_CHAN_DOAN } from "@/components/public/disc/v2/ket-qua";
import { CAM_NANG, CAU_RAO_CAM_NANG, THONG_DIEP_THE, THU_THACH, TINH_HUONG } from "./disc-noi-dung";
import { CHI_GHI_DIEM_MAN, GIUA_THANG, KHONG_TACH_DUOC_CAP, MOT_NUA_CAP_DUOI_GIUA_THANG, NOI_BAT_DUOI_GIUA_THANG } from "@/lib/disc/chu-theo-diem";
import { CHI_GHI_DIEM, chuCuaKhoi, doanPhan1, NGUONG_CHEP_CUM, phuCum, tachCau as tachCauHoSo, trangHoSoCuaCon } from "./disc-ho-so";
import { DANG_MAU, ketQuaMau, LUA_MAU, mucCua, NAM_MAU, TEN_DANG, traLoi, type DangMau } from "./disc-ho-so.mau";
import { BO_QUA_SUC_KHOE, THOI_QUEN_MAU } from "./suc-khoe";
import { CAM_NANG as CAM_NANG_SK, DONG_CHO_MO_NGUON, NGUON_CAM_NANG } from "./suc-khoe-cam-nang";
import { LICH_30_NGAY, THE_HOAT_DONG } from "./suc-khoe-hoat-dong";
import { deBai, THU_THACH as THU_THACH_TS } from "./tu-sach-thu-thach";
import { HOAT_DONG_STEM } from "./tu-sach-stem";
import { BAI_KHONG_MAY } from "./tu-sach-khong-may";
import { HIEN_THI_CHUAN_WHO } from "@/lib/suc-khoe/cong-cu/cau-hinh";
import { nhanWho } from "@/lib/suc-khoe/cong-cu/who/dien-giai";
import { laNguonChuaDuyet, NHAN_CHUA_DUYET } from "@/lib/suc-khoe/cong-cu/trinh-bay";

const GOC = process.cwd();
const RA = join(GOC, "docs/goc-gia-dinh/nghiem-thu");
const GHI = process.env.GHI_NGHIEM_THU === "1";
const o = (s: string) => s.replace(/\|/g, "\\|").replace(/\s*\n\s*/g, " ");
const O_DUYET = "☐ Duyệt ☐ Sửa ☐ Bỏ";
const bang = (cot: string[], dong: string[][]) => [`| ${cot.join(" | ")} |`, `|${cot.map(() => "---").join("|")}|`, ...dong.map((d) => `| ${d.map(o).join(" | ")} |`)].join("\n");
const bangDuyet = (cot: string[], dong: string[][]) => bang([...cot, "Người chuyên môn", "Ban lãnh đạo"], dong.map((d) => [...d, O_DUYET, O_DUYET]));

function ghi(ten: string, noiDung: string) {
  if (!GHI) return;
  mkdirSync(RA, { recursive: true });
  writeFileSync(join(RA, ten), `${noiDung.trim()}\n`, "utf8");
}

const DAU = (tieuDe: string) => `# ${tieuDe}

> **TỆP SINH BẰNG SCRIPT — đừng sửa tay nội dung.** Sinh lại: \`GHI_NGHIEM_THU=1 pnpm exec vitest run lib/goc-gia-dinh/qua/disc-ho-so-nghiem-thu.test.ts\`.
> Trạng thái: **CHƯA AI KÝ DUYỆT.** Mỗi dòng có ô cho người chuyên môn và cho Ban lãnh đạo; đánh dấu một ô, nếu «Sửa» ghi câu đề nghị bên dưới bảng.
> Người chuyên môn: ____________  ngày ______ · Ban lãnh đạo: ____________  ngày ______`;

// ── Nguồn của từng câu DISC: dò câu trong chính các tệp config của engine ─────────────────────────
const THU_MUC_CONFIG = "lib/disc/engine-goc/config";
const CONFIG = readdirSync(join(GOC, THU_MUC_CONFIG))
  .filter((f) => f.endsWith(".ts"))
  .map((f) => ({ f, dong: readFileSync(join(GOC, THU_MUC_CONFIG, f), "utf8").split(/\r?\n/) }));

/** Engine thay đại từ lúc chạy ⇒ so bằng các ĐOẠN không chứa đại từ; lấy đoạn dài nhất tìm được. */
function nguonCua(cau: string): string {
  const doan = cau
    .split(/(?<![\p{L}])(?:con|Con|bé|Bé|bạn|Bạn|bố mẹ|Bố mẹ|ba mẹ|Ba mẹ)(?![\p{L}])/u)
    .map((d) => d.trim().replace(/^[,.;:]+|[,.;:]+$/g, "").trim())
    .filter((d) => d.length >= 12)
    .sort((a, b) => b.length - a.length);
  for (const d of doan) {
    const khoa = d.slice(0, 40);
    const trung = CONFIG.flatMap(({ f, dong }) => dong.flatMap((l, i) => (l.includes(khoa) ? [`${THU_MUC_CONFIG}/${f}:${i + 1}`] : [])));
    if (trung.length) return trung.length === 1 ? trung[0]! : `${trung[0]} (và ${trung.length - 1} chỗ khác)`;
  }
  return "(ghép lúc chạy — xem lib/disc/engine-goc/modules/report/)";
}

// ── Gom MỌI câu diễn giải phụ huynh nhìn thấy, bằng cách chấm nhiều bài thật ──────────────────────
const TRUC = ["D", "I", "S", "C"] as const;
const DANG_CON = [...TRUC.map((t) => `don-${t}`), ...TRUC.flatMap((a) => TRUC.filter((b) => b !== a).map((b) => `pha-${a}${b}`)), "deu", "chua-du"];
const LUA = [
  { ten: "mầm non (4 tuổi)", con: { namSinh: NAM_MAU - 4, bacHoc: "MN" as const } },
  { ten: "lớp 3 (9 tuổi)", con: { namSinh: NAM_MAU - 9, bacHoc: "3" as const } },
  { ten: "lớp 8 (14 tuổi)", con: { namSinh: NAM_MAU - 14, bacHoc: "8" as const } },
];

const bo = new Map<string, string>();
function chamBai(con: (typeof LUA)[number]["con"], dangPH: string, dangHS: string): KetQuaCongKhai {
  const ph = engineThat.chonBoDe({ vai: "PH", namSinh: NAM_MAU - 35, namNay: NAM_MAU })!;
  const hs = engineThat.chonBoDe({ vai: "HS", bacHoc: con.bacHoc, namSinh: con.namSinh, namNay: NAM_MAU })!;
  const bai = (ma: string, dang: string) => {
    const khoa = `${ma}|${dang}`;
    if (!bo.has(khoa)) bo.set(khoa, JSON.stringify(traLoi(ma, mucCua(dang))));
    return JSON.parse(bo.get(khoa)!) as Record<string, number>;
  };
  const r = chamCongKhai({ con, bai: { phuHuynh: { maBoDe: ph.ma, traLoi: bai(ph.ma, dangPH) }, hocSinh: { maBoDe: hs.ma, traLoi: bai(hs.ma, dangHS) } } }, engineThat, NAM_MAU);
  if (!r.ok) throw new Error(`${con.bacHoc}/${dangPH}/${dangHS}: ${r.loi}`);
  return r.ketQua;
}

type Muc = Map<string, Map<string, Set<string>>>;
function them(m: Muc, truong: string, cau: string | null | undefined, nguCanh: string) {
  if (!cau) return;
  if (!m.has(truong)) m.set(truong, new Map());
  const t = m.get(truong)!;
  if (!t.has(cau)) t.set(cau, new Set());
  t.get(cau)!.add(nguCanh);
}

function gomNguoi(m: Muc, ai: string, k: KetQuaMotNguoi, nguCanh: string) {
  if (!k.ok) return them(m, `${ai} · khi chưa đủ kết luận`, k.thongBao, nguCanh);
  them(m, `${ai} · câu rào`, k.cauRao, nguCanh);
  for (const c of k.canhBao) them(m, `${ai} · cảnh báo lượt làm bài`, c, nguCanh);
  them(m, `${ai} · tiêu đề dạng pha`, k.pha?.tieuDe, nguCanh);
  them(m, `${ai} · mô tả dạng pha`, k.pha?.than, nguCanh);
  them(m, `${ai} · thường trông như thế nào`, k.trongNhuTheNao, nguCanh);
  them(m, `${ai} · thế mạnh`, k.diemManh, nguCanh);
  them(m, `${ai} · chỗ cần để ý`, k.choCanDeY, nguCanh);
  if (ai === "Bài của con") {
    for (const c of k.cauHoiToiNay) them(m, `${ai} · câu hỏi tối nay`, c, nguCanh);
    for (const l of k.bonNhom) {
      them(m, `${ai} · đọc cả bốn xu hướng`, l.than, nguCanh);
      them(m, `${ai} · đọc cả bốn xu hướng`, l.choCanDeY, nguCanh);
      if (k.noiBat.some((n) => n.ma === l.ma)) them(m, `${ai} · tình huống gần gũi`, l.bieuHien, nguCanh);
    }
  }
  for (const [khoa, v] of Object.entries(k.loiKhuyen ?? {})) for (const c of Array.isArray(v) ? v : [v]) them(m, `Lời khuyên cho ba mẹ · ${khoa}`, c as string, nguCanh);
  for (const [khoa, v] of Object.entries(k.tuMinh ?? {})) them(m, `${ai} · ${khoa}`, v as string, nguCanh);
}

function gomTatCa(): { muc: Muc; soLuot: number } {
  const muc: Muc = new Map();
  let soLuot = 0;
  const gom = (kq: KetQuaCongKhai, lua: string) => {
    soLuot++;
    const nguCanhCon = `${lua}, ${dangThat(kq.hocSinh)}`;
    const nguCanhPH = `ba/mẹ ${dangThat(kq.phuHuynh)}`;
    for (const n of kq.nhom) them(muc, "Tên và một dòng của bốn Robot", `${n.nhanVat} (${n.ten}): ${n.motDong}`, "mọi kết quả");
    gomNguoi(muc, "Bài của con", kq.hocSinh, nguCanhCon);
    gomNguoi(muc, "Bài của ba/mẹ", kq.phuHuynh, nguCanhPH);
    if (kq.ghepDoi) {
      them(muc, "Ba mẹ và con · mở đầu", kq.ghepDoi.moTa, "khi ghép được");
      them(muc, "Ba mẹ và con · rất giống nhau", kq.ghepDoi.ratGiongNhau, `${nguCanhPH} × ${nguCanhCon}`);
      for (const v of kq.ghepDoi.choVenh) {
        them(muc, "Ba mẹ và con · chỗ khác nhịp", v.choBoMe, v.ten);
        them(muc, "Ba mẹ và con · thử thoả thuận", v.thoaThuan, v.ten);
      }
    }
  };
  for (const lua of LUA) for (const d of DANG_CON) gom(chamBai(lua.con, "don-S", d), lua.ten);
  // Bài của ba/mẹ đủ dạng, và ghép đôi theo mọi cặp «một nhóm trội» (kể cả phổ đều).
  for (const dPH of DANG_CON) gom(chamBai(LUA[2]!.con, dPH, "don-D"), "lớp 8");
  for (const lua of LUA) for (const a of [...TRUC.map((t) => `don-${t}`), "deu"]) for (const b of [...TRUC.map((t) => `don-${t}`), "deu"]) gom(chamBai(lua.con, a, b), lua.ten);
  return { muc, soLuot };
}

const dangThat = (k: KetQuaMotNguoi) => (!k.ok ? "chua-du" : k.loai === "deu" ? "deu" : `${k.loai}-${k.noiBat.map((n) => n.ma).join("")}`);

const gonNguCanh = (s: Set<string>) => {
  const ds = [...s];
  return ds.length <= 3 ? ds.join("; ") : `${ds.slice(0, 3).join("; ")}; … (+${ds.length - 3})`;
};

/** Đọc bằng mắt (30/11/2026): [dạng, đầu câu còn in, ý tương ứng ở phần 1]. Máy chỉ kiểm hai đoạn trích CÒN ĐÚNG, không kiểm «cùng ý». */
const Y_LAP_THE_NHI: readonly (readonly [string, string, string])[] = [
  ["pha-DI", "Con cũng dễ nhận lời quá nhiều", "Con có thể hứa nhiều hơn mức làm được"],
  ["pha-ID", "Việc cần một người khởi động", "Chỗ cần vừa khởi động vừa tập hợp người"],
  ["pha-ID", "Con dễ vô tình cắt lời người nói chậm", "người trầm tính khó chen vào để nói"],
  ["pha-SC", "Chỗ nào sai một chi tiết là hỏng cả việc", "việc cần đều tay và chính xác"],
  ["pha-DS", "Nhường nhiều quá thì phần của mình bị bỏ quên", "nên con dễ giữ lại điều cần nói"],
  ["pha-DC", "Con cũng có thể vô tình làm người xung quanh thấy mình đang bị soi", "dễ làm người khác thấy bị soi"],
  ["pha-IS", "Nhường nhiều quá thì phần của mình bị bỏ quên", "việc cần nói thẳng bị đẩy lùi mãi"],
  ["pha-IC", "Muốn đúng tuyệt đối thì dễ chậm, và dễ tự trách", "Con cũng có thể tự trách khi lỡ nói sai"],
  ["pha-SD", "Việc cần một người khởi động", "Vừa dám nhận trách nhiệm"],
  ["pha-SI", "Chỗ nào cần làm cho không khí ấm lên", "để ý xem có ai đang bị bỏ ra rìa"],
  ["pha-SI", "Con cũng dễ nhận lời quá nhiều", "Con cũng dễ nhận thêm việc chỉ vì khó từ chối"],
  ["pha-CD", "Việc cần một người khởi động", "con vừa dám chốt"],
  ["pha-CI", "Chỗ nào cần làm cho không khí ấm lên", "Vừa làm người khác muốn nghe"],
  ["pha-CS", "Con cũng cần thêm thời gian để quen với thay đổi", "cần thời gian để quen với cái mới"],
];
const Y_LAP_TINH_HUONG: readonly (readonly [string, string, string])[] = [
  ["mầm non (4 tuổi)|don-S", "Lịch sinh hoạt đổi đột ngột thì bối rối", "Thay đổi đột ngột làm bé thấy chông chênh"],
  ["mầm non (4 tuổi)|don-S", "Bé chơi được rất lâu với một trò, nhường đồ chơi", "thường là người nhường"],
  ["mầm non (4 tuổi)|don-C", "Bé xếp đồ về đúng chỗ cũ", "Đồ đạc và công việc của bé thường có một trật tự riêng"],
  ["lớp 3 (9 tuổi)|don-D", "Con nhận phần khó trong nhóm", "không ngại nhận phần khó"],
  ["lớp 3 (9 tuổi)|don-D", "Không đồng ý điều gì thì nói thẳng", "Con quyết nhanh và nói thẳng"],
  ["lớp 3 (9 tuổi)|don-I", "Con kết bạn nhanh", "Làm quen nhanh"],
  ["lớp 3 (9 tuổi)|don-I", "Hào hứng lúc bắt đầu, dễ nguội", "việc đang dở dễ bị bỏ giữa chừng"],
  ["lớp 3 (9 tuổi)|don-S", "Con giữ đúng nếp đã quen và cần biết trước", "nếu biết trước thì con thích nghi tốt"],
  ["lớp 3 (9 tuổi)|don-S", "Trong lúc tranh cãi thì thường nhường trước", "cái khó chịu tích lại bên trong"],
  ["lớp 3 (9 tuổi)|don-C", "Con làm theo hướng dẫn rồi soát lại", "soát lại sau khi xong"],
  ["lớp 8 (14 tuổi)|don-S", "Con là chỗ bạn bè tìm đến khi có chuyện", "Người khác hay tìm đến con"],
  ["lớp 8 (14 tuổi)|don-C", "Con muốn hiểu lý do trước khi làm theo", "hỏi “vì sao” trước khi đồng ý"],
];

function vong(ds: readonly (readonly [string, string, string])[], noi: "thẻ" | "tinh-huong"): string[][] {
  return ds.map(([khoa, cau, y]) => {
    const [lua, dang] = noi === "thẻ" ? ["lớp 8 (14 tuổi)", khoa] : (khoa.split("|") as [string, string]);
    const kq = ketQuaMau(dang, LUA_MAU.find((l) => l.ten === lua)!.con);
    const k = kq.hocSinh;
    if (!k.ok || dangThat(k) !== dang) throw new Error(`${lua} ${dang}: mẫu không ra đúng dạng`);
    const phan2 = trangHoSoCuaCon(kq, k, "", CAU_KHONG_CHAN_DOAN)[1]!.khoi;
    const conIn = phan2.flatMap((x) => (noi === "thẻ" ? (x.k === "nhom" && x.ma === k.noiBat[1]?.ma ? [...x.doan] : []) : x.k === "doan" ? [x.chu] : []));
    const nguyenVan = conIn.flatMap(tachCauHoSo).find((c) => c.startsWith(cau));
    if (!nguyenVan) throw new Error(`danh sách đã cũ: «${cau}» không còn in ở ${khoa}`);
    if (!doanPhan1(k).some((d) => d.includes(y))) throw new Error(`danh sách đã cũ: «${y}» không còn ở phần 1 của ${khoa}`);
    return [khoa.replace("|", " · "), nguyenVan, y];
  });
}

function cauTheDaBo(): string[][] {
  return TRUC.flatMap((n) => {
    const k = ketQuaMau(`don-${n}`).hocSinh;
    if (!k.ok) throw new Error(n);
    const l = k.bonNhom.find((x) => x.ma === n)!;
    return [l.than, ...(l.choCanDeY ? [l.choCanDeY] : [])].flatMap(tachCauHoSo).map((c) => {
      const phu = Math.max(phuCum(c, doanPhan1(k), 3), phuCum(c, doanPhan1(k), 2));
      return [n, c, phu >= 0.5 ? "chép cụm chữ phần 1" : "chữ khác phần 1 (có thể là ý mới)"];
    });
  });
}

describe("[GGD-NT-01] DISC: toàn bộ chữ diễn giải phụ huynh thấy được + nội dung biên soạn mới", () => {
  it("gom từ engine, ghi đường dẫn nguồn, đánh dấu CHƯA ký", () => {
    const { muc, soLuot } = gomTatCa();
    const tong = [...muc.values()].reduce((s, m) => s + m.size, 0);
    expect(soLuot).toBeGreaterThan(100);
    expect(tong).toBeGreaterThan(150);
    let stt = 0;
    const khongThayNguon: string[] = [];
    const phan = [...muc.entries()].map(([truong, cau]) => {
      const dong = [...cau.entries()].map(([c, nc]) => {
        const nguon = nguonCua(c);
        if (nguon.startsWith("(")) khongThayNguon.push(c);
        return [`A${++stt}`, c, gonNguCanh(nc), nguon];
      });
      return `### ${truong} (${dong.length})\n\n${bangDuyet(["Mã", "Nguyên văn phụ huynh thấy", "Hiện khi", "Nguồn (tệp:dòng)"], dong)}`;
    });
    expect(khongThayNguon.length / tong).toBeLessThan(0.25);

    const r = hoSoRobotChung();
    const chung = r.flatMap((x) => [x.dauHieuOTre, x.diemManh, x.choCanDeY, x.bieuHien].map((c) => [`Giới thiệu chung ${x.ma}`, c, nguonCua(c)]));
    const camNang = TINH_HUONG.flatMap((t) => TRUC.flatMap((n) => [
      [`${n} · ${t.ten} · «có thể con muốn nói»`, CAM_NANG[n][t.id].coThe],
      [`${n} · ${t.ten} · ba mẹ thử`, CAM_NANG[n][t.id].thu],
      [`${n} · ${t.ten} · câu có thể nói`, CAM_NANG[n][t.id].noi],
    ]));
    const khac = [
      ["Câu rào của cẩm nang", CAU_RAO_CAM_NANG, "disc-noi-dung.ts"],
      ...TRUC.map((n) => [`Thông điệp thẻ / hình nền ${n}`, THONG_DIEP_THE[n], "disc-noi-dung.ts"]),
      ["Câu không chẩn đoán (màn kết quả và hồ sơ)", CAU_KHONG_CHAN_DOAN, "components/public/disc/v2/ket-qua.tsx"],
      ["Hồ sơ: lời dẫn khi có thẻ chỉ ghi điểm (dưới giữa thang hoặc đồng điểm thấp nhất)", CHI_GHI_DIEM, "lib/goc-gia-dinh/qua/disc-ho-so.ts"],
      ["Màn kết quả: lời dẫn khi có xu hướng chỉ ghi điểm", CHI_GHI_DIEM_MAN, "lib/disc/chu-theo-diem.ts"],
      ["Màn kết quả + hồ sơ: xu hướng đứng đầu dưới giữa thang", NOI_BAT_DUOI_GIUA_THANG, "lib/disc/chu-theo-diem.ts"],
      ["Màn kết quả + hồ sơ: một trong hai xu hướng đứng đầu dưới giữa thang", MOT_NUA_CAP_DUOI_GIUA_THANG, "lib/disc/chu-theo-diem.ts"],
      ["Màn kết quả + hồ sơ: không tách được riêng cặp đứng đầu vì bằng điểm", KHONG_TACH_DUOC_CAP, "lib/disc/chu-theo-diem.ts"],
      ["Dòng đầu khi chưa xu hướng nào tới giữa thang (N = điểm cao nhất)", "Chưa xu hướng nào tới giữa thang (cao nhất N/100)", "lib/disc/chu-theo-diem.ts"],
      ["Dòng đầu khi đồng đỉnh (ví dụ hai xu hướng)", "Chủ động và Ảnh hưởng bằng điểm nhau, cùng cao nhất (N/100)", "lib/disc/chu-theo-diem.ts"],
      ["Ghi chú kèm lời khuyên khi đồng đỉnh", "Phần gợi ý này viết cho xu hướng Chủ động, một trong các xu hướng cùng điểm cao nhất.", "lib/disc/chu-theo-diem.ts"],
      ["Hồ sơ: lời rào trang đồng hành khi đồng đỉnh", "Trang này là gợi ý viết cho xu hướng Chủ động (Rô Xung Phong), một trong các xu hướng cùng điểm cao nhất của lượt làm này.", "lib/goc-gia-dinh/qua/disc-ho-so.ts"],
    ];

    // Nguyên văn đoạn bị giữ lại ở lượt một xu hướng 100, ba xu hướng 0 (ca QA báo) — chấm THẬT, không gõ tay.
    const CON_MAU = LUA_MAU.at(-1)!.con;
    const boPh = engineThat.chonBoDe({ vai: "PH", namSinh: NAM_MAU - 35, namNay: NAM_MAU })!;
    const boHs = engineThat.chonBoDe({ vai: "HS", ...CON_MAU, namNay: NAM_MAU })!;
    const cucDoan = chamCongKhai(
      { con: CON_MAU, bai: { phuHuynh: { maBoDe: boPh.ma, traLoi: traLoi(boPh.ma, mucCua("don-S")) }, hocSinh: { maBoDe: boHs.ma, traLoi: traLoi(boHs.ma, (t, _i, max) => (t === "D" ? max : 1)) } } },
      engineThat,
      NAM_MAU,
    );
    if (!cucDoan.ok || !cucDoan.ketQua.hocSinh.ok) throw new Error("lượt 100/0/0/0 phải chấm được");
    const kCuc = cucDoan.ketQua.hocSinh;
    const doanBiGiu = kCuc.bonNhom
      .filter((l) => l.ma !== "D")
      .map((l) => `- ${l.ma} (${kCuc.diem[l.ma]}/100): «${[l.than, ...(l.choCanDeY ? [l.choCanDeY] : [])].join(" ")}»`)
      .join("\n");

    ghi("01-dien-giai-disc.md", `${DAU("Nghiệm thu A — Diễn giải DISC phụ huynh nhìn thấy (engine) và nội dung biên soạn mới")}

Gom bằng cách chấm **${soLuot} cặp bài thật** qua đúng đường chấm công khai (\`lib/disc/ket-qua-cong-khai/cham.ts\`): 3 lứa tuổi × ${DANG_CON.length} dạng bài của con, ${DANG_CON.length} dạng bài của ba/mẹ, và mọi cặp một-nhóm-trội/phổ-đều để lấy chữ ghép đôi.
Tổng **${tong} câu/đoạn** khác nhau. Đây là các dạng đại diện, KHÔNG phải vét cạn mọi bộ điểm; cảnh báo lượt làm bài và lứa lớp 10–12 (dùng bộ phụ huynh) có thể còn câu chưa gom được.
Chữ ký chuyên môn của nội dung engine: **CHƯA** (ghi trong chính \`${THU_MUC_CONFIG}/disc-tu-dien.ts\` và \`disc-nguong.ts\`).

## CHUYÊN MÔN CẦN QUYẾT — đoạn «thế mạnh» khi điểm bằng mức thấp nhất

Engine chỉ có ba vị trí: đứng đầu, giữa, nhẹ nhất (\`engine-goc/modules/report/dien-giai.ts\`, chỗ dựng \`phoBonNhom\`). Mọi vị trí «giữa» nhận đoạn **thế mạnh + chỗ cần để ý**, bất kể điểm; bằng điểm thì xếp theo thứ tự D-I-S-C.
Ví dụ ở tầng engine (bài của con trội một nhóm I): I = 100, còn D, S, C cùng 25 — engine vẫn gán cho D và S đoạn «đó là chỗ con phát huy…», chỉ coi C là nhẹ nhất. Phụ huynh không còn thấy các đoạn đó: màn kết quả web và hồ sơ cùng lọc theo điểm (mục dưới).

### Đã đổi ở HỒ SƠ QUÀ và MÀN KẾT QUẢ WEB (30/11/2026, chờ chuyên môn duyệt) — mức chặt tạm thời

QA đo trên bản chạy hai lượt: (lát 7) 100/0/0/0 in «con làm việc đó rất tự nhiên» cho xu hướng 0/100; (lát 9, L7-01) 100/100/100/90 in «Nhẹ ở nhóm này… con dễ bỏ sót» cho Cẩn trọng 90/100. Chỉ đạo: nội dung phải đi theo điểm. Engine, điểm số, cách chấm và câu hỏi KHÔNG đổi; chỉ BỚT chữ engine, chữ viết thêm chỉ nói sự thật về điểm. Mọi quyết định bày / giữ nằm ở một hàm (\`docTheoDiem\`, \`lib/disc/chu-theo-diem.ts\`).

**A. Đoạn của từng xu hướng** chỉ bày khi điểm **từ ${GIUA_THANG}/100** (giữa thang = chọn mức giữa ở mọi câu) **VÀ cao hơn điểm thấp nhất** của lượt; còn lại chỉ ghi điểm. ⇒ đoạn «Nhẹ ở nhóm này…» của engine **không còn hiện ở đâu** (xu hướng xếp cuối luôn bằng điểm thấp nhất).

Chữ cũ đã BỎ (nguyên văn): «Điểm của xu hướng này bằng với xu hướng khác trong lượt làm, nên hồ sơ không đọc riêng nó là xu hướng nhẹ nhất.»
Chữ mới (nguyên văn, in một lần dưới lời dẫn khi có thẻ chỉ ghi điểm): «${CHI_GHI_DIEM}»

Ví dụ lượt 100/0/0/0 (D đứng đầu) — các đoạn engine KHÔNG còn in trong hồ sơ (nguyên văn):

${doanBiGiu}

**B. Điểm cao nhất dưới ${GIUA_THANG}/100** (cả phần của con và của ba/mẹ, web và hồ sơ): không còn chữ nào engine chọn theo xu hướng — không «Xu hướng nổi bật», không «Ba ý chính», không câu nên nói / nên tránh, «Việc tối nay», «Khi con quá tải», trang «Ba mẹ nói chuyện và đồng hành», ba câu để hỏi, đoạn phổ đều, «chỗ khác nhịp». Không gán Robot ở đầu màn, bìa hồ sơ và trang mở quà (hiện đủ bốn hình, không nêu tên). **Vẫn còn:** tên bốn xu hướng + điểm; trang 2 hồ sơ xếp đủ bốn thẻ «tên Robot · xu hướng (điểm)» không kèm đoạn nào; tiêu đề «Hồ sơ Robot của con»; câu rào và cảnh báo về lượt làm bài.

**C. Bằng điểm ở đầu:** hai xu hướng trở lên cùng cao nhất ⇒ dòng đầu chỉ nói chúng bằng điểm nhau, nêu đủ tên và Robot, bỏ đoạn «pha» (có thứ tự trước / sau); hồ sơ không gọi một xu hướng là «đứng đầu». Cặp đứng đầu là **tuỳ ý** (xu hướng thứ ba bằng điểm xu hướng thứ hai, gồm ba đồng đỉnh) ⇒ không viết đoạn chung cho một cặp. Cặp có một xu hướng dưới ${GIUA_THANG}/100 cũng vậy.

**D.** Bài của ba/mẹ ở dạng phổ đều không còn mục «Chỗ cần để ý» (đoạn engine nói «nhất là với trẻ đang lớn»). Bài của con giữ nguyên. Engine không sửa.

**«Chỗ khác nhịp»** chỉ bày khi cả hai bài có xu hướng tới giữa thang, và từng chỗ vênh chỉ khi bên cao hơn tới giữa thang ở đúng xu hướng đó.

Khoá bằng \`[GGD-KQ-QUET]\` (quét mọi chuỗi engine trên web và mọi trang hồ sơ), \`[GGD-KQ-DIEM]\`, \`[GGD-HOSO-DIEM]\`.

Chữ mới trên màn kết quả (nguyên văn): «${CHI_GHI_DIEM_MAN}» · «${NOI_BAT_DUOI_GIUA_THANG}» · «${MOT_NUA_CAP_DUOI_GIUA_THANG}» · «${KHONG_TACH_DUOC_CAP}» (ba câu sau dùng cả trong hồ sơ).

Còn mở cho chuyên môn: (1) phổ đều bốn bằng nhau: phần bốn xu hướng chỉ còn điểm, phần 1 vẫn là đoạn «cân bằng» của engine; (2) hai đồng đỉnh: đoạn chung của cặp (trừ đoạn «pha») vẫn in; lời khuyên viết cho **một** trong các xu hướng đồng đỉnh (engine chọn theo thứ tự D-I-S-C), có ghi chú nói rõ; (3) phổ đều (chênh dưới 8 điểm) có hai–ba xu hướng bằng đỉnh vẫn ghi «Bốn xu hướng khá cân bằng»; (4) dưới giữa thang gia đình không còn câu gợi ý nào — chuyên môn có thể viết câu trung tính thay; (5) **Sổ gia đình DISC trong cổng phụ huynh** (\`components/disc-portal/so/man-ca-nhan.tsx\`, mục «Bốn nhóm trong …») vẫn bày đoạn theo thứ hạng — mô-đun đã có trên \`main\`, CHƯA đổi.

☐ Duyệt cách trên
☐ Gộp các xu hướng chỉ ghi điểm thành một thẻ trung tính (chữ do chuyên môn viết)
☐ Dùng đoạn «nhẹ» của engine cho mọi xu hướng cùng điểm thấp nhất (phải sửa tầng chấm DISC / engine — nhóm DISC)
☐ Trả về như cũ (in theo thứ hạng)

## CHUYÊN MÔN CẦN QUYẾT — phần 2 nhắc lại ý phần 1

Engine viết cùng một ý HAI lần bằng chữ khác nhau (bảng theo kiểu kết quả cho phần 1, bảng theo từng xu hướng cho phần 2). Hồ sơ quà chỉ BỚT chữ engine:
- **Không in thẻ của xu hướng đứng đầu** (một nhóm trội và pha). Phổ đều giữ đủ bốn thẻ.
- «Tình huống gần gũi»: bỏ câu **chép cụm chữ** phần 1 (≥ ${Math.round(NGUONG_CHEP_CUM * 100)}% chữ nằm trong cụm ba chữ đã in).
- Thước máy **không thấy cùng một ý nói bằng chữ khác**; các chỗ ở mục B, C dưới đây do người soạn đọc bằng mắt, KHÔNG phải kết quả đo.

### Q1. Câu của thẻ đứng đầu đã bỏ (bộ lớp 8) — có câu nào cần đưa lại không?

Ô tích ở Q1: «Duyệt» = đồng ý đã bỏ · «Sửa» = cần đưa câu này trở lại (ghi cách đưa) · «Bỏ» không dùng.

${bangDuyet(["Xu hướng", "Câu đã bỏ khỏi phần 2", "Thước máy"], cauTheDaBo())}

### Q2. Dạng pha: thẻ xu hướng ĐỨNG NHÌ vẫn in nguyên, còn câu nhắc lại ý phần 1

Ô tích ở Q2, Q3: «Duyệt» = giữ nguyên · «Sửa» = sửa chữ ở nguồn engine · «Bỏ» = hồ sơ bỏ câu này.

${bangDuyet(["Pha (đầu → nhì)", "Câu trong thẻ đứng nhì", "Ý ở phần 1"], vong(Y_LAP_THE_NHI, "thẻ"))}

### Q3. «Tình huống gần gũi» còn câu nhắc lại ý phần 1

Chọn thêm: ☐ giữ mục này ☐ bỏ hẳn mục «Tình huống gần gũi» (sửa một dòng trong \`disc-ho-so.ts\`; mất các câu mới theo lứa tuổi)

${bangDuyet(["Lứa · dạng", "Câu còn in", "Ý ở phần 1"], vong(Y_LAP_TINH_HUONG, "tinh-huong"))}

## A. Chữ từ engine

${phan.join("\n\n")}

## B. Giới thiệu chung từng Robot (dùng khi máy không còn kết quả, và đầu cẩm nang)

${bangDuyet(["Mục", "Nguyên văn", "Nguồn"], chung)}

## C. Biên soạn MỚI — cẩm nang 6 tình huống × 4 xu hướng (${camNang.length} ô)

Nguồn: \`lib/goc-gia-dinh/qua/disc-noi-dung.ts\`.

${bangDuyet(["Ô", "Nguyên văn"], camNang)}

## D. Biên soạn MỚI — 14 thử thách

${THU_THACH.map((t, i) => `### D${i + 1}. ${t.ten}\n\n- Tuổi: ${t.tuoi} · ${t.thoiLuong}\n- Cần có: ${t.vatLieu}\n${t.cachLam.map((c) => `- Cách làm: ${c}`).join("\n")}\n- Hỏi sau: ${t.hoiSau}\n- An toàn: ${t.anToan}\n- Người chuyên môn: ${O_DUYET} · Ban lãnh đạo: ${O_DUYET}`).join("\n\n")}

## E. Câu khác viết mới

${bangDuyet(["Chỗ dùng", "Nguyên văn", "Nguồn"], khac)}`);
  });
});

describe("[GGD-NT-02] Sức khỏe: nội dung quà mới, dòng chưa duyệt, trạng thái bảng WHO", () => {
  it("sinh từ dữ liệu thật", () => {
    // Các dòng đã BỎ vì không mở được nguồn, để người chuyên môn mở nguồn rồi quyết khôi phục.
    const boDi = DONG_CHO_MO_NGUON.map((d) => [d.tuoi, d.chuDe, d.noiDung, `${d.nguonTen} — ${d.nguonUrl}`]);
    expect(boDi.length).toBeGreaterThan(0);

    const dongCo = readFileSync(join(GOC, "lib/suc-khoe/dong-co-goc.ts"), "utf8");
    const tu = dongCo.indexOf("export const ketQua");
    const soDongTruoc = dongCo.slice(0, tu).split("\n").length - 1;
    const chuaDuyet = dongCo.slice(tu).split("\n").flatMap((l, i) =>
      [...l.matchAll(/'([^'\n]*)'\]/g)].filter((m) => laNguonChuaDuyet(m[1]!)).map((m) => {
        const truoc = l.slice(0, m.index).match(/\[\s*(['`])((?:(?!\1).)*)\1\s*,\s*$/);
        return [truoc ? truoc[2]! : l.trim().slice(0, 220), m[1]!, `lib/suc-khoe/dong-co-goc.ts:${soDongTruoc + i + 1}`];
      }),
    );
    expect(chuaDuyet.length).toBeGreaterThan(3);

    const trich = JSON.parse(readFileSync(join(GOC, "lib/suc-khoe/cong-cu/who/trich-who.json"), "utf8")) as { ngayTai: string; tep: { tenTep: string; url: string; sha256: string }[] };
    const oWho: string[][] = [];
    for (const chiSo of ["bmi", "cao"] as const) for (const [doan, thang] of [["0–60 tháng", 36], ["61–228 tháng", 100]] as const) {
      const nhan = [...new Set([-3.5, -2.5, 0, 1.5, 2.5].map((z) => nhanWho(chiSo, thang, z)?.tiengViet).filter(Boolean))];
      oWho.push([chiSo === "bmi" ? "BMI theo tuổi" : "Chiều cao theo tuổi", doan, nhan.length ? nhan.join(", ") : "KHÔNG gắn nhãn phân loại"]);
    }

    ghi("02-suc-khoe.md", `${DAU("Nghiệm thu B — Sức khỏe: nội dung quà mới, dòng chưa duyệt, bảng WHO")}

## A. Cẩm nang thói quen theo tuổi (quà) — từng khuyến nghị và nguồn

Ngày 29/11/2026 ba nguồn dưới đây đã mở bằng trình duyệt và đối chiếu từng ý (bản chữ lưu ngoài git: \`_ggd-bang-chung/qua/suc-khoe/cam-nang-thoi-quen/nguon/\`). Dòng dẫn «WHO 24/04/2019» đối chiếu với **bản đăng lại trên PubMed Central**, không phải trang who.int gốc.

${bangDuyet(["Tuổi", "Chủ đề", "Nguyên văn", "Nguồn đã mở"], CAM_NANG_SK.flatMap((n) => n.khuyen.map((k) => [n.ten, k.chuDe, k.noiDung, NGUON_CAM_NANG[k.nguon].url])))}

${bangDuyet(["Tuổi", "Gợi ý «Làm cùng con» (biên soạn mới, không phải khuyến nghị y tế)"], CAM_NANG_SK.map((n) => [n.ten, n.goiY]))}

## B. Dòng ĐÃ BỎ khỏi quà vì không mở được nguồn — cần NGƯỜI mở trang rồi quyết khôi phục

who.int trả 403 («Just a moment…») cho trình duyệt tự động (thử cả bản có cửa sổ một lần); NCBI Bookshelf đòi CAPTCHA. Không vượt. Người chuyên môn mở URL, đối chiếu từng con số; đúng thì chọn «Duyệt» để đưa lại vào quà.

${bangDuyet(["Tuổi", "Chủ đề", "Câu đã bỏ", "Nguồn cần mở"], boDi)}

## C. Quà khác (biên soạn mới)

### Bảng thói quen — việc gợi ý

${bangDuyet(["Việc"], THOI_QUEN_MAU.map((v) => [v]))}

### Lịch 30 ngày

${bangDuyet(["Ngày", "Nhóm", "Tên", "Việc làm"], LICH_30_NGAY.map((m) => [String(m.ngay), m.nhom, m.ten, m.lam]))}

### Bộ thẻ hoạt động

${bangDuyet(["Thẻ", "Tuổi · thời lượng", "Vật liệu", "Cách chơi", "An toàn"], THE_HOAT_DONG.map((t) => [t.ten, `${t.tuoi} · ${t.phut}`, t.vatLieu, t.buoc.join(" "), t.anToan]))}

Ghi chú kiểm nguồn: thẻ bóng bay ĐÃ BỎ mốc «dưới 8 tuổi». Đã thử mở nguồn gốc: 16 CFR 1500.19 (ecfr.gov) và 15 U.S.C. 1278 (bản của LII) mở được phần chữ, nhưng câu cảnh báo cho bóng bay nằm trong ảnh (ảnh ở ecfr bị chặn CAPTCHA, ở LII hỏng đường dẫn) ⇒ không đọc được con số. Thẻ nay giữ cảnh báo thận trọng không kèm mốc tuổi: nguy cơ hóc và ngạt thở, người lớn thổi bóng và trông suốt lúc chơi, không để em nhỏ cầm bóng hay mảnh bóng, cất bóng chưa thổi, nhặt hết mảnh vỡ. Chỉ ghi lại mốc tuổi khi có nguồn đọc được.

**Chuyên môn duyệt lời an toàn thẻ bóng bay:** ☐ Duyệt  ☐ Sửa  ☐ Bỏ cả thẻ. Mốc tuổi (nếu chuyên môn muốn ghi, kèm nguồn): ........

Các mốc tuổi khác trong lời an toàn (vật nhỏ «dưới 3 tuổi», «dưới 6 tuổi») là lời phòng ngừa do người soạn đặt, KHÔNG dẫn nguồn, chờ chuyên môn duyệt.
Thước đo: kích thước kiểm trong tệp PDF; phiếu in thử giấy ở \`thuoc-do-in.md\`.
Mô tả món đang quảng bá: ${BO_QUA_SUC_KHOE.mon.map((m) => `«${m.ten}»: ${m.moTa} (${m.quyMo})`).join(" · ")}

## D. Dòng CHƯA DUYỆT trong công cụ sức khỏe (không phải quà; phụ huynh thấy kèm nhãn «${NHAN_CHUA_DUYET}»)

Quét từ mã nguồn động cơ, cùng cách với test \`[SK-CC-TB-01]\`. Dòng nguồn «Bản nháp repo disc — chờ chuyên gia dinh dưỡng duyệt» bị ẨN hẳn.

${bangDuyet(["Nguyên văn (hoặc dòng mã)", "Nhãn nguồn trong động cơ", "Vị trí"], chuaDuyet)}

## E. Trạng thái bảng WHO (công cụ BMI / chiều cao trẻ em — KHÔNG món quà nào diễn giải chỉ số WHO)

- Cờ hiện bảng: \`HIEN_THI_CHUAN_WHO = ${HIEN_THI_CHUAN_WHO}\` (Owner/chuyên gia quyết trước khi bật cờ V2 trên PROD).
- Bảng LMS sinh từ ${trich.tep.length} tệp chính thức, tải ${trich.ngayTai}; URL + sha256 từng tệp: \`lib/suc-khoe/cong-cu/who/trich-who.json\`.
- Nhãn phân loại chỉ gắn ở ô mã ghi là đã đọc nguyên văn:

${bang(["Chỉ số", "Đoạn tuổi", "Nhãn được gắn"], oWho)}

- **Người rà của đợt quà này CHƯA mở lại được** các trang who.int mà mã viện dẫn (403) ⇒ chưa có kiểm độc lập cho phần nhãn và công thức WHO.
- Người chuyên môn: ${O_DUYET} · Ban lãnh đạo: ${O_DUYET}`);
  });
});

const CHU_DE: readonly (readonly [string, RegExp])[] = [
  ["Cầu giấy", /cầu giấy|cây cầu/i], ["Tháp", /tháp/i], ["Gieo hạt đậu", /hạt đậu|mầm đậu/i], ["Robot nghe lệnh / lập trình bằng lệnh", /robot nghe lệnh|người dẫn đường|lập trình bằng mũi tên|dẫn robot/i],
  ["Phỏng vấn / kể chuyện ngày nhỏ", /phỏng vấn|phóng viên|còn nhỏ/i], ["Kể chuyện nối tiếp", /nối đuôi|nối tiếp|chuỗi từ/i], ["Chìm hay nổi", /chìm|nổi hay/i],
  ["Nhớ khay đồ / quan sát", /khay|thám tử quan sát/i], ["Kho báu theo bản đồ", /kho báu/i], ["Phân loại đồ", /phân loại/i], ["Cân, đo", /đo mọi thứ|cái cân|đo mưa/i],
];

describe("[GGD-NT-03] Tủ sách: nội dung để rà tay + hoạt động lặp giữa ba bộ", () => {
  it("sinh từ dữ liệu thật", () => {
    const hoatDong = [
      ...THU_THACH.map((t) => ["DISC · 14 thử thách", t.ten]),
      ...LICH_30_NGAY.map((m) => ["Sức khỏe · lịch 30 ngày", m.ten]),
      ...THE_HOAT_DONG.map((t) => ["Sức khỏe · thẻ hoạt động", t.ten]),
      ...HOAT_DONG_STEM.map((h) => ["Tủ sách · 21 STEM", h.ten]),
    ] as const;
    const lap = CHU_DE.map(([ten, re]) => [ten, hoatDong.filter(([, h]) => re.test(h!)).map(([b, h]) => `${b}: ${h}`)] as const).filter(([, ds]) => ds.length > 1);
    expect(lap.length).toBeGreaterThan(3);

    ghi("03-tu-sach.md", `${DAU("Nghiệm thu C — Tủ sách «Nhà phát minh nhí» và hoạt động lặp giữa ba bộ")}

Đáp án 30 thử thách và 10 bài không máy tính được máy giải lại (vét cạn / chạy engine) trong test \`tu-sach-thu-thach.test.ts\`, \`tu-sach-khong-may.test.ts\`. **Độ khó, độ đúng khoa học và an toàn của 21 STEM cần NGƯỜI duyệt** — máy không kiểm được. Chưa hoạt động nào được làm thử bằng vật liệu thật.

## A. 30 thử thách

${bangDuyet(["Mã", "Tuổi · khó", "Tên", "Đề", "Đáp án", "Lời giải"], THU_THACH_TS.map((t) => [t.id, `${t.nhom} · ${t.doKho}/3`, t.ten, deBai(t.du), t.dapAn, t.giai]))}

## B. 21 hoạt động STEM

${HOAT_DONG_STEM.map((h, i) => `### B${i + 1}. ${h.ten}\n\n- ${h.tuoi} · ${h.phut} phút · ${h.canNguoiLon ? "CẦN người lớn" : "con tự làm, người lớn để mắt"}\n- Mục tiêu: ${h.mucTieu}\n- Chuẩn bị: ${h.vatLieu.join(" · ")}\n${h.buoc.map((b) => `- Bước: ${b}`).join("\n")}\n- Hỏi con: ${h.hoi.join(" ")}\n- **Giải thích khoa học:** ${h.viSao}\n- **An toàn:** ${h.anToan}\n- Khoa học: ${O_DUYET} · An toàn: ${O_DUYET} · Ban lãnh đạo: ${O_DUYET}`).join("\n\n")}

Cần làm thử thật trước tiên: «Nước leo dốc» (thời lượng), «Thuyền chở hàng» (cục giấy bạc vo tròn có chìm như mô tả không), «Cánh quạt giấy tự xoay».

## C. 10 bài lập trình không cần máy tính

${bangDuyet(["Bài", "Kỹ năng", "Đề", "Giải thích"], BAI_KHONG_MAY.map((b) => [b.ten, b.kyNang, b.de, b.giaiThich]))}

## D. Cùng một hoạt động xuất hiện ở nhiều món

So theo CHỦ ĐỀ hoạt động (so từng câu sẽ ra gần 0 dù trò giống nhau). Gia đình nhận một bộ thường không thấy bộ khác; nhận cả ba thì thấy lặp. **Cần Owner quyết có thay bớt không.**

${bang(["Chủ đề", "Số lần", "Xuất hiện ở"], lap.map(([ten, ds]) => [ten, String(ds.length), ds.join("; ")]))}

## E. Robot giấy (OD-08) — nhận diện và in lắp

- Bản dạng khối chuyển thể: màu, mặt màn hình và mắt, mũ cam, tai nghe, hai ăng-ten, logo tròn và sticker chính thức. Không hình tải ngoài.
- Đã kiểm bằng máy: gấp thử 3D (hộp khép kín, 7 tai cho 7 cạnh), kích thước mảnh trong PDF, đường cắt/gấp còn phân biệt khi in đen trắng; có bản **dựng số** từ chính các mảnh (không phải ảnh lắp thật).
- **CHƯA VERIFIED:** chưa ai in và lắp. Phiếu in thử: \`robot-giay-in-lap.md\`.
- Chấp nhận bản dạng khối đúng nhận diện: Ban lãnh đạo ${O_DUYET}`);
  });
});

// ── Bằng chứng «nội dung đổi theo điểm chấm» (OD-07 / mục B) ─────────────────────────────────────
const tapTu = (s: string) => new Set(s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
const giong = (a: string, b: string) => {
  const A = tapTu(a);
  const B = tapTu(b);
  const chung = [...A].filter((w) => B.has(w)).length;
  return chung / (A.size + B.size - chung || 1);
};
const tachCau = (ds: string[]) => ds.flatMap((s) => s.split(/(?<=[.!?])\s+/)).map((s) => s.trim()).filter((s) => s.split(/\s+/).length >= 6);

describe("[GGD-NT-04] bảng đo nội dung hồ sơ đổi theo điểm chấm", () => {
  it("tỉ lệ câu trùng giữa mọi cặp dạng + trích khác biệt + cẩm nang giữa bốn xu hướng", () => {
    const co = DANG_MAU.filter((d) => d !== "chua-du");
    const cau = new Map<DangMau, string[]>(co.map((d) => {
      const kq = ketQuaMau(d);
      if (!kq.hocSinh.ok) throw new Error(d);
      return [d, tachCau(trangHoSoCuaCon(kq, kq.hocSinh, "", CAU_KHONG_CHAN_DOAN).flatMap((p) => p.khoi.flatMap(chuCuaKhoi)))];
    }));
    const chung = new Set(cau.get(co[0]!)!.filter((c) => co.every((d) => cau.get(d)!.includes(c))));
    const trungVoi = (a: string[], b: string[]) => a.filter((x) => b.some((y) => giong(x, y) >= 0.8)).length / a.length;
    const tiLe = (a: DangMau, b: DangMau, boChung: boolean) => {
      const loc = (d: DangMau) => cau.get(d)!.filter((c) => !boChung || !chung.has(c));
      return `${Math.round(100 * trungVoi(loc(a), loc(b)))}%`;
    };
    // Bốn dạng một nhóm trội không được «chỉ khác tên Robot».
    for (const a of ["don-D", "don-I", "don-S", "don-C"] as const) for (const b of ["don-D", "don-I", "don-S", "don-C"] as const) {
      if (a !== b) expect(trungVoi(cau.get(a)!.filter((c) => !chung.has(c)), cau.get(b)!.filter((c) => !chung.has(c)))).toBeLessThan(0.6);
    }

    const dau = (d: DangMau) => {
      const k = ketQuaMau(d).hocSinh;
      return k.ok ? [d, k.pha?.tieuDe ?? "—", k.trongNhuTheNao, k.loiKhuyen?.motViecToiNay ?? "(phổ đều: engine không đưa lời khuyên theo nhóm)", k.cauHoiToiNay[0]!] : [d, "—", "—", "—", "—"];
    };

    const nhom = TRUC.map((n) => [n, TINH_HUONG.flatMap((t) => Object.values(CAM_NANG[n][t.id]))] as const);
    const capCamNang = nhom.flatMap(([a, x], i) => nhom.slice(i + 1).map(([b, y]) => {
      const diem = x.map((c) => Math.max(...y.map((d) => giong(c, d))));
      return [`${a} ↔ ${b}`, `${diem.filter((v) => v >= 0.8).length}/${x.length}`, `${diem.filter((v) => v >= 0.5).length}/${x.length}`, Math.max(...diem).toFixed(2)];
    }));
    const chuaDu = ketQuaMau("chua-du").hocSinh;

    ghi("04-bang-chung-noi-dung-doi-theo-diem.md", `# Bằng chứng: hồ sơ Robot đổi theo ĐIỂM CHẤM, không chỉ đổi tên Robot

> Sinh bằng script (xem đầu tệp \`01-dien-giai-disc.md\`). Kết quả mẫu được chấm bằng engine thật. Hai câu coi là trùng khi tỉ lệ từ chung (Jaccard) ≥ 0,8; chỉ xét câu ≥ 6 từ.

Dạng: ${co.map((d) => `\`${d}\` = ${TEN_DANG[d]}`).join(" · ")} · \`chua-du\` = ${TEN_DANG["chua-du"]} (không dựng hồ sơ; màn nói đúng lý do: «${chuaDu.ok ? "" : chuaDu.thongBao}»).

## 1. Tỉ lệ câu của hồ sơ HÀNG cũng có ở hồ sơ CỘT — đã trừ ${chung.size} câu có ở mọi hồ sơ (câu rào, chú thích, lời dẫn)

${bang(["", ...co], co.map((a) => [a, ...co.map((b) => (a === b ? "—" : tiLe(a, b, true)))]))}

## 2. Cùng phép đo, tính cả câu chung

${bang(["", ...co], co.map((a) => [a, ...co.map((b) => (a === b ? "—" : tiLe(a, b, false)))]))}

Đọc bảng: bốn dạng một nhóm trội dùng phần diễn giải, lời khuyên và câu hỏi khác nhau hoàn toàn; phần trùng còn lại chủ yếu là các thẻ xu hướng không đứng đầu ở phần 2 (engine dùng cùng một đoạn cho một xu hướng dù nó đứng thứ mấy, trừ vị trí thấp nhất; thẻ của xu hướng đứng đầu không in) và phần ghép đôi (bài ba/mẹ mẫu giữ nguyên).
Dạng pha trùng nhiều với dạng một nhóm trội cùng xu hướng đứng đầu vì **engine đưa lời khuyên theo xu hướng đứng đầu**; hai dạng pha đảo ngôi (pha-DI / pha-ID) khác nhau ở trang đồng hành, giống ở trang 1 và câu hỏi (cặp pha không phân thứ tự). Đây là hành vi của engine, không sửa trong đợt này.

## 3. Trích khác biệt

${bang(["Dạng", "Tiêu đề pha", "Thường trông như thế nào", "Một việc làm được tối nay", "Câu hỏi đầu tiên"], co.map(dau))}

## 4. Cẩm nang: KHÔNG cá nhân hoá (một bản chung cho mọi gia đình, mô tả món không hứa cá nhân hoá)

Đo giữa bốn xu hướng: mỗi xu hướng 18 câu (6 tình huống × 3 phần). Cột cho biết bao nhiêu câu của xu hướng bên trái có một câu gần giống ở xu hướng bên phải.

${bang(["Cặp", "gần trùng (≥ 0,8)", "hơi giống (≥ 0,5)", "độ giống cao nhất"], capCamNang)}`);
  });
});
