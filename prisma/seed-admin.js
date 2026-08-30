// Script : crée le rôle Admin + le compte admin initial
// Usage  : node prisma/seed-admin.js

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import 'dotenv/config';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seed admin...');

  // 1. Rôle Admin avec toutes les permissions
  const role = await prisma.role.upsert({
    where:  { nom: 'Admin' },
    update: {},
    create: {
      nom:         'Admin',
      description: 'Administrateur système — accès complet',
      permissions: {
        crm:       'full',
        finance:   'full',
        stock:     'full',
        services:  'full',
        projets:   'full',
        equipe:    'full',
        analyse:   'full',
        parametres:'full',
      },
    },
  });
  console.log(`✅ Rôle "${role.nom}" — id: ${role.id}`);

  // 2. Compte admin
  const hash = await bcrypt.hash('Admin@2026', 12);
  const user = await prisma.user.upsert({
    where:  { email: 'admin@dynic.ma' },
    update: {},
    create: {
      email:    'admin@dynic.ma',
      password: hash,
      nom:      'DYNIC',
      prenom:   'Admin',
      roleId:   role.id,
      isActive: true,
    },
  });
  console.log(`✅ Utilisateur "${user.email}" créé`);
  console.log('\n📋 Identifiants :');
  console.log('   Email    : admin@dynic.ma');
  console.log('   Password : Admin@2026');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
