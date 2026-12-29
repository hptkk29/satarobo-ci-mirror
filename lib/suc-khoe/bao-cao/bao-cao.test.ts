import { describe, expect, it } from "vitest";
import { bamLuaChon, cauTheoMa, docTraLoiBaoCao, MA_CAU, NHOM_CAU, type TraLoiBaoCao } from "./cau-hoi";
import { HO_SO_LAN, HO_SO_MINH, NGAY_MAU } from "./ho-so-mau";
import { taoBaoCao, type BaoCaoSucKhoe, type HoSoBaoCao } from "./tao-bao-cao";
import { chuNguyenLieu, NGUYEN_LIEU, nguyenLieu, nhomCua, type MaNguyenLieu } from "./nguyen-lieu";
import { HOAT_DONG_GIA_DINH, MON_AN, MON_VAN_DONG } from "./thu-vien";

const bc = (hs: HoSoBaoCao, tl: TraLoiBaoCao = {}) => taoBaoCao({ ...hs, tl: { ...hs.tl, ...tl } }, NGAY_MAU)!;
const boCau = (hs: HoSoBaoCao, ...ds: (keyof TraLoiBaoCao)[]) => taoBaoCao({ ...hs, tl: Object.fromEntries(Object.entries(hs.tl).filter(([k]) => !ds.includes(k as never))) }, NGAY_MAU)!;
const idMon = (b: BaoCaoSucKhoe) => b.bua.muc.flatMap((x) => [...x.mon, ...x.doi]).map((m) => m.id);
const id = (ds: readonly { id: string }[]) => ds.map((x) => x.id);

