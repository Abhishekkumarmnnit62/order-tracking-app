import { Service, Stage } from "@prisma/client";
import orders from "../data/orders.json";
import { db } from "../src/config/db";
import { normalizeEmail } from "../src/utils/email";

export async function seed() {
  await db.$transaction(
    orders.map((row) =>
      db.order.upsert({
        where: { reference: row.reference },
        update: {},
        create: {
          ...row,
          service: Service[row.service as Service],
          stage: Stage[row.stage as Stage],
          heldFrom: row.heldFrom ? Stage[row.heldFrom as Stage] : null,
          email: normalizeEmail(row.email),
        },
      }),
    ),
  );
}
if (require.main === module)
  seed()
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
