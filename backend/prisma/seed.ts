import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const username = (process.env.ADMIN_USERNAME || 'admin').toLowerCase();
  const document = process.env.ADMIN_DOCUMENTO || '0000000000';
  const fullName = process.env.ADMIN_NOMBRE || 'Administrador';
  const password = process.env.ADMIN_PASSWORD || 'Admin123*';

  const existing = await prisma.user.findFirst({ where: { OR: [{ username }, { document }] } });
  if (existing) {
    console.log('Usuario administrador ya existe. No se realizaron cambios.');
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({
    data: {
      fullName,
      document,
      username,
      passwordHash,
      role: Role.ADMIN,
      isActive: true,
      mustChangePassword: true, // obliga a cambiar la contraseña inicial
    },
  });
  console.log(`Administrador creado: usuario="${username}" (debe cambiar la contraseña al ingresar)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
