// @vitest-environment node
/**
 * [GGD-LUOI-*] LƯỚI QUÉT CẢ CÂY (OD-04): mọi phép ghi lên `Lead` có thể đặt người phụ trách phải đi qua cổng «không gọi», hoặc nằm trong
 * danh sách miễn CÓ LÝ DO. Thêm một chỗ ghi mới ⇒ số đếm lệch ⇒ đỏ. Gỡ cổng ở một cửa ⇒ dấu cổng biến mất ⇒ đỏ.
 *
 * Giới hạn thật của lưới: chỉ thấy `<x>.lead.<create|update|updateMany|upsert|createMany>(` viết thẳng và SQL thô; không thấy ghi lồng qua
 * quan hệ của model khác. Cây script vận hành do `luoi-ghi-nguoi-phu-trach-script.test.ts` canh (CI private). Hành vi của từng cửa do `cong-tuyen-sinh.test.ts` và `tests/disc-db/goc-gia-dinh-od4.test.ts` canh.
 */
import { describe, expect, it } from "vitest";
import { doc, quet, tep } from "./luoi-ghi-nguoi-phu-trach.quet";

type Muc = {
  /** Số phép ghi NÊU RÕ người phụ trách (`assignedToId` / `assignmentWrite` / `assignedTo: {`). */
  neuRo: number;
  /** Số phép ghi trải một đối tượng (`data: x`, `...x`) — không đọc được bằng mắt máy nên phải khai. */
  traiDoiTuong: number;
  /** Dấu cổng trong tệp: [mẫu, số lần]. Rỗng ⇒ tệp được MIỄN, lý do bắt buộc. */
  cong: readonly (readonly [RegExp, number])[];
  lyDo: string;
};

