"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

const filters = [
  "search", "material", "status", "serviceArea", "criticality", "customerType", "pressureZone",
  "minDiameter", "maxDiameter", "minCustomers", "maxCustomers", "installedAfter", "installedBefore",
  "minCondition", "maxCondition", "savedFilter",
];

// Keep the URL authoritative for shared links, exports and browser history.
// Only a bare visit should restore a view. Explicit empty selections forget it.
export function RememberAssetView({
  organizationId, userId, typeCodes, filterIds,
}: {
  organizationId: string;
  userId?: string;
  typeCodes: string[];
  filterIds?: string[];
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    if (!userId) return;
    const key = `asset-view:v1:${organizationId}:${userId}:${pathname}`;
    const typeKey = pathname === "/network" ? "assetType" : "type";
    const keys = [...filters, typeKey];
    const restore = !params.size;
    if (!restore && !keys.some((name) => params.has(name))) return;

    try {
      const source = restore ? new URLSearchParams(localStorage.getItem(key) ?? "") : params;
      const view = new URLSearchParams();
      for (const name of keys) {
        const value = source.get(name);
        if (!value) continue;
        if (name === typeKey && !typeCodes.includes(value)) continue;
        if (name === "savedFilter" && !filterIds?.includes(value)) continue;
        view.set(name, value);
      }
      if (!view.size) localStorage.removeItem(key);
      else if (restore) router.replace(`${pathname}?${view}`, { scroll: false });
      else localStorage.setItem(key, view.toString());
    } catch {
      // Browser storage may be disabled. URL-based filtering still works.
    }
  }, [organizationId, userId, pathname, params, router, typeCodes, filterIds]);

  return null;
}
