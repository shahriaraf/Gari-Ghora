import { NotificationType, Prisma } from '@prisma/client';

export interface NewNotification {
  userId: string;
  offerId: string;
  type: NotificationType;
  amount: number;
}

/** Takes the transaction client, so a notification is saved only if its change is. */
export async function notify(tx: Prisma.TransactionClient, items: NewNotification[]) {
  if (items.length) await tx.notification.createMany({ data: items });
}
