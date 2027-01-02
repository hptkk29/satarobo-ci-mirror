// @vitest-environment node
/** [GGD-NB-*] Một số điện thoại nhận nhiều bộ quà bằng PHIẾU: một hồ sơ CRM, đủ nguồn bộ, không tư vấn thì không chia. Postgres thật, dữ liệu GIẢ. */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../../lib/db";
import { taoLeadTuCong } from "../../lib/cong-thong-tin/tao-lead";
import { NGUON_QUA, PHIEN_BAN_DONG_Y, VAN_BAN_DONG_Y, type NguonQua } from "../../lib/goc-gia-dinh/hop-dong";
import { clearSettingsCache } from "../../lib/settings/service";
import { CO_NGUON_DAY_DU, damBaoDanhMucGoc, datCoNguon } from "../lead-intake/_nguon-fixture";
import { P, RUN, don, sdtChuan, sdtMoi } from "./_fx";

const describeDb = RUN ? describe : describe.skip;
/** Như `assertCiTest` của `_fx`, thêm DB riêng `ci_test_qua` để chạy song song với phiên khác. */
const DB_CHO_PHEP = ["ci_test", "satarobo_test", "ci_test_qua"];
const gui = (sdt: string, nguon: NguonQua, tuVan = false) =>
  taoLeadTuCong({ nguon, hoTen: `${P} PH`, soDienThoai: sdtChuan(sdt), diaChi: null, tiepThi: false, nguCanh: "ket-qua-bmi" }, null, undefined, {
    nhanTin: false,
    tuVan,
    nguon,
    boQua: { nguon, phienBan: "1" },
    vanBan: { phienBan: PHIEN_BAN_DONG_Y, ...VAN_BAN_DONG_Y },
  });
const lead = (sdt: string) => db.lead.findMany({ where: { phone: { in: [sdt, sdtChuan(sdt)] } } });

describeDb("[GGD-NB] nhiều bộ quà, một hồ sơ", () => {
  beforeAll(async () => {
    const [r] = await db.$queryRaw<{ ten: string }[]>`select current_database() as ten`;
    if (!DB_CHO_PHEP.includes(r?.ten ?? "")) throw new Error(`[disc-db] TỪ CHỐI: database "${r?.ten}"`);
    await damBaoDanhMucGoc(db);
    await datCoNguon(CO_NGUON_DAY_DU, {});
    clearSettingsCache();
  });
  beforeEach(() => void vi.stubEnv("GOC_GIA_DINH_V2_ENABLED", "true"));
  afterAll(async () => {
    vi.unstubAllEnvs();
    await don();
    await db.$disconnect();
  });

  it("[GGD-NB-01] ba bộ gửi CÙNG LÚC ⇒ MỘT hồ sơ, đủ ba nguồn bộ, ba vết đồng ý, không chủ", async () => {
    for (let lan = 0; lan < 4; lan++) {
      const sdt = sdtMoi();
      const kq = await Promise.all(NGUON_QUA.map((n) => gui(sdt, n)));
      const ds = await lead(sdt);
      expect(ds, `lần ${lan}`).toHaveLength(1);
      expect(new Set(kq.map((k) => k.leadId))).toEqual(new Set([ds[0]!.id]));
      expect(kq.filter((k) => k.laLeadMoi)).toHaveLength(1);
      expect([...ds[0]!.familyGifts].sort()).toEqual([...NGUON_QUA].sort());
      expect(ds[0]).toMatchObject({ familyConsentStage: "TAI_LIEU", familyConsultConsentAt: null, assignedToId: null, consentMarketing: false });
      expect(await db.auditLog.count({ where: { entityType: "Lead", entityId: ds[0]!.id, reason: "Đồng ý ở biểu mẫu Góc gia đình" } })).toBe(3);
      // Ngữ cảnh từ trình duyệt mang tên công cụ sức khỏe: hồ sơ chỉ giữ mã chung.
      expect(JSON.stringify(ds[0])).not.toMatch(/bmi/i);
    }
  });

  it("[GGD-NB-02] ba bộ cùng lúc, MỘT bộ có tích tư vấn ⇒ vẫn một hồ sơ, bậc TƯ VẤN, có mốc đồng ý", async () => {
    const sdt = sdtMoi();
    await Promise.all(NGUON_QUA.map((n) => gui(sdt, n, n === "suc-khoe")));
    const ds = await lead(sdt);
    expect(ds).toHaveLength(1);
    expect(ds[0]!.familyConsentStage).toBe("TU_VAN");
    expect(ds[0]!.familyConsultConsentAt).not.toBeNull();
  });

  it("[GGD-NB-03] bấm đúp cùng một bộ ⇒ một hồ sơ, không ghi dấu «trùng»", async () => {
    const sdt = sdtMoi();
    await Promise.all([1, 2, 3].map(() => gui(sdt, "tu-sach")));
    const ds = await lead(sdt);
    expect(ds).toHaveLength(1);
    expect(ds[0]!.familyGifts).toEqual(["tu-sach"]);
    expect(await db.leadDuplicate.count({ where: { primaryLeadId: ds[0]!.id } })).toBe(0);
  });
});
