import "server-only";

/**
 * PS-v3 — ngữ cảnh site (ADR-PS-02 D-06, §3.2 dòng 7). Binding nhận nó làm đối số đầu.
 *
 * Hằng phía server: không cột DB, không nhận từ client, không phải tenant. D-06 đi theo ĐỀ XUẤT của PS-OD-05 — thẻ còn MỞ;
 * Owner bác thì bỏ tệp này, phần khác của `lib/public-site` không đổi.
 */
export type NguCanhSite = { readonly siteKey: "satarobo" };

const NGU_CANH: NguCanhSite = Object.freeze({ siteKey: "satarobo" });

export function layNguCanhSite(): NguCanhSite {
  return NGU_CANH;
}
