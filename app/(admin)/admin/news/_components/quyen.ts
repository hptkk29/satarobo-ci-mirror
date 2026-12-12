import { checkPermission } from "@/lib/auth/check-permission";
import { NEWS_PERM } from "@/lib/news/state-machine";
import type { QuyenTinTuc } from "./trang-thai";

/** Quyền của người đang xem — chỉ để ẩn/hiện nút; từng Server Action tự kiểm lại (AUTH-02). */
export async function layQuyenTinTuc(): Promise<QuyenTinTuc & { view: boolean; agentsManage: boolean }> {
  const [view, create, edit, approve, publish, unpublish, del, agentsManage] = await Promise.all([
    checkPermission(NEWS_PERM.view),
    checkPermission(NEWS_PERM.create),
    checkPermission(NEWS_PERM.edit),
    checkPermission(NEWS_PERM.approve),
    checkPermission(NEWS_PERM.publish),
    checkPermission(NEWS_PERM.unpublish),
    checkPermission(NEWS_PERM.delete),
    checkPermission(NEWS_PERM.agentsManage),
  ]);
  return { view, create, edit, approve, publish, unpublish, delete: del, agentsManage };
}
