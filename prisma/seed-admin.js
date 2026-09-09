// Script : (re)crée le rôle Admin + le compte admin, en RÉINITIALISANT son mot de passe.
// Filet de sécurité si l'unique admin a perdu son mot de passe.
//
// Usage :
//   node prisma/seed-admin.js
//   ADMIN_EMAIL=chef@dynic.ma ADMIN_PASSWORD='MonMotDePasse2026' node prisma/seed-admin.js

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import 'dotenv/config';

const prisma = new PrismaClient();

const EMAIL = process.env.ADMIN_EMAIL || 'admin@dynic.ma';
const PASSWORD = process.env.ADMIN_PASSWORD || 'Admin@2026';

async function main() {
  console.log('🌱 Seed / réinitialisation admin...');

  const role = await prisma.role.upsert({
    where:  { nom: 'Admin' },
    update: {},
    create: {
      nom:         'Admin',
      description: 'Administrateur système — accès complet',
      permissions: {
        crm: 'full', finance: 'full', stock: 'full', achats: 'full',
        production: 'full', services: 'full', projets: 'full',
        equipe: 'full', analyse: 'full', parametres: 'full',
      },
    },
  });
  console.log(`✅ Rôle "${role.nom}"`);

  const hash = await bcrypt.hash(PASSWORD, 12);
  const user = await prisma.user.upsert({
    where:  { email: EMAIL },
    // Compte déjà présent → on remet le mot de passe et on réactive.
    update: { password: hash, isActive: true, roleId: role.id },
    create: {
      email: EMAIL, password: hash, nom: 'DYNIC', prenom: 'Admin',
      roleId: role.id, isActive: true,
    },
  });

  // Toute session existante devient invalide.
  await prisma.session.deleteMany({ where: { userId: user.id } });

  console.log(`✅ Compte "${user.email}" — mot de passe réinitialisé`);
  console.log('\n📋 Identifiants :');
  console.log(`   Email    : ${EMAIL}`);
  console.log(`   Password : ${PASSWORD}`);
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
