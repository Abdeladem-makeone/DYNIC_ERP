import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const clients = [
  { nom: "Maroc Telecom", contact: "Youssef Alami", email: "y.alami@iam.ma", ville: "Rabat", statut: "Client", ca: "1.2M MAD" },
  { nom: "OCP Group", contact: "Fatima Bennani", email: "f.bennani@ocp.ma", ville: "Casablanca", statut: "Client", ca: "890K MAD" },
  { nom: "BMCE Bank", contact: "Karim Idrissi", email: "k.idrissi@bmce.ma", ville: "Casablanca", statut: "Prospect", ca: "—" },
  { nom: "Royal Air Maroc", contact: "Sara Tazi", email: "s.tazi@ram.ma", ville: "Casablanca", statut: "Client", ca: "650K MAD" },
  { nom: "Inwi", contact: "Mohamed Berrada", email: "m.berrada@inwi.ma", ville: "Rabat", statut: "Client", ca: "420K MAD" },
  { nom: "Attijariwafa Bank", contact: "Leila Fassi", email: "l.fassi@attijariwafa.com", ville: "Casablanca", statut: "Prospect", ca: "—" },
  { nom: "Centrale Danone", contact: "Ahmed Ouazzani", email: "a.ouazzani@danone.ma", ville: "Meknès", statut: "Client", ca: "380K MAD" },
];

async function main() {
  console.log("Seeding CRM data...");
  for (const client of clients) {
    await prisma.client.create({
      data: client
    });
  }
  console.log("Seeding complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
