"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Search } from "lucide-react";

type LuaChon = { value: string; label: string };
export type LocTaiKhoan = { q: string; vaiTro: string; coSo: string; trangThai: string };

const RONG: LocTaiKhoan = { q: "", vaiTro: "", coSo: "", trangThai: "" };
const O_CHON = "rounded-lg border border-border bg-card py-2 pl-3 pr-9 text-sm focus:border-primary focus:outline-none";

/** Bộ lọc nằm trên URL: mở một tài khoản rồi quay lại vẫn còn nguyên. */
export function BoLocTaiKhoan({
  banDau,
  vaiTro,
  coSo,
  trangThai,
}: {
  banDau: LocTaiKhoan;
  vaiTro: LuaChon[];
  coSo: LuaChon[];
  trangThai: readonly LuaChon[];
}) {
  const router = useRouter();
  const [loc, setLoc] = useState(banDau);
  const [pending, startTransition] = useTransition();
  const hen = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (hen.current) clearTimeout(hen.current);
  }, []);

  function doi(moi: LocTaiKhoan, cho = 0) {
    setLoc(moi);
    if (hen.current) clearTimeout(hen.current);
    hen.current = setTimeout(() => {
      const p = new URLSearchParams();
      for (const [k, v] of Object.entries(moi)) if (v.trim()) p.set(k, v.trim());
      const qs = p.toString();
      startTransition(() => router.replace(qs ? `/users?${qs}` : "/users", { scroll: false }));
    }, cho);
  }

  const chon = (khoa: "vaiTro" | "coSo" | "trangThai", nhan: string, tatCa: string, ds: readonly LuaChon[]) => (
    <select aria-label={nhan} value={loc[khoa]} onChange={(e) => doi({ ...loc, [khoa]: e.target.value })} className={O_CHON}>
      <option value="">{tatCa}</option>
      {ds.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <div className="relative w-full sm:w-80">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          aria-label="Tìm tài khoản"
          value={loc.q}
          onChange={(e) => doi({ ...loc, q: e.target.value }, 300)}
          placeholder="Tìm tên, SĐT, email, tên con…"
          className="w-full rounded-lg border border-border bg-card py-2 pl-9 pr-9 text-sm focus:border-primary focus:outline-none"
        />
        {pending && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
      </div>
      {chon("vaiTro", "Vai trò", "Mọi vai trò", vaiTro)}
      {chon("coSo", "Cơ sở", "Mọi cơ sở", coSo)}
      {chon("trangThai", "Trạng thái", "Mọi trạng thái", trangThai)}
      {Object.values(loc).some(Boolean) && (
        <button type="button" onClick={() => doi(RONG)} className="px-2 py-2 text-sm font-medium text-primary hover:underline">
          Xoá lọc
        </button>
      )}
    </div>
  );
}
