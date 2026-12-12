// lib/media/local-disk-store.ts — adapter kho ảnh bằng THƯ MỤC CỤC BỘ (thư mục lấy từ biến môi trường `NEWS_MEDIA_DIR`).
// Trên VPS thư mục này là bind mount (PROD và TEST riêng) — do MASTER dựng; mã chỉ cần đường dẫn.
import { promises as fs } from "node:fs";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { laKhoaMediaHopLe } from "@/lib/news/content-schema";
import { MediaError, type MediaStore } from "./store";

export function taoKhoDia(rootDir: string): MediaStore {
  const root = path.resolve(rootDir);

  /** Khoá → đường dẫn tuyệt đối TRONG `root`. Khoá xấu (`..`, tuyệt đối, ký tự lạ) bị từ chối TRƯỚC khi chạm đĩa. */
  const duongDan = (key: string): string => {
    if (!laKhoaMediaHopLe(key)) throw new MediaError("INVALID_KEY", "Khoá ảnh không hợp lệ");
    const p = path.resolve(root, ...key.split("/"));
    if (p !== root && !p.startsWith(root + path.sep)) throw new MediaError("INVALID_KEY", "Khoá ảnh không hợp lệ");
    return p;
  };

  /** Vùng staging nằm CÙNG ổ với kho (`rename` nguyên tử) nhưng NGOÀI mọi tiền tố khoá hợp lệ (`.staging` không qua được `laKhoaMediaHopLe`). */
  const stagingRoot = path.join(root, ".staging");
  const duongDanStaging = (key: string): string => {
    duongDan(key); // kiểm khoá
    return path.resolve(stagingRoot, ...key.split("/"));
  };

  /** `kemTmp`: có liệt kê cả tệp tạm `*.tmp` hay không — chỉ staging cần (để cron dọn tệp tạm sót do crash giữa chừng); kho chính luôn bỏ qua. */
  async function* duyet(dir: string, relBase: string, kemTmp = false): AsyncGenerator<{ key: string; size: number; mtimeMs: number }> {
    let entries: import("node:fs").Dirent[];
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === "ENOENT") return;
      throw e;
    }
    for (const e of entries) {
      const rel = relBase ? `${relBase}/${e.name}` : e.name;
      if (e.isDirectory()) yield* duyet(path.join(dir, e.name), rel, kemTmp);
      else if (e.isFile() && (kemTmp || !e.name.endsWith(".tmp"))) {
        const st = await fs.stat(path.join(dir, e.name));
        yield { key: rel, size: st.size, mtimeMs: st.mtimeMs };
      }
    }
  }

  return {
    async put(key, bytes) {
      const p = duongDan(key);
      if (await this.exists(key)) return; // khoá theo nội dung ⇒ không bao giờ đổi
      await fs.mkdir(path.dirname(p), { recursive: true });
      const tmp = `${p}.${process.pid}.${Date.now()}.tmp`;
      await fs.writeFile(tmp, bytes, { flag: "wx" });
      await fs.rename(tmp, p); // ghi nguyên tử: người đọc không bao giờ thấy tệp dở
    },
    async exists(key) {
      try {
        await fs.access(duongDan(key));
        return true;
      } catch (e) {
        if (e instanceof MediaError) throw e;
        return false;
      }
    },
    async stage(key, bytes) {
      const p = duongDanStaging(key);
      await fs.mkdir(path.dirname(p), { recursive: true });
      // KHÔNG ghi đè tại chỗ (kiểm toán L5 #1356 vòng 5 mục 3): `writeFile(p, …, "w")` cắt tệp về 0 byte rồi mới ghi — một `commitStaged`/cron chạy đúng lúc đó sẽ rename
      // tệp DỞ vào kho và GET phát ảnh hỏng. Ghi vào tệp TẠM tên ngẫu nhiên rồi rename nguyên tử: `p` luôn là tệp cũ đủ byte hoặc tệp mới đủ byte.
      const tmp = `${p}.${randomBytes(8).toString("hex")}.tmp`;
      try {
        await fs.writeFile(tmp, bytes, { flag: "wx" });
        await fs.rename(tmp, p);
      } catch (e) {
        await fs.unlink(tmp).catch(() => undefined);
        throw e;
      }
    },
    async commitStaged(key) {
      const tu = duongDanStaging(key);
      const den = duongDan(key);
      await fs.mkdir(path.dirname(den), { recursive: true });
      try {
        await fs.rename(tu, den); // cùng ổ ⇒ nguyên tử: người đọc không bao giờ thấy tệp dở
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT" && (await this.exists(key))) return; // đã chuyển rồi (gọi lại)
        throw e;
      }
    },
    async discardStaged(key) {
      try {
        await fs.unlink(duongDanStaging(key));
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      }
    },
    listStaged() {
      return duyet(stagingRoot, "", true);
    },
    async get(key) {
      const p = duongDan(key);
      try {
        return new Uint8Array(await fs.readFile(p));
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw e;
      }
    },
    async delete(key) {
      try {
        await fs.unlink(duongDan(key));
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      }
    },
    list(prefix) {
      if (prefix && !/^[a-z0-9][a-z0-9/_.-]{0,200}$/.test(prefix.replace(/\/$/, ""))) throw new MediaError("INVALID_KEY", "Tiền tố không hợp lệ");
      const dir = prefix ? duongDan(prefix.replace(/\/$/, "")) : root;
      return duyet(dir, prefix.replace(/\/$/, ""));
    },
    async usage(prefix) {
      let bytes = 0;
      let objects = 0;
      for await (const o of this.list(prefix)) {
        bytes += o.size;
        objects++;
      }
      return { bytes, objects };
    },
  };
}

/** Kho mặc định theo env `NEWS_MEDIA_DIR`; thiếu ⇒ ném `NOT_CONFIGURED` (không tự đoán thư mục). */
export function khoMacDinh(): MediaStore {
  const dir = process.env.NEWS_MEDIA_DIR;
  if (!dir) throw new MediaError("NOT_CONFIGURED", "Chưa cấu hình NEWS_MEDIA_DIR");
  return taoKhoDia(dir);
}
