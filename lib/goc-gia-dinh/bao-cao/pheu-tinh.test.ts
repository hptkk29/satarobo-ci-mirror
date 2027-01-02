/** [GGD-PHEU-T] Phép tính phễu: đếm MÁY, tỷ lệ theo giao với bậc trước, chỉ kết luận «rơi nhiều nhất» khi đủ mẫu. */
import { describe, expect, it } from "vitest";
import { tinhPheu, tinhTaiKhoan, type DongPheu } from "./pheu-tinh";

const d = (deviceKey: string, event: string, feature = "tu-sach", partyId: string | null = null, them: Partial<DongPheu> = {}): DongPheu => ({ deviceKey, event, feature, partyId, campaign: null, ...them });
const nhieu = (n: number, event: string, feature = "tu-sach") => Array.from({ length: n }, (_, i) => d(`m${i}`, event, feature));
const bo = (dong: DongPheu[], nguon = "tu-sach") => tinhPheu(dong).tinhNang.find((t) => t.nguon === nguon)!;
const bac = (dong: DongPheu[], ten: string, nguon?: string) => bo(dong, nguon).bac.find((b) => b.suKien === ten)!;

describe("[GGD-PHEU-T]", () => {
  it("[PT-01] một máy xem nhiều ngày / nhiều link ⇒ MỘT máy", () => {
    const x = [d("a", "family_feature_view"), d("a", "family_feature_view", "tu-sach", "p1"), d("b", "family_feature_view")];
    expect(bac(x, "family_feature_view").may).toBe(2);
  });

  it("[PT-02] máy vào giữa phễu nằm ở cột Máy nhưng không đẩy tỷ lệ quá 100%", () => {
    const x = [d("a", "family_feature_view"), d("a", "gift_preview_view"), d("b", "gift_preview_view"), d("c", "gift_preview_view")];
    expect(bac(x, "gift_preview_view")).toMatchObject({ may: 3, diTiep: { tu: 1, mau: 1 } });
    expect(bac(x, "family_feature_view").diTiep).toBeNull();
  });

  it("[PT-03] rơi nhiều nhất: bậc có tỷ lệ thấp nhất, chỉ khi bậc trên ≥ 20 máy", () => {
    const du = [...nhieu(40, "family_feature_view"), ...nhieu(30, "gift_preview_view"), ...nhieu(10, "gift_claim_click")];
    // 10/30 là chỗ rơi; bậc sau (0/10) tệ hơn nhưng mẫu 10 < 20.
    expect(bo(du).bac.filter((b) => b.roiNhieuNhat).map((b) => b.suKien)).toEqual(["gift_claim_click"]);
    const it19 = [...nhieu(19, "family_feature_view"), ...nhieu(1, "gift_preview_view")];
    expect(bo(it19).bac.some((b) => b.roiNhieuNhat)).toBe(false);
    const it20 = [...nhieu(20, "family_feature_view"), ...nhieu(1, "gift_preview_view")];
    expect(bo(it20).bac.some((b) => b.roiNhieuNhat)).toBe(true);
  });

  it("[PT-04] quay lại, bấm thẻ — mẫu số là số máy", () => {
    const r = tinhPheu([
      d("a", "gift_hub_view", "chung"), d("b", "gift_hub_view", "chung"), d("c", "family_feature_view", "disc"),
      d("a", "return_visit", "chung"),
      d("a", "gift_card_click", "disc"), d("a", "gift_card_click", "tu-sach"),
    ]);
    expect(r.quayLai).toEqual({ tu: 1, mau: 3 });
    expect(r.hub).toMatchObject({ xem: 2, bam: { tu: 1, mau: 2 } });
  });

  it("[PT-05] đối tác của máy = link đầu tiên thấy, ở mọi bậc; «không qua link» đứng cuối; tủ sách không có «làm xong»", () => {
    const x = [
      d("a", "family_feature_view", "disc", "p1"), d("a", "experience_complete", "disc"), d("a", "gift_granted", "disc", "p2"),
      d("b", "family_feature_view", "disc"), d("c", "family_feature_view", "disc"), d("a", "family_feature_view", "tu-sach"),
    ];
    expect(bo(x, "disc").doiTac).toEqual([
      { khoa: "p1", vao: 1, lamXong: 1, bamNhan: 0, nhanQua: 1 },
      { khoa: null, vao: 2, lamXong: 0, bamNhan: 0, nhanQua: 0 },
    ]);
    expect(bo(x).doiTac).toEqual([{ khoa: "p1", vao: 1, lamXong: null, bamNhan: 0, nhanQua: 0 }]);
  });

  it("[PT-08] theo chiến dịch: giá trị đầu tiên của máy, độc lập với đối tác", () => {
    const x = [d("a", "family_feature_view", "tu-sach", "p1", { campaign: "tet" }), d("a", "gift_granted", "tu-sach", null, { campaign: "he" }), d("b", "family_feature_view")];
    expect(bo(x).chienDich.map((n) => [n.khoa, n.vao, n.nhanQua])).toEqual([["tet", 1, 1], [null, 1, 0]]);
  });

  it("[PT-09] chặng tài khoản: chỉ máy đã đồng ý, gộp mọi tính năng, một máy một lần; tỷ lệ là giao với máy đã bấm", () => {
    const x = [
      d("a", "auth_start", "disc"), d("a", "auth_start", "chung"), d("b", "auth_start", "chung"),
      d("a", "auth_success", "chung"), d("a", "auth_success", "chung", "p1"), d("c", "auth_success", "chung"),
    ];
    const moc = (den: string | null) => Object.fromEntries(tinhTaiKhoan(x, { ngayDau: { auth_start: "2026-12-10", auth_success: "2026-12-20", portal_entry: "2026-12-20" }, den }).map((m) => [m.suKien, m]));
    const r = moc(null);
    expect(r.auth_start).toMatchObject({ may: 2, trongSoDaBam: null });
    expect(r.auth_success).toMatchObject({ may: 2, trongSoDaBam: { tu: 1, mau: 2 } });
    // Đã từng đo mà không máy nào ⇒ 0; chưa ghi được lần nào ⇒ null.
    expect(r.portal_entry!.may).toBe(0);
    expect(r.account_created).toMatchObject({ may: null, trongSoDaBam: null, ngayDau: null });
    // Khoảng lọc kết thúc trước ngày đầu có số ⇒ chưa đo; đúng ngày đầu ⇒ đo.
    expect(moc("2026-12-19").auth_success!.may).toBeNull();
    expect(moc("2026-12-20").auth_success!.may).toBe(2);
  });

  it("[PT-10] luồng không còn phiếu nhận quà: hai bậc cũ không hiện nên không thành chỗ rơi giả; còn máy đi phiếu cũ thì hiện lại", () => {
    const x = [...nhieu(30, "result_view", "disc"), ...nhieu(12, "gift_granted", "disc")];
    const ten = (ds: DongPheu[]) => bo(ds, "disc").bac.map((b) => b.suKien);
    expect(ten(x)).toEqual(["family_feature_view", "experience_start", "experience_complete", "result_view", "gift_granted"]);
    expect(bac(x, "gift_granted", "disc").diTiep).toEqual({ tu: 12, mau: 30 });
    expect(ten([...x, d("m0", "gift_preview_view", "disc")])).toContain("gift_claim_click");
  });

  it("[PT-11] DISC có phễu tới lúc đăng nhập xong: bấm Google rồi nhận quà, chỉ máy đã đồng ý cookie", () => {
    const x = [...nhieu(4, "result_view", "disc"), ...nhieu(2, "auth_start", "disc"), ...nhieu(1, "gift_granted", "disc")];
    expect(bo(x, "disc").vaoCong.bac.slice(-3).map((b) => [b.suKien, b.may, b.diTiep])).toEqual([
      ["result_view", 4, { tu: 0, mau: 0 }],
      ["auth_start", 2, { tu: 2, mau: 4 }],
      ["gift_granted", 1, { tu: 1, mau: 2 }],
    ]);
  });

  it("[PT-06] không dòng nào ⇒ coDuLieu false, mẫu số 0", () => {
    const r = tinhPheu([]);
    expect(r.tinhNang.every((t) => !t.coDuLieu && t.doiTac.length === 0)).toBe(true);
    expect(r.quayLai).toEqual({ tu: 0, mau: 0 });
  });
});
