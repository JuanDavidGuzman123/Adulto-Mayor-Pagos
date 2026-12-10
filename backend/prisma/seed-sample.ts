import { PrismaClient } from '@prisma/client';

/**
 * Datos de prueba (FICTICIOS) para validar el flujo sin el Excel real.
 * Ejecutar manualmente: npm run prisma:seed:sample
 * No borra pagos existentes. Usa upsert por documento.
 */
const prisma = new PrismaClient();

const beneficiaries = [
  {
    document: '1001001001',
    fullName: 'ANA MARIA PEREZ GOMEZ',
    status: 'HABILITADO',
    isEnabled: true,
    proxy: { document: '2002002001', fullName: 'CARLOS PEREZ GOMEZ', isAuthorized: true },
  },
  {
    document: '1001001002',
    fullName: 'JOSE LUIS RODRIGUEZ DIAZ',
    status: 'HABILITADO',
    isEnabled: true,
    proxy: { document: '2002002002', fullName: 'MARTHA DIAZ RUIZ', isAuthorized: false },
  },
  {
    document: '1001001003',
    fullName: 'ROSA ELENA MARTINEZ LOPEZ',
    status: 'NO HABILITADO',
    isEnabled: false,
    proxy: null,
  },
  {
    document: '1001001004',
    fullName: 'MANUEL ANTONIO GARCIA TORRES',
    status: null,
    isEnabled: null, // requiere revisión
    proxy: { document: '2002002004', fullName: 'LUISA GARCIA TORRES', isAuthorized: null },
  },
  {
    document: '1001001005',
    fullName: 'CARMEN ROSA SANCHEZ MORA',
    status: 'HABILITADO',
    isEnabled: true,
    proxy: null,
  },
];

async function main() {
  for (const b of beneficiaries) {
    const ben = await prisma.beneficiary.upsert({
      where: { document: b.document },
      update: { fullName: b.fullName, status: b.status, isEnabled: b.isEnabled },
      create: { document: b.document, fullName: b.fullName, status: b.status, isEnabled: b.isEnabled },
    });
    if (b.proxy) {
      await prisma.proxy.upsert({
        where: { beneficiaryId_document: { beneficiaryId: ben.id, document: b.proxy.document } },
        update: { fullName: b.proxy.fullName, isAuthorized: b.proxy.isAuthorized },
        create: { beneficiaryId: ben.id, document: b.proxy.document, fullName: b.proxy.fullName, isAuthorized: b.proxy.isAuthorized },
      });
    }
  }
  console.log(`Datos de prueba cargados: ${beneficiaries.length} beneficiarios (ficticios).`);
  console.log('Casos: 1001001001 habilitado con apoderado vigente; 1001001002 habilitado con apoderado NO vigente; 1001001003 no habilitado; 1001001004 requiere revisión; 1001001005 habilitado sin apoderado.');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