const BANG: Record<string, Muc> = {
  "app/(admin)/admin/leads/actions.ts": {
    neuRo: 1,
    traiDoiTuong: 3,
    cong: [
      [/if \(d\.toSaleId && !duocVaoTuyenSinh\(lead\.familyConsentStage\)\)/g, 1],
      [/if \(!duocVaoTuyenSinh\(lead\.familyConsentStage\)\) return \{ ok: false, error: LY_DO_CHUA_VAO_TUYEN_SINH \}/g, 1],
      [/parsed\.data !== 'DA_MAT' && !duocVaoTuyenSinh\(before\.familyConsentStage\)/g, 1],
    ],
    lyDo: "transferLead (+ addLeadTask, updateLeadStatus). Ba phép trải còn lại: sửa ô hồ sơ / lý do mất, không có cột người phụ trách.",
  },
  "app/api/admin/import/leads/registered/route.ts": {
    neuRo: 2,
    traiDoiTuong: 0,
    cong: [
      [/const nguoiPhuTrach = keThua\.kieu === "GIU" \? null : c\.assignedToId;/g, 1],
      [/duocTuyenSinh && saleTrongFile/g, 1],
      [/const bacMoi = duocTuyenSinh \? bacTrongFile : undefined;/g, 1],
    ],
    lyDo: "Lượt tạo: số có hồ sơ cũ chưa đồng ý ⇒ không gán theo tệp. Lượt gộp vào lead có sẵn bị cổng.",
  },
  "app/api/admin/import/leads/route.ts": { neuRo: 0, traiDoiTuong: 2, cong: [], lyDo: "Lượt tạo (trải cột thừa kế bậc) + bản cập nhật lead trùng: không mang người phụ trách; chia đi qua chiaChoLead." },
  "app/api/leads/route.ts": { neuRo: 0, traiDoiTuong: 1, cong: [], lyDo: "Chỉ TẠO lead mới, không đặt người phụ trách." },
  "lib/cong-thong-tin/tao-lead.ts": { neuRo: 0, traiDoiTuong: 2, cong: [], lyDo: "Tạo lead mới (trải cột đồng ý + thừa kế bậc) + bổ sung địa chỉ; không đặt người phụ trách." },
  "lib/goc-gia-dinh/server/lead-tai-khoan.ts": { neuRo: 0, traiDoiTuong: 2, cong: [], lyDo: "Lead của tài khoản chưa có số: câu tạo trải cột đồng ý (TAI_LIEU) + cộng bộ quà; không đặt người phụ trách, không chia." },
  "lib/crm/lead-qualify.ts": { neuRo: 0, traiDoiTuong: 1, cong: [], lyDo: "Chỉ TẠO lead mới (trải cột thừa kế bậc); không đặt người phụ trách. Đường chưa có nơi gọi ([QN-W5])." },
  "lib/lead/gop-lead.ts": { neuRo: 0, traiDoiTuong: 1, cong: [], lyDo: "Gộp lead trùng: phép ghi tiến độ luồng DISC (familyRole/familyJourney/familyProfileRequestedAt, chỉ bổ sung chỗ trống) — không có cột người phụ trách." },
  "lib/disc/crm-that.ts": { neuRo: 0, traiDoiTuong: 1, cong: [], lyDo: "Tạo lead mới (trải cột đồng ý + thừa kế bậc); không đặt người phụ trách." },
  "lib/crm/convert-lead-v2.ts": { neuRo: 0, traiDoiTuong: 1, cong: [], lyDo: "Chốt ghi danh (đường tiền) — không đặt người phụ trách." },
  "lib/finance/hoa-don/ghi-nguoi-mua.ts": { neuRo: 0, traiDoiTuong: 1, cong: [], lyDo: "Đồng bộ ô người mua hoá đơn." },
  "lib/portal/ghi-ho-so-ph.ts": { neuRo: 0, traiDoiTuong: 1, cong: [], lyDo: "Đồng bộ hồ sơ phụ huynh." },
  "lib/students/dong-bo-lead-db.ts": { neuRo: 0, traiDoiTuong: 1, cong: [], lyDo: "Đồng bộ ô chung học viên ↔ lead." },
  "lib/crm/handover.ts": { neuRo: 1, traiDoiTuong: 0, cong: [[/ {2}chanNeuChuaTuyenSinh\(lead\);/g, 2]], lyDo: "Bàn giao + phân Sale." },
  "lib/lead-handover/service.ts": { neuRo: 1, traiDoiTuong: 0, cong: [[/and\.push\(LOC_LEAD_VAO_TUYEN_SINH\);/g, 1]], lyDo: "Bàn giao hàng loạt: lọc ngay ở câu chọn lead." },
  "lib/lead/assign-lead.ts": {
    neuRo: 3,
    traiDoiTuong: 1,
    cong: [[/if \(!\(await leadDuocTuChia\(leadId\)\)\) \{/g, 1]],
    lyDo: "Hai phép trong chiaChoLead sau cổng; phép thứ ba (ghiNhanNhapLai) chỉ ĐỌC người phụ trách. Phép trải: tạo lead ở assignLead, không đặt người.",
  },
  "lib/lead/assign.ts": {
    neuRo: 2,
    traiDoiTuong: 0,
    cong: [[/if \(!duocVaoTuyenSinh\(lead\.familyConsentStage\)\) return/g, 1], [/AND: \[LOC_LEAD_VAO_TUYEN_SINH\] \}/g, 1]],
    lyDo: "autoAssignLead + chia lại khi nghỉ việc.",
  },
  "lib/lead/auto-assign.ts": {
    neuRo: 2,
    traiDoiTuong: 0,
    cong: [[/if \(!duocVaoTuyenSinh\(lead\.familyConsentStage\)\) return/g, 2]],
    lyDo: "autoAssignNewLead + manualAssignLead.",
  },
  "lib/lead/intake/ingest.ts": {
    neuRo: 1,
    traiDoiTuong: 0,
    cong: [[/\(centerId && !ctx\.legacyWebhook\) \|\| giuBac/g, 1], [/if \(assignedToId && !giuBac\)/g, 1]],
    lyDo: "Chỉ TẠO lead mới; hồ sơ giữ bậc chưa đồng ý (thừa kế theo số) thì không gán theo mã nhân viên.",
  },
  "lib/lead/nguoi-service.ts": { neuRo: 1, traiDoiTuong: 0, cong: [[/ {4}LOC_LEAD_VAO_TUYEN_SINH,/g, 1]], lyDo: "Phân bổ lại lead nguội: lọc ở dungWhereNguoi (danh sách và lượt bấm cùng câu)." },
};

