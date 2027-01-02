import { describe, expect, it } from "vitest";
import { bamLuaChon, cauTheoMa, chuCua, docTraLoiBaoCao, MA_CAU, NHOM_CAU, oCua, traLoiBaoCaoHopLe, type TraLoiBaoCao } from "./cau-hoi";
import { HO_SO_MAU_1, HO_SO_MAU_2, NGAY_MAU } from "./ho-so-mau";
import { soSanhBaoCao, soSanhHoSo } from "./so-sanh";
import { taoBaoCao, thoiQuen, type BaoCaoSucKhoe, type HoSoBaoCao } from "./tao-bao-cao";
import { chuNguyenLieu, NGUYEN_LIEU, nguyenLieu, nhomCua, type MaNguyenLieu } from "./nguyen-lieu";
import { HOAT_DONG_GIA_DINH, MON_AN, MON_VAN_DONG } from "./thu-vien";

const bc = (hs: HoSoBaoCao, tl: TraLoiBaoCao = {}) => taoBaoCao({ ...hs, tl: { ...hs.tl, ...tl } }, NGAY_MAU)!;
const boCau = (hs: HoSoBaoCao, ...ds: (keyof TraLoiBaoCao)[]) => taoBaoCao({ ...hs, tl: Object.fromEntries(Object.entries(hs.tl).filter(([k]) => !ds.includes(k as never))) }, NGAY_MAU)!;
const idMon = (b: BaoCaoSucKhoe) => b.bua.muc.flatMap((x) => [...x.mon, ...x.doi]).map((m) => m.id);
const id = (ds: readonly { id: string }[]) => ds.map((x) => x.id);

