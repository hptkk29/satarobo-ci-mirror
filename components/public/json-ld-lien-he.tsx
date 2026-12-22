import { breadcrumbJsonLd, contactPageJsonLd, jsonLdScript, localBusinessJsonLd } from "@/lib/seo/jsonld";
import { SATA_ROBO_CONTACT, SATA_ROBO_PHONE, operationalLocations } from "@/lib/locations";

/** Ba khối JSON-LD của `/lien-he` (ContactPage · LocalBusiness từng cơ sở · BreadcrumbList) — ĐÚNG như bản V2; V3 dùng lại để JSON-LD không đổi khi bật cờ (CORE-06: dangerouslySetInnerHTML chỉ cho JSON-LD). */
export function JsonLdLienHe() {
  const centers = operationalLocations().map((loc) => ({
    id: loc.id,
    name: loc.name,
    address: loc.address,
    phone: SATA_ROBO_PHONE.e164,
    email: SATA_ROBO_CONTACT.emails.general,
  }));
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(contactPageJsonLd()) }} />
      {centers.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(centers.map((c) => localBusinessJsonLd(c))) }} />}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdScript(
            breadcrumbJsonLd([
              { name: "Trang chủ", url: "/" },
              { name: "Liên hệ", url: "/lien-he" },
            ]),
          ),
        }}
      />
    </>
  );
}