describe("Báo cáo sức khỏe cá nhân", () => {
  const lan = bc(HO_SO_LAN);
  const minh = bc(HO_SO_MINH);

  it("[SK-BC-01] Lan: đúng số tham chiếu theo tuổi và giới, đúng môn Owner nêu", () => {
    expect(lan.thang).toBe(108);
    const theo = Object.fromEntries(lan.chiSo.map((c) => [c.ma, c]));
    expect(theo.cao!.so).toContain("bé gái 9 tuổi: 132,5 cm");
    expect(theo.cao!.trangThai).toBe("ghi-nhan");
    expect(theo.ngu!.so).toContain("9–12 giờ");
    expect(theo.vd!.so).toContain("60 phút");
    expect(id(lan.theThao.muc).slice(0, 2)).toEqual(["nhay-hien-dai", "dap-xe"]);
    expect(lan.chuY.map((x) => x.ma)).toEqual(["ngu-lech", "rau-it", "van-dong-thieu"]);
    expect(lan.bua.muc.map((b) => b.mon[0]!.id)).toEqual(["com-trung", "ca-kho", "thit-rim", "trai-cay"]);
    expect(JSON.stringify([lan, minh])).not.toMatch(/undefined|NaN|null giờ/);
  });

  it("[SK-BC-02] Minh cùng tuổi, trả lời khác ⇒ mọi phần đều khác", () => {
    expect(id(minh.theThao.muc).slice(0, 2)).toEqual(["bong-da", "tiep-suc"]);
    for (const k of ["chuY", "theThao", "bua", "giaDinh", "diemSang"] as const) expect(minh[k]).not.toEqual(lan[k]);
    expect(giaoNhau(id(minh.theThao.muc), id(lan.theThao.muc))).toEqual([]);
  });

  it("[SK-BC-03] cùng đầu vào ⇒ cùng kết quả; đổi tên chỉ đổi tên", () => {
    expect(bc(structuredClone(HO_SO_LAN))).toEqual(lan);
    const khac = taoBaoCao({ ...HO_SO_LAN, ten: "Mai" }, NGAY_MAU)!;
    expect(JSON.parse(JSON.stringify(khac).replaceAll("Mai", "Lan"))).toEqual(lan);
  });

  it("[SK-BC-04] đổi một câu chỉ đổi phần liên quan", () => {
    const doiMon = bc(HO_SO_LAN, { mon: ["nuoc"] });
    expect(doiMon.bua).not.toEqual(lan.bua);
    expect({ ...doiMon, bua: null }).toEqual({ ...lan, bua: null });
    const doiNgu = bc(HO_SO_LAN, { ngu: ["7"] });
    expect(doiNgu.chuY[0]!.ma).toBe("ngu-thieu");
    for (const k of ["theThao", "bua", "giaDinh"] as const) expect(doiNgu[k]).toEqual(lan[k]);
    const doiThich = bc(HO_SO_LAN, { thich: ["khoe-kheo"] });
    expect(doiThich.theThao).not.toEqual(lan.theThao);
    expect([doiThich.chiSo, doiThich.chuY, doiThich.bua]).toEqual([lan.chiSo, lan.chuY, lan.bua]);
  });

  it("[SK-BC-05] 🔴 dị ứng: đủ 128 tổ hợp × kiểu ăn × điều không ăn, không món nào in ra có thứ đó, kể cả trong gia vị", () => {
    // Bảng dò VIẾT TAY theo chữ in ra màn, không dùng lại bảng của mã: khai sai một nguyên liệu là đỏ.
    const DO: Record<string, RegExp> = {
      trung: /trứng|bánh mì/i, sua: /sữa|bánh mì/i, ca: /(?<!\p{L})cá(?!\p{L})|nước mắm/iu, "tom-cua": /tôm|cua|mực/i,
      "dau-phong": /đậu phộng|dầu ăn/i, "dau-nanh": /đậu phụ|đậu nành|nước tương|dầu ăn|bánh mì/i, "lua-mi": /bánh mì|nước tương|mì /i,
    };
    const KHONG: Record<string, RegExp> = { ca: /(?<!\p{L})cá(?!\p{L})/iu, "tom-cua": /tôm|cua|mực/i, heo: /thịt heo/i, bo: /bò/i, ga: /gà/i, trung: /trứng/i, sua: /sữa/i, "dau-phu": /đậu phụ/i, "rau-la": /rau cải|rau muống|mồng tơi|rau thơm/i, chay: /bò|gà|thịt heo|tôm|nước mắm|(?<!\p{L})cá(?!\p{L})/iu };
    const loai = cauTheoMa("diUng").o.map((o) => o[0]).filter((x) => x !== "khong" && x !== "khac");
    expect(Object.keys(DO).sort()).toEqual([...loai].sort());
    expect(Object.keys(KHONG).sort()).toEqual(cauTheoMa("khongAn").o.map((o) => o[0]).filter((x) => x !== "khong").sort());
    const xau: string[] = [];
    let dem = 0;
    for (let bit = 0; bit < 1 << loai.length; bit++) {
      const dung = loai.filter((_, i) => bit & (1 << i));
      for (const k of ["khong", ...Object.keys(KHONG)])
        for (const mon of ["com", "nuoc", "banh", "trai-cay"]) {
          const { bua } = bc(HO_SO_LAN, { diUng: dung.length ? dung : ["khong"], khongAn: [k], mon: [mon] });
          dem++;
          if (bua.trangThai !== "du" || bua.muc.some((x) => x.mon.length === 0)) xau.push(`trống: ${dung}|${k}|${mon}`);
          for (const m of bua.muc.flatMap((x) => [...x.mon, ...x.doi])) {
            const chu = `${m.ten}; ${m.nguyenLieu}; ${m.thay?.split(" thì dùng ")[1] ?? ""}`;
            for (const d of dung) if (DO[d]!.test(chu)) xau.push(`${d}: ${chu}`);
            if (KHONG[k]?.test(chu)) xau.push(`không ăn ${k}: ${chu}`);
            if (dung.length && NGUYEN_LIEU_KHONG_RO.some((t) => chu.includes(t))) xau.push(`không rõ: ${chu}`);
          }
          if (dung.length && !(bua.ghiChu && bua.luuYDiUng.length >= 3)) xau.push(`thiếu cảnh báo: ${dung}`);
        }
    }
    expect([...new Set(xau)]).toEqual([]);
    expect(dem).toBe(128 * 11 * 4);
    expect(bc(HO_SO_LAN, { diUng: ["khac"] }).bua).toMatchObject({ trangThai: "can-hoi", muc: [] });
    expect(bc(HO_SO_LAN, { diUng: ["khong"] }).bua.luuYDiUng).toEqual([]);
  });

  it("[SK-BC-06] 🔴 không câu nào khẳng định đã loại hết; có nhắc đọc nhãn, dính chéo, hỏi bác sĩ", () => {
    for (const d of ["trung", "sua", "ca", "tom-cua", "dau-phong", "dau-nanh", "lua-mi"]) {
      const { bua } = bc(HO_SO_LAN, { diUng: [d] });
      const chu = [bua.ghiChu, ...bua.luuYDiUng].join(" ");
      expect(chu).not.toMatch(/mọi món|tuyệt đối|an toàn tuyệt|chắc chắn không có/i);
      expect(chu).toMatch(/không thể bảo đảm/);
      expect(chu).toMatch(/nhãn/);
      expect(chu).toMatch(/dính sang/);
      expect(chu).toMatch(/bác sĩ/);
    }
  });

  it("[SK-BC-13] mỗi món sáng và mỗi tô có đủ tinh bột + chất đạm; món mặn có chất đạm; mâm cơm có rau; ba bữa không lặp nguồn đạm khi còn lựa chọn", () => {
    for (const m of MON_AN) {
      const nhom = nhomCua(m.nl);
      if (m.loai === "sang" || m.loai === "to") expect(nhom, m.id).toEqual(expect.arrayContaining(["bot", "dam"]));
      if (m.loai === "man") expect(nhom, m.id).toContain("dam");
      if (m.loai === "rau" || m.loai === "canh") expect(nhom, m.id).toContain("rau");
    }
    const dam = (idMonAn: string) => MON_AN.find((m) => m.id === idMonAn)!.nl.find((x: MaNguyenLieu) => nguyenLieu(x).nhom === "dam");
    for (const mon of ["com", "nuoc", "banh", "trai-cay"]) {
      const muc = bc(HO_SO_LAN, { mon: [mon] }).bua.muc;
      const ba = muc.slice(0, 3).map((b) => dam(b.mon[0]!.id));
      expect(new Set(ba).size, `${mon}: ${ba}`).toBe(3);
      for (const b of muc.slice(0, 3)) expect(b.coGi, b.ten).toMatch(/tinh bột.*chất đạm.*(rau|trái cây)/);
    }
    expect(lan.bua.muc[0]!.coGi).toBe("Có tinh bột, chất đạm và rau");
  });

  it("[SK-BC-14] 🔴 không biến câu trả lời ước chừng thành con số thiếu hụt", () => {
    const xau: string[] = [];
    for (const ngu of ["6", "7", "8", "9"]) for (const vd of ["15", "30", "45"]) for (const mh of ["1-2", "tren3"]) xau.push(...(JSON.stringify(bc(HO_SO_LAN, { ngu: [ngu], vd: [vd], mh: [mh] }).chuY).match(/thiếu khoảng[^.]*|cộng cả tuần[^.]*|\d+ phút vận động mỗi ngày nữa/gi) ?? []));
    expect(xau).toEqual([]);
  });

  it("[SK-BC-15] bốn hồ sơ của Owner (A, B, C, D): cùng tuổi, giới, số đo; phần nào đổi đúng căn cứ phần đó", () => {
    const chung = { ...HO_SO_LAN, ten: "Bé" };
    const nen: TraLoiBaoCao = { ngu: ["9"], nguDeu: ["deu"], mh: ["1-2"], kieu: ["nha", "ban"], cho: ["trong", "ngoai"], dungCu: ["bong"], khongThich: ["khong"], cung: ["me"], ranh: ["toi", "cuoi-tuan"], mon: ["com"], hanChe: ["khong"], diUng: ["khong"], khongAn: ["khong"] };
    const tao = (tl: TraLoiBaoCao) => taoBaoCao({ ...chung, tl: { ...nen, ...tl } }, NGAY_MAU)!;
    const A = tao({ thich: ["nhac"], vd: ["15"], rau: ["0-2"] });
    const B = tao({ thich: ["bong"], vd: ["90"], rau: ["6-7"], khongAn: ["ca"] });
    const C = tao({ thich: ["nhac"], vd: ["15"], rau: ["0-2"], hanChe: ["khop"] });
    const D = tao({ thich: ["bong"], vd: ["90"], rau: ["6-7"], khongAn: ["ca"], diUng: ["trung"] });
    // A ≠ B ở mọi phần dựa trên thói quen và sở thích
    expect(A.chuY.map((x) => x.ma)).toEqual(["van-dong-thieu", "rau-it"]);
    expect(B.chuY).toEqual([]);
    expect(giaoNhau(id(A.theThao.muc), id(B.theThao.muc))).toEqual([]);
    expect(A.theThao.nhip).toContain("đang vận động ít");
    expect(B.theThao.nhip).toContain("đã vận động đều");
    expect(idMon(A)).toContain("ca-kho");
    expect(idMon(B)).not.toContain("ca-kho");
    // C = A, chỉ khác hạn chế: đổi môn và việc cả nhà, bữa ăn + chỉ số + chú ý giữ nguyên
    expect(id(A.theThao.muc)).toContain("nhay-hien-dai");
    expect(id(C.theThao.muc)).toEqual(["mua-dan-gian"]);
    expect(C.theThao.ghiChu).toContain("Hỏi bác sĩ");
    expect([C.bua, C.chiSo, C.chuY]).toEqual([A.bua, A.chiSo, A.chuY]);
    // D = B, chỉ khác dị ứng: đổi bữa ăn, còn lại giữ nguyên
    expect(JSON.stringify(D.bua.muc)).not.toMatch(/trứng/i);
    expect(JSON.stringify(B.bua.muc)).toMatch(/trứng/i);
    expect(D.bua.ghiChu).toContain("trứng");
    expect({ ...D, bua: null }).toEqual({ ...B, bua: null });
  });

  it("[SK-BC-16] món in ra đủ nguyên liệu; lưu ý hóc chỉ hiện với trẻ; đậu phộng không gợi ý dưới 5 tuổi", () => {
    for (const m of lan.bua.muc.flatMap((b) => b.mon)) expect(m.nguyenLieu).toBe(chuNguyenLieu(MON_AN.find((x) => x.id === m.id)!.nl));
    const be4 = taoBaoCao({ ...HO_SO_LAN, ns: "2022-12-29", tl: { ...HO_SO_LAN.tl, mon: ["nuoc"] } }, NGAY_MAU)!;
    expect(JSON.stringify(be4.bua)).not.toContain("đậu phộng");
    expect(JSON.stringify(be4.bua)).toContain("Cắt nhỏ, bỏ hạt");
    expect(JSON.stringify(lan.bua)).not.toContain("Cắt nhỏ, bỏ hạt");
    expect(JSON.stringify(lan.bua)).toContain("Gỡ hết xương");
    const lon = taoBaoCao({ ...HO_SO_LAN, ns: "1990-01-01", canHoiBacSi: false }, NGAY_MAU)!;
    expect(JSON.stringify(lon.bua)).not.toContain("Gỡ hết xương");
    for (const m of MON_VAN_DONG) expect(m.anToan.length, m.id).toBeGreaterThan(15);
  });

  it("[SK-BC-07] hạn chế vận động: đau khớp bỏ môn nhảy, hen bỏ môn gắng sức, bác sĩ dặn ⇒ không gợi ý môn", () => {
    const theo = new Map(MON_VAN_DONG.map((m) => [m.id, m]));
    const tatCa = cauTheoMa("thich").o.map((o) => o[0]);
    for (const t of tatCa) {
      expect(bc(HO_SO_LAN, { thich: [t], hanChe: ["khop"] }).theThao.muc.some((m) => theo.get(m.id)!.nhay)).toBe(false);
      expect(bc(HO_SO_MINH, { thich: [t], hanChe: ["hen"] }).theThao.muc.some((m) => theo.get(m.id)!.gangSuc)).toBe(false);
    }
    for (const h of ["bac-si", "chan-thuong"]) {
      const kq = bc(HO_SO_MINH, { hanChe: [h] });
      expect(kq.theThao).toMatchObject({ trangThai: "can-hoi", muc: [] });
      expect(kq.giaDinh.muc.some((m) => HOAT_DONG_GIA_DINH.find((x) => x.id === m.id)!.gangSuc)).toBe(false);
    }
  });

  it("[SK-BC-08] thiếu dữ liệu ⇒ nói chưa đủ, không đoán", () => {
    const trong = taoBaoCao({ ...HO_SO_LAN, do: null, tl: {} }, NGAY_MAU)!;
    expect(trong.chiSo).toEqual([]);
    expect(trong.chuY).toEqual([]);
    for (const k of ["theThao", "bua", "giaDinh"] as const) expect(trong[k]).toMatchObject({ trangThai: "chua-du", muc: [] });
    expect(boCau(HO_SO_LAN, "diUng").bua.thieu).toEqual(["diUng"]);
    expect(boCau(HO_SO_LAN, "hanChe").theThao.thieu).toEqual(["hanChe"]);
    expect(taoBaoCao({ ...HO_SO_LAN, gt: null }, NGAY_MAU)!.chiSo[0]).toMatchObject({ ma: "cao", thanh: null, nguon: null });
    expect(taoBaoCao({ ...HO_SO_LAN, ns: "2027-05-01" }, NGAY_MAU)).toBeNull();
  });

  it("[SK-BC-09] khác tuổi ⇒ tham chiếu khác; số đo cũ so theo tuổi LÚC ĐO", () => {
    const teen = taoBaoCao({ ...HO_SO_LAN, ns: "2012-12-29" }, NGAY_MAU)!;
    expect(teen.chiSo.find((c) => c.ma === "ngu")!.so).toContain("8–10 giờ");
    const cu = taoBaoCao({ ...HO_SO_LAN, do: { ngay: "2025-12-29", cao: 127, nang: 25 } }, NGAY_MAU)!;
    expect(cu.chiSo[0]!.so).toContain("bé gái 8 tuổi:");
    const lon = taoBaoCao({ ...HO_SO_LAN, ns: "1990-01-01", canHoiBacSi: false, tl: { ngu: ["6"], vdTuan: ["duoi60"] } }, NGAY_MAU)!;
    expect(lon.chiSo.map((c) => c.ma)).toEqual(["cao", "nang", "ngu", "vd"]);
    expect(lon.chiSo[0]!.thanh).toBeNull();
    expect(taoBaoCao({ ...HO_SO_LAN, ns: "1990-01-01", canHoiBacSi: true }, NGAY_MAU)!).toMatchObject({ theThao: { muc: [] }, bua: { muc: [] } });
  });

  it("[SK-BC-10] không lời hứa, không chẩn đoán, không ăn kiêng trong mọi chữ của thư viện và báo cáo", () => {
    const xau = /tăng chiều cao|giảm cân|calo|thiếu chất|suy dinh dưỡng|béo phì|thừa cân|thấp còi|bất thường|chữa/i;
    const chu = JSON.stringify([MON_VAN_DONG, MON_AN, HOAT_DONG_GIA_DINH, NHOM_CAU, lan, minh]);
    expect(chu.match(xau)).toBeNull();
    const lechNhieu = taoBaoCao({ ...HO_SO_LAN, do: { ngay: NGAY_MAU, cao: 110, nang: 40 } }, NGAY_MAU)!;
    expect(lechNhieu.chuY[0]!.ma).toBe("so-do");
    expect(JSON.stringify(lechNhieu).match(xau)).toBeNull();
  });

  it("[SK-BC-11] mọi mã trong thư viện khớp lựa chọn của câu hỏi; tối đa 3 gợi ý", () => {
    const co = (c: Parameters<typeof cauTheoMa>[0]) => cauTheoMa(c).o.map((o) => o[0]);
    for (const m of MON_VAN_DONG) for (const [k, ds] of [["thich", m.thich], ["kieu", m.kieu], ["cho", m.cho], ["dungCu", m.can], ["khongThich", m.tranh]] as const) for (const x of ds) expect(co(k)).toContain(x);
    for (const h of HOAT_DONG_GIA_DINH) for (const [k, ds] of [["cung", h.cung], ["ranh", h.ranh], ["thich", h.thich], ["dungCu", h.can], ["khongThich", h.tranh]] as const) for (const x of ds) expect(co(k)).toContain(x);
    const tp = [...co("diUng"), ...co("khongAn"), "nuoc-mam"];
    for (const n of Object.values(NGUYEN_LIEU)) for (const x of n.co) expect(tp).toContain(x);
    for (const m of MON_AN) for (const x of m.kieu) expect(co("mon")).toContain(x);
    for (const b of [lan, minh]) for (const k of ["theThao", "giaDinh"] as const) expect(b[k].muc.length).toBeGreaterThanOrEqual(2);
    for (const b of [lan, minh]) for (const k of ["theThao", "giaDinh"] as const) expect(b[k].muc.length).toBeLessThanOrEqual(3);
  });

  it("[SK-BC-12] bấm lựa chọn và đọc lại dữ liệu lưu", () => {
    expect(bamLuaChon({ diUng: ["khong"] }, "diUng", "trung")).toEqual({ diUng: ["trung"] });
    expect(bamLuaChon({ diUng: ["trung"] }, "diUng", "khong")).toEqual({ diUng: ["khong"] });
    expect(bamLuaChon({ ngu: ["9"] }, "ngu", "9")).toEqual({});
    expect(docTraLoiBaoCao({ diUng: ["khong", "trung"], ngu: ["9", "10"], la: ["x"], vd: "45" })).toEqual({ diUng: ["trung"], ngu: ["9"] });
    expect(docTraLoiBaoCao(null)).toEqual({});
    expect(new Set(MA_CAU).size).toBe(NHOM_CAU.flatMap((n) => n.cau).length);
  });
});

const NGUYEN_LIEU_KHONG_RO = ["bánh mì"];
const giaoNhau = (a: string[], b: string[]) => a.filter((x) => b.includes(x));
