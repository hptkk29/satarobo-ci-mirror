"use client";

import { useEffect } from "react";
import { ghiSuKien } from "@/lib/goc-gia-dinh/su-kien";

export function DoXemTrang() {
  useEffect(() => {
    ghiSuKien("family_feature_view", { tinhNang: "disc" });
  }, []);
  return null;
}
