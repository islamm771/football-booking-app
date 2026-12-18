import type { Prisma } from "@/generated/prisma/client";

type AuditInput = {
  tenantId: string;
  userId: string | null;
  entity: string;
  entityId: string;
  action: string;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
};

/** Call inside the same transaction as the change it describes. */
export function writeAudit(tx: Pick<Prisma.TransactionClient, "auditLog">, input: AuditInput) {
  return tx.auditLog.create({ data: input });
}
