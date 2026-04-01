import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const hash = await bcrypt.hash('Password123', 12);

  const alice = await prisma.user.upsert({
    where: { email: 'alice@ripple.dev' },
    update: {},
    create: {
      email: 'alice@ripple.dev',
      username: 'alice',
      displayName: 'Alice',
      passwordHash: hash,
    },
  });

  const bob = await prisma.user.upsert({
    where: { email: 'bob@ripple.dev' },
    update: {},
    create: {
      email: 'bob@ripple.dev',
      username: 'bob',
      displayName: 'Bob',
      passwordHash: hash,
    },
  });

  console.log('Seeded:', alice.username, bob.username);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