describe("[GGD-LUOI-01] mọi chỗ ghi người phụ trách đã được khai", () => {
  const { that, sqlTho } = quet(["app", "lib", "components"]);
  it("tập tệp + số phép ghi khớp đúng bảng", () => {
    expect(that).toEqual(Object.fromEntries(Object.entries(BANG).map(([p, m]) => [p, { neuRo: m.neuRo, traiDoiTuong: m.traiDoiTuong }])));
  });
  it("không có SQL thô đặt người phụ trách của Lead", () => {
    expect(sqlTho).toEqual([]);
  });
});

describe("[GGD-LUOI-03] mọi chỗ TẠO lead đi qua quy tắc mức đồng ý theo số điện thoại (W13/F2)", () => {
  const tao = ["app", "lib", "components"]
    .flatMap(tep)
    .map((p) => ({ p, ma: doc(p) }))
    .map((x) => ({ ...x, so: [...x.ma.matchAll(/\.\s*lead\s*\.\s*(create|createMany|createManyAndReturn|upsert)\s*\(/g)].length }))
    .filter((x) => x.so > 0);

  it("tập tệp tạo lead đúng như đã rà — thêm đường mới ⇒ đỏ, phải nối quy tắc rồi mới khai", () => {
    expect(Object.fromEntries(tao.map((x) => [x.p, x.so]))).toEqual({
      "app/api/admin/import/leads/registered/route.ts": 1,
      "app/api/admin/import/leads/route.ts": 1,
      "app/api/leads/route.ts": 1,
      "lib/cong-thong-tin/tao-lead.ts": 1,
      "lib/crm/lead-qualify.ts": 1,
      "lib/disc/crm-that.ts": 1,
      "lib/goc-gia-dinh/server/lead-tai-khoan.ts": 1,
      "lib/lead/assign-lead.ts": 1,
      "lib/lead/intake/ingest.ts": 1,
    });
  });

  // Thừa kế mức đồng ý đi THEO SỐ. Lead tạo ra khi chưa có số thì không có gì để thừa kế ⇒ miễn, nhưng phải chứng minh ngay trong mã.
  const TAO_KHONG_SO = "lib/goc-gia-dinh/server/lead-tai-khoan.ts";
  it("lead của tài khoản: câu tạo LUÔN để số trống + mức thấp nhất; số điền sau đi qua cổng đổi số trong cùng giao dịch", () => {
    const ma = doc(TAO_KHONG_SO);
    const cau = ma.slice(ma.indexOf("tx.lead.create("), ma.indexOf("await ghiQuyNguonLeadMoi("));
    expect(cau).toMatch(/\bphone: "",/);
    expect(cau).toMatch(/\.\.\.cot,/);
    expect(ma).toMatch(/const cot = cotLeadMoi\(dongYNhanBangTaiKhoan\(quaDau\), now\);/);
    expect(ma).toMatch(/nhanTin: false,\s*tuVan: false,/);
    expect([...ma.matchAll(/\bphone: sdt\b/g)]).toHaveLength(1);
    expect(ma.indexOf("await ghiDauKhiDoiSo(tx, {")).toBeGreaterThan(ma.indexOf("phone: sdt"));
  });

  it.each(tao.filter((x) => x.p !== TAO_KHONG_SO).map((x) => [x.p, x.ma] as const))("%s: hỏi hồ sơ cũ, đưa cột vào câu tạo, ghi vết", (_p, ma) => {
    expect(ma).toMatch(/xetThuaKeBac(TheoLo)?\(/);
    expect(ma).toMatch(/\.\.\.cotThuaKe\(/);
    expect(ma).toMatch(/await ghiVetThuaKe\(|ghiVetThuaKe\(tx,/);
  });
});

describe("[GGD-LUOI-04] mọi đường ĐỔI SỐ trên hồ sơ lead để dấu mức đồng ý theo số, và tệp mức đồng ý KHÔNG sửa lead (N3)", () => {
  it("tệp mức đồng ý theo số không có phép ghi nào lên lead có sẵn (cổng đổi số chỉ ghi dấu)", () => {
    const ma = doc("lib/goc-gia-dinh/server/ke-thua-bac.ts");
    expect(ma).toMatch(/\.lead\.findUnique\(/); // đối chứng dương: phép quét đang đọc đúng tệp
    expect(ma).not.toMatch(/\.\s*lead\s*\.\s*(update|updateMany|upsert|delete|deleteMany)\s*\(/);
    expect(ma).not.toMatch(/\$executeRaw/);
  });

  // Hai nguồn mang `phone` về một lead CÓ SẴN: bảng ô chung phụ huynh → lead (`phHvSangLead`) và màn sửa hồ sơ.
  const quaBangOChung = ["app", "lib", "components"]
    .flatMap(tep)
    .filter((p) => p !== "lib/students/dong-bo-lead.ts")
    .filter((p) => /phHvSangLead\(/.test(doc(p)));

  // Đường đổ ô phụ huynh về lead KHÔNG BAO GIỜ đổi SỐ ⇒ miễn cổng đổi số, nhưng phải KHAI lý do và bị canh bằng chứng (bên dưới).
  const KHONG_DOI_SO: Record<string, string> = {
    "lib/goc-gia-dinh/server/dong-bo-crm.ts":
      "Đồng bộ hồ sơ gia đình sau khi SĐT xác minh: lead được TÌM theo SĐT của chính tài khoản nên số không đổi; patch đi qua chiGiuCotChoPhep (danh sách trắng parentName/city/ward/addressLine — không có phone/đồng ý/phân công).",
  };

  it("tập tệp đổ ô phụ huynh về lead đúng như đã rà — thêm đường mới ⇒ đỏ", () => {
    expect(quaBangOChung.sort()).toEqual([
      "lib/finance/hoa-don/ghi-nguoi-mua.ts",
      "lib/goc-gia-dinh/server/dong-bo-crm.ts",
      "lib/portal/ghi-ho-so-ph.ts",
      "lib/students/dong-bo-lead-db.ts",
    ]);
    // Mọi tệp miễn phải nằm trong tập đã rà (khai thừa ⇒ đỏ).
    expect(Object.keys(KHONG_DOI_SO).filter((p) => !quaBangOChung.includes(p))).toEqual([]);
  });

  it.each([...quaBangOChung.filter((p) => !(p in KHONG_DOI_SO)), "app/(admin)/admin/leads/actions.ts", "lib/goc-gia-dinh/server/lead-tai-khoan.ts"])("%s gọi cổng đổi số trong cùng giao dịch", (p) => {
    expect([...doc(p).matchAll(/await ghiDauKhiDoiSo\(tx, \{[^}]*sdtMoi:/g)].length).toBe(1);
  });

  it.each(Object.entries(KHONG_DOI_SO))("%s: miễn cổng đổi số vì KHÔNG đặt `phone` — canh bằng chứng", (p, lyDo) => {
    expect(lyDo.length).toBeGreaterThan(20);
    const ma = doc(p);
    // Patch ghi lead phải đi qua danh sách trắng; danh sách trắng không chứa số điện thoại.
    expect(ma).toMatch(/chiGiuCotChoPhep\(/);
    const thuan = doc("lib/goc-gia-dinh/dong-bo-crm-thuan.ts");
    const ds = thuan.match(/COT_LEAD_DUOC_GHI = \[([^\]]*)\]/)?.[1] ?? "";
    expect(ds).toMatch(/parentName/); // đối chứng dương: đọc đúng danh sách
    expect(ds).not.toMatch(/phone|familyConsent|assigned/i);
    // Đầu vào ô phụ huynh không mang số; tệp không gọi cổng (cổng chỉ có nghĩa khi đổi số).
    expect(ma).not.toMatch(/sdtMoi:|ghiDauKhiDoiSo/);
    const i = thuan.indexOf("export function oPhTuDauVao");
    expect(i).toBeGreaterThan(-1);
    expect(thuan.slice(i, i + 900)).not.toMatch(/phone/i);
  });
});

describe("[GGD-LUOI-02] dấu cổng còn nguyên ở từng cửa", () => {
  it.each(Object.entries(BANG))("%s", (p, muc) => {
    expect(muc.lyDo.length).toBeGreaterThan(20);
    const ma = doc(p);
    for (const [mau, lan] of muc.cong) expect([mau.source, [...ma.matchAll(mau)].length]).toEqual([mau.source, lan]);
  });
});
