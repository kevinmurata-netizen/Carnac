import { prisma } from "@/lib/prisma";
import type { SourceChange } from "@/domain/integrations/sources";

export function listSources(organizationId: string) {
  return prisma.integrationSource.findMany({
    where: { organizationId },
    select: { id: true, name: true, systemType: true, enabled: true, updatedAt: true },
    orderBy: { name: "asc" },
  });
}

export async function changeSource(organizationId: string, userId: string, change: SourceChange) {
  if (change.action === "create") {
    await prisma.integrationSource.create({
      data: { organizationId, createdBy: userId, name: change.name, systemType: change.systemType },
    });
    return true;
  }
  // Keep the source identity stable once other records can refer to it.
  const result = await prisma.integrationSource.updateMany({
    where: { organizationId, id: change.id, updatedAt: new Date(change.version) },
    data: change.action === "rename" ? { name: change.name } : { enabled: change.action === "enable" },
  });
  return result.count === 1;
}