describe("Báo cáo sức khỏe cá nhân", () => {
  const m1 = bc(HO_SO_MAU_1);
  const m2 = bc(HO_SO_MAU_2);

  it("[SK-BC-01] hồ sơ mẫu 1: đúng số tham chiếu theo tuổi và giới, đúng môn Owner nêu", () => {
    expect(m1.thang).toBe(108);
    const theo = Object.fromEntries(m1.chiSo.map((c) => [c.ma, c]));
    expect(theo.cao!.so).toContain("bé gái 9 tuổi: 132,5 cm");
    expect(theo.cao!.trangThai).toBe("ghi-nhan");
    expect(theo.ngu!.so).toContain("9–12 giờ");
    expect(theo.vd!.so).toContain("60 phút");
    expect(id(m1.theThao.muc).slice(0, 2)).toEqual(["nhay-hien-dai", "dap-xe"]);
    expect(m1.chuY.map((x) => x.ma)).toEqual(["ngu-lech", "rau-it", "van-dong-thieu"]);
    expect(m1.bua.muc.map((b) => b.mon[0]!.id)).toEqual(["com-trung", "ca-kho", "thit-rim", "trai-cay"]);
    expect(JSON.stringify([m1, m2])).not.toMatch(/undefined|NaN|null giờ/);
  });

  it("[SK-BC-02] hồ sơ mẫu 2 cùng tuổi, trả lời khác ⇒ mọi phần đều khác", () => {
    expect(id(m2.theThao.muc).slice(0, 2)).toEqual(["bong-da", "tiep-suc"]);
    for (const k of ["chuY", "theThao", "bua", "giaDinh", "diemSang"] as const) expect(m2[k]).not.toEqual(m1[k]);
    expect(giaoNhau(id(m2.theThao.muc), id(m1.theThao.muc))).toEqual([]);
  });

  it("[SK-BC-03] cùng đầu vào ⇒ cùng kết quả; đổi tên chỉ đổi tên", () => {
    expect(bc(structuredClone(HO_SO_MAU_1))).toEqual(m1);
    const khac = taoBaoCao({ ...HO_SO_MAU_1, ten: "Bé Na" }, NGAY_MAU)!;
    expect(JSON.parse(JSON.stringify(khac).replaceAll("Bé Na", "Hồ sơ mẫu 1"))).toEqual(m1);
  });

  it("[SK-BC-04] đổi một câu chỉ đổi phần liên quan", () => {
    const doiMon = bc(HO_SO_MAU_1, { mon: ["nuoc"] });
    expect(doiMon.bua).not.toEqual(m1.bua);
    expect({ ...doiMon, bua: null }).toEqual({ ...m1, bua: null });
    expect(bc(HO_SO_MAU_1, { ngu: ["7"] }).chuY[0]!.ma).toBe("ngu-thieu");
    const doiThich = bc(HO_SO_MAU_1, { thich: ["khoe-kheo"] });
    expect(doiThich.theThao).not.toEqual(m1.theThao);
    expect([doiThich.chiSo, doiThich.chuY, doiThich.bua]).toEqual([m1.chiSo, m1.chuY, m1.bua]);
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
          const { bua } = bc(HO_SO_MAU_1, { diUng: dung.length ? dung : ["khong"], khongAn: [k], mon: [mon] });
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
    expect(bc(HO_SO_MAU_1, { diUng: ["khong"] }).bua.luuYDiUng).toEqual([]);
  });

  it("[SK-BC-17] 🔴 loại từng nguyên liệu, từng gia vị × 128 tổ hợp dị ứng: không món chính, món đổi hay thứ thay thế nào còn thứ đó; hết món thì nói thẳng", () => {
    // Dò theo CHỮ in ra màn, viết tay: mã nào không có chữ ở đây là đỏ.
    const CHU: Record<string, RegExp> = {
      gao: /gạo|bún|bánh phở|cơm|cháo|xôi/i, "gao-nep": /gạo nếp|xôi/i, bun: /bún/i, "banh-pho": /phở/i, mien: /miến/i, "banh-mi": /bánh mì/i, "khoai-lang": /khoai lang/i, bap: /bắp/i,
      "dau-xanh": /đậu xanh/i, "dau-do": /đậu đỏ/i, "dau-phong": /đậu phộng/i,
      "dua-leo": /dưa leo/i, "ca-chua": /cà chua/i, "ca-rot": /cà rốt/i, "bi-do": /bí đỏ/i, "bi-xanh": /bí xanh/i, "su-su": /su su/i, "dau-que": /đậu que/i, "bong-cai": /bông cải/i, "gia-do": /giá đỗ/i, "hanh-tay": /hành tây/i, nam: /nấm/i, cai: /rau cải|cải xào/i, "rau-muong": /rau muống/i, "mong-toi": /mồng tơi/i, "rau-thom": /rau thơm/i,
      chuoi: /chuối/i, "qua-mua": /trái cây/i, "sua-chua": /sữa chua/i,
      "nuoc-mam": /nước mắm/i, "nuoc-tuong": /nước tương/i, "dau-an": /dầu ăn/i, muoi: /muối/i, gung: /gừng/i, toi: /tỏi/i, hanh: /tỏi, hành/i,
    };
    const loai = ["trung", "sua", "ca", "tom-cua", "dau-phong", "dau-nanh", "lua-mi"];
    const tung = cauTheoMa("khongAn").them!.nhom.flatMap((n) => n.o.map((o) => o[0]));
    expect(Object.keys(CHU).sort()).toEqual([...tung].sort());
    const xau = new Set<string>();
    let dem = 0;
    const soi = (khongAn: string[], diUng: string[], mon: string) => {
      const { bua } = bc(HO_SO_MAU_1, { diUng, khongAn, mon: [mon] });
      dem++;
      if (bua.trangThai === "chua-du" ? !/Không còn món nào/.test(bua.ghiChu) : bua.muc.some((b) => (b.mon.length === 0) !== !!b.trong)) xau.add(`trống không nói: ${khongAn}|${diUng}`);
      for (const b of bua.muc) for (const m of [...b.mon, ...b.doi]) {
        const chu = `${b.ten.includes("cơm") ? "cơm; " : ""}${m.ten}; ${m.nguyenLieu}; ${m.thay?.split(" thì dùng ")[1] ?? ""}`;
        for (const k of khongAn) if (CHU[k]!.test(chu)) xau.add(`${k}: ${chu}`);
      }
    };
    for (const k of tung) {
      for (let bit = 0; bit < 1 << loai.length; bit++) soi([k], bit ? loai.filter((_, i) => bit & (1 << i)) : ["khong"], "com");
      for (const mon of ["nuoc", "banh", "trai-cay"]) soi([k], ["khong"], mon);
      for (const k2 of tung) if (k2 !== k) soi([k, k2], ["khac"], "nuoc");
    }
    expect([...xau]).toEqual([]);
    expect(dem).toBe(tung.length * (128 + 3) + tung.length * (tung.length - 1));
    // Loại một thứ thường không làm mất cả ngày ăn.
    for (const k of ["nuoc-mam", "ca-chua", "hanh", "gao"]) expect(bc(HO_SO_MAU_1, { khongAn: [k] }).bua.muc.filter((b) => b.mon.length).length, k).toBeGreaterThanOrEqual(3);
    expect(bc(HO_SO_MAU_1, { khongAn: tung }).bua).toMatchObject({ trangThai: "chua-du", muc: [], thieu: ["khongAn"] });
  });

  it("[SK-BC-18] 🔴 «dị ứng loại khác»: vẫn giữ món theo nguyên liệu đã khai, bỏ đồ làm sẵn, nói rõ CHƯA lọc được, nhắc đọc nhãn và hỏi bác sĩ", () => {
    const { bua } = bc(HO_SO_MAU_1, { diUng: ["khac"], mon: ["banh"] });
    expect(bua.trangThai).toBe("du");
    expect(bua.muc.every((b) => b.mon.length > 0)).toBe(true);
    expect(JSON.stringify(bua.muc.map((b) => [b.mon, b.doi]))).not.toMatch(/bánh mì/i);
    for (const x of ["chưa lọc được", "nhãn", "bác sĩ trước khi cho ăn"]) expect(bua.ghiChu).toContain(x);
    expect(bua.ghiChu).not.toMatch(/an toàn/i);
    expect(bua.luuYDiUng.length).toBeGreaterThanOrEqual(3);
    // Kèm một dị ứng có tên ⇒ thứ có tên vẫn bị lọc.
    expect(JSON.stringify(bc(HO_SO_MAU_1, { diUng: ["trung", "khac"] }).bua.muc)).not.toMatch(/trứng/i);
  });

  it("[SK-BC-19] hai bé cùng tuổi, cùng sở thích, khác thói quen và dị ứng ⇒ khác cả môn, bữa ăn lẫn hoạt động", () => {
    const chung: TraLoiBaoCao = { thich: ["nhac", "bong"], khongThich: ["khong"], kieu: ["nha"], cho: ["trong", "ngoai"], dungCu: ["bong"], hanChe: ["khong"], khongAn: ["khong"], mon: ["nuoc"], cung: ["me"], ranh: ["toi", "cuoi-tuan"] };
    const tao = (tl: TraLoiBaoCao) => taoBaoCao({ ...HO_SO_MAU_1, tl: { ...chung, ...tl } }, NGAY_MAU)!;
    const deu = tao({ ngu: ["10"], nguDeu: ["deu"], vd: ["90"], mh: ["duoi1"], rau: ["6-7"], diUng: ["khong"] });
    const kem = tao({ ngu: ["7"], nguDeu: ["lech"], vd: ["15"], mh: ["tren3"], rau: ["6-7"], diUng: ["ca"] });
    expect(id(kem.theThao.muc)).not.toEqual(id(deu.theThao.muc));
    expect(id(kem.giaDinh.muc)).not.toEqual(id(deu.giaDinh.muc));
    expect(idMon(kem)).not.toEqual(idMon(deu));
    // Từng thói quen MỘT mình cũng đổi được ít nhất một phần, và nói ra lý do.
    const nen: TraLoiBaoCao = { ngu: ["10"], nguDeu: ["deu"], vd: ["90"], mh: ["duoi1"], rau: ["6-7"], diUng: ["khong"] };
    for (const [doi, lyDo] of [[{ ngu: ["7"] }, /dịu lại trước giờ ngủ|hôm nào vội/], [{ mh: ["tren3"] }, /xem màn hình/], [{ vd: ["15"] }, /bắt đầu lại|thêm một lượt vận động/]] as const) {
      const b = tao({ ...nen, ...doi });
      expect([b.theThao.muc, b.bua.muc, b.giaDinh.muc]).not.toEqual([deu.theThao.muc, deu.bua.muc, deu.giaDinh.muc]);
      expect(JSON.stringify([b.theThao.muc, b.bua.muc, b.giaDinh.muc])).toMatch(lyDo);
      expect(JSON.stringify([deu.theThao.muc, deu.bua.muc, deu.giaDinh.muc])).not.toMatch(lyDo);
    }
    expect(thoiQuen({}, 108)).toEqual({ nguKem: false, manHinhNhieu: false, itVanDong: false });
  });

  it("[SK-BC-20] người lớn: không trò trẻ con, không «sau giờ học», «tan học», «chuẩn bị cặp»; trẻ thì vẫn có", () => {
    const chu = (ns: string) => {
      const ra: string[] = [];
      for (const t of cauTheoMa("thich").o.map((o) => o[0]))
        for (const [ngu, rau, v] of [["6", "0-2", 0], ["8", "3-5", 1]] as const)
          ra.push(JSON.stringify(taoBaoCao({ ...HO_SO_MAU_1, ten: "Mẹ", ns, canHoiBacSi: false, tl: { ...HO_SO_MAU_1.tl, ngu: [ngu], nguDeu: ["lech"], rau: [rau], vd: [["15", "45"][v]!], vdTuan: [["duoi60", "60-149"][v]!], thich: [t], kieu: ["nha", "ban", "mot-minh"], khongThich: ["khong"], cho: ["trong", "ngoai", "ho-boi"], dungCu: ["bong", "vot", "xe-dap", "day-nhay"] } }, NGAY_MAU)));
      return ra.join("\n");
    };
    const TRE = /đuổi bắt|bịt mắt|tiếp sức|vượt chướng ngại|Leo trèo|sau giờ học|tan học|chuẩn bị cặp|sáng thứ Hai|con vật|loại lá|lúc đi chợ|chạy nhảy|khi con|trẻ/i;
    expect(chu("1990-01-01").match(TRE)).toBeNull();
    expect(chu("2017-12-29")).toMatch(TRE);
    // Người lớn thích chạy vẫn có môn của mình.
    const chay = taoBaoCao({ ...HO_SO_MAU_1, ten: "Bố", ns: "1988-01-01", canHoiBacSi: false, tl: { ...HO_SO_MAU_1.tl, thich: ["chay"] } }, NGAY_MAU)!;
    expect(id(chay.theThao.muc)).toContain("di-nhanh");
    expect(chay.theThao.muc[0]!.lyDo[0]).toBe("Bố thích chạy bộ, đi nhanh");
    expect([chuCua("thich", "chay"), chuCua("thich", "chay", false)]).toEqual(["Chạy nhảy, đuổi bắt", "Chạy bộ, đi nhanh"]);
  });

  it("[SK-BC-21] ngại đông người ⇒ không môn hay hoạt động nào ở chỗ đông", () => {
    const DONG = ["bong-da", "tiep-suc", "leo-treo", "boi", "cong-vien", "boi-cung"];
    const gap = new Set<string>();
    for (const t of cauTheoMa("thich").o.map((o) => o[0]))
      for (const [ngai, cho] of [[false, ["ngoai", "ho-boi"]], [false, ["ngoai"]], [true, ["ngoai", "ho-boi"]], [true, ["ngoai"]]] as const) {
        const b = bc(HO_SO_MAU_2, { thich: [t], kieu: ["nha", "ban"], cho, ranh: ["cuoi-tuan"], cung: ["me", "bo"], khongThich: [ngai ? "dong-nguoi" : "khong"] });
        const co = [...id(b.theThao.muc), ...id(b.giaDinh.muc)].filter((x) => DONG.includes(x));
        if (ngai) expect(co, t).toEqual([]);
        else co.forEach((x) => gap.add(x));
      }
    expect([...gap].sort()).toEqual([...DONG].sort());
  });

  it("[SK-BC-22] mỗi điểm tốt, mỗi chỉ số và mỗi điều chú ý đều kèm một việc nên làm; hai báo cáo mẫu không gắn tên người", () => {
    for (const b of [m1, m2, bc(HO_SO_MAU_1, { nguDeu: ["deu"], vd: ["90"], rau: ["6-7"], mh: ["duoi1"] }), taoBaoCao({ ...HO_SO_MAU_1, ns: "1990-01-01", canHoiBacSi: false, tl: { ...HO_SO_MAU_1.tl, vdTuan: ["tren300"] } }, NGAY_MAU)!]) {
      for (const x of [...b.chiSo, ...b.diemSang]) expect(x.viec.length, JSON.stringify(x)).toBeGreaterThan(10);
      for (const d of b.chuY) expect(d.viec.length).toBeGreaterThan(0);
    }
    expect(m2.diemSang.length).toBeGreaterThan(0);
    expect([HO_SO_MAU_1.ten, HO_SO_MAU_2.ten]).toEqual(["Hồ sơ mẫu 1", "Hồ sơ mẫu 2"]);
    expect(JSON.stringify([m1, m2])).not.toMatch(/\bLan\b|\bMinh\b/);
  });

  it("[SK-BC-23] so hai lần: mỗi dòng có gợi ý đổi theo; mục hồ sơ đổi thì nói phần nào đã tính lại; bỏ trống thì không nói đã đổi", () => {
    const truoc = bc(HO_SO_MAU_1, { vd: ["30"] });
    const s = soSanhBaoCao(truoc, m1);
    for (const d of s.dong) expect(d.goiY.length, d.ma).toBeGreaterThan(10);
    expect(s.dong.find((d) => d.ma === "vd")).toMatchObject({ doi: true });
    expect(s.dong.find((d) => d.ma === "rau")!.goiY).toMatch(/^Chưa đổi/);
    expect(soSanhHoSo({}, { diUng: ["tom-cua"] }, true)).toEqual([{ ma: "diUng", ten: "Dị ứng", truoc: "Chưa khai", nay: "Tôm, cua, mực", doi: true, goiY: "Đã lọc lại món. Vẫn đọc nhãn mỗi lần mua." }]);
    expect(soSanhHoSo({ diUng: ["trung"], thich: ["xe"] }, { thich: ["xe"] }, true)).toEqual([]);
  });

  it("[SK-BC-24] kiểm chặt trước khi lưu: mã lạ, sai số lượng, trùng, mâu thuẫn, sai nhóm tuổi, trống ⇒ từ chối", () => {
    expect(traLoiBaoCaoHopLe(HO_SO_MAU_1.tl as Record<string, readonly string[]>, true)).toBe(true);
    expect(traLoiBaoCaoHopLe({ khongAn: ["ca", "gung"], vdTuan: ["duoi60"] }, false)).toBe(true);
    for (const x of [{}, { la: ["x"] }, { ngu: ["99"] }, { ngu: [] }, { ngu: ["9", "10"] }, { thich: ["xe", "xe"] }, { diUng: ["khong", "trung"] }, { vdTuan: ["duoi60"] }]) expect(traLoiBaoCaoHopLe(x as Record<string, readonly string[]>, true), JSON.stringify(x)).toBe(false);
    expect(traLoiBaoCaoHopLe({ vd: ["15"] }, false)).toBe(false);
    // Mã lựa chọn không trùng nhau trong một câu.
    for (const n of NHOM_CAU) for (const c of n.cau) expect(new Set(oCua(c).map((o) => o[0])).size, c.id).toBe(oCua(c).length);
  });

  it("[SK-BC-06] 🔴 không câu nào khẳng định đã loại hết; có nhắc đọc nhãn, dính chéo, hỏi bác sĩ", () => {
    for (const d of ["trung", "sua", "ca", "tom-cua", "dau-phong", "dau-nanh", "lua-mi"]) {
      const { bua } = bc(HO_SO_MAU_1, { diUng: [d] });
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
      const muc = bc(HO_SO_MAU_1, { mon: [mon] }).bua.muc;
      const ba = muc.slice(0, 3).map((b) => dam(b.mon[0]!.id));
      expect(new Set(ba).size, `${mon}: ${ba}`).toBe(3);
      for (const b of muc.slice(0, 3)) expect(b.coGi, b.ten).toMatch(/tinh bột.*chất đạm.*(rau|trái cây)/);
    }
    expect(m1.bua.muc[0]!.coGi).toBe("Có tinh bột, chất đạm và rau");
  });

  it("[SK-BC-14] 🔴 không biến câu trả lời ước chừng thành con số thiếu hụt", () => {
    const xau: string[] = [];
    for (const ngu of ["6", "7", "8", "9"]) for (const vd of ["15", "30", "45"]) for (const mh of ["1-2", "tren3"]) xau.push(...(JSON.stringify(bc(HO_SO_MAU_1, { ngu: [ngu], vd: [vd], mh: [mh] }).chuY).match(/thiếu khoảng[^.]*|cộng cả tuần[^.]*|\d+ phút vận động mỗi ngày nữa/gi) ?? []));
    expect(xau).toEqual([]);
  });

  it("[SK-BC-15] bốn hồ sơ của Owner (A, B, C, D): cùng tuổi, giới, số đo; phần nào đổi đúng căn cứ phần đó", () => {
    const chung = { ...HO_SO_MAU_1, ten: "Bé" };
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
    for (const m of m1.bua.muc.flatMap((b) => b.mon)) expect(m.nguyenLieu).toBe(chuNguyenLieu(MON_AN.find((x) => x.id === m.id)!.nl));
    const be4 = taoBaoCao({ ...HO_SO_MAU_1, ns: "2022-12-29", tl: { ...HO_SO_MAU_1.tl, mon: ["nuoc"] } }, NGAY_MAU)!;
    expect(JSON.stringify(be4.bua)).not.toContain("đậu phộng");
    expect(JSON.stringify(be4.bua)).toContain("Cắt nhỏ, bỏ hạt");
    expect(JSON.stringify(m1.bua)).not.toContain("Cắt nhỏ, bỏ hạt");
    expect(JSON.stringify(m1.bua)).toContain("Gỡ hết xương");
    const lon = taoBaoCao({ ...HO_SO_MAU_1, ns: "1990-01-01", canHoiBacSi: false }, NGAY_MAU)!;
    expect(JSON.stringify(lon.bua)).not.toContain("Gỡ hết xương");
    for (const m of MON_VAN_DONG) expect(m.anToan.length, m.id).toBeGreaterThan(15);
  });

  it("[SK-BC-07] hạn chế vận động: đau khớp bỏ môn nhảy, hen bỏ môn gắng sức, bác sĩ dặn ⇒ không gợi ý môn", () => {
    const theo = new Map(MON_VAN_DONG.map((m) => [m.id, m]));
    const tatCa = cauTheoMa("thich").o.map((o) => o[0]);
    for (const t of tatCa) {
      expect(bc(HO_SO_MAU_1, { thich: [t], hanChe: ["khop"] }).theThao.muc.some((m) => theo.get(m.id)!.nhay)).toBe(false);
      expect(bc(HO_SO_MAU_2, { thich: [t], hanChe: ["hen"] }).theThao.muc.some((m) => theo.get(m.id)!.gangSuc)).toBe(false);
    }
    for (const h of ["bac-si", "chan-thuong"]) {
      const kq = bc(HO_SO_MAU_2, { hanChe: [h] });
      expect(kq.theThao).toMatchObject({ trangThai: "can-hoi", muc: [] });
      expect(kq.giaDinh.muc.some((m) => HOAT_DONG_GIA_DINH.find((x) => x.id === m.id)!.gangSuc)).toBe(false);
    }
  });

  it("[SK-BC-08] thiếu dữ liệu ⇒ nói chưa đủ, không đoán", () => {
    const trong = taoBaoCao({ ...HO_SO_MAU_1, do: null, tl: {} }, NGAY_MAU)!;
    expect(trong.chiSo).toEqual([]);
    expect(trong.chuY).toEqual([]);
    for (const k of ["theThao", "bua", "giaDinh"] as const) expect(trong[k]).toMatchObject({ trangThai: "chua-du", muc: [] });
    expect(boCau(HO_SO_MAU_1, "diUng").bua.thieu).toEqual(["diUng"]);
    expect(boCau(HO_SO_MAU_1, "hanChe").theThao.thieu).toEqual(["hanChe"]);
    expect(taoBaoCao({ ...HO_SO_MAU_1, gt: null }, NGAY_MAU)!.chiSo[0]).toMatchObject({ ma: "cao", thanh: null, nguon: null });
    expect(taoBaoCao({ ...HO_SO_MAU_1, ns: "2027-05-01" }, NGAY_MAU)).toBeNull();
  });

  it("[SK-BC-09] khác tuổi ⇒ tham chiếu khác; số đo cũ so theo tuổi LÚC ĐO", () => {
    const teen = taoBaoCao({ ...HO_SO_MAU_1, ns: "2012-12-29" }, NGAY_MAU)!;
    expect(teen.chiSo.find((c) => c.ma === "ngu")!.so).toContain("8–10 giờ");
    const cu = taoBaoCao({ ...HO_SO_MAU_1, do: { ngay: "2025-12-29", cao: 127, nang: 25 } }, NGAY_MAU)!;
    expect(cu.chiSo[0]!.so).toContain("bé gái 8 tuổi:");
    const lon = taoBaoCao({ ...HO_SO_MAU_1, ns: "1990-01-01", canHoiBacSi: false, tl: { ngu: ["6"], vdTuan: ["duoi60"] } }, NGAY_MAU)!;
    expect(lon.chiSo.map((c) => c.ma)).toEqual(["cao", "nang", "ngu", "vd"]);
    expect(lon.chiSo[0]!.thanh).toBeNull();
    expect(taoBaoCao({ ...HO_SO_MAU_1, ns: "1990-01-01", canHoiBacSi: true }, NGAY_MAU)!).toMatchObject({ theThao: { muc: [] }, bua: { muc: [] } });
  });

  it("[SK-BC-10] không lời hứa, không chẩn đoán, không ăn kiêng trong mọi chữ của thư viện và báo cáo", () => {
    const xau = /tăng chiều cao|giảm cân|calo|thiếu chất|suy dinh dưỡng|béo phì|thừa cân|thấp còi|bất thường|chữa/i;
    const chu = JSON.stringify([MON_VAN_DONG, MON_AN, HOAT_DONG_GIA_DINH, NHOM_CAU, m1, m2]);
    expect(chu.match(xau)).toBeNull();
    const lechNhieu = taoBaoCao({ ...HO_SO_MAU_1, do: { ngay: NGAY_MAU, cao: 110, nang: 40 } }, NGAY_MAU)!;
    expect(lechNhieu.chuY[0]!.ma).toBe("so-do");
    expect(JSON.stringify(lechNhieu).match(xau)).toBeNull();
  });

  it("[SK-BC-11] mọi mã trong thư viện khớp lựa chọn của câu hỏi; tối đa 3 gợi ý", () => {
    const co = (c: Parameters<typeof cauTheoMa>[0]) => oCua(cauTheoMa(c)).map((o) => o[0]);
    for (const m of MON_VAN_DONG) for (const [k, ds] of [["thich", m.thich], ["kieu", m.kieu], ["cho", m.cho], ["dungCu", m.can], ["khongThich", m.tranh]] as const) for (const x of ds) expect(co(k)).toContain(x);
    for (const h of HOAT_DONG_GIA_DINH) for (const [k, ds] of [["cung", h.cung], ["ranh", h.ranh], ["thich", h.thich], ["dungCu", h.can], ["khongThich", h.tranh]] as const) for (const x of ds) expect(co(k)).toContain(x);
    const tp = [...co("diUng"), ...co("khongAn"), "nuoc-mam"];
    for (const n of Object.values(NGUYEN_LIEU)) for (const x of n.co) expect(tp).toContain(x);
    for (const m of MON_AN) for (const x of m.kieu) expect(co("mon")).toContain(x);
    for (const b of [m1, m2]) for (const k of ["theThao", "giaDinh"] as const) expect(b[k].muc.length).toBeGreaterThanOrEqual(2);
    for (const b of [m1, m2]) for (const k of ["theThao", "giaDinh"] as const) expect(b[k].muc.length).toBeLessThanOrEqual(3);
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
