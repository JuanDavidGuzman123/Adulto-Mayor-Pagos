import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const username = 'asesora';
  const document = '1111111111';
  const fullName = 'Maria Asesora Demo';
  const password = 'Asesora123*';

  const existing = await prisma.user.findFirst({ where: { OR: [{ username }, { document }] } });
  if (existing) {
    console.log('La cuenta de asesora demo ya existe. No se realizaron cambios.');
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({
    data: {
      fullName,
      document,
      username,
      passwordHash,
      role: Role.ASESORA,
      isActive: true,
      mustChangePassword: false,
    },
  });
  console.log('Cuenta de asesora creada:');
  console.log(`  Usuario: ${username}`);
  console.log(`  Contraseña: ${password}`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
