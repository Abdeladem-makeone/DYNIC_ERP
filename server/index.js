import 'dotenv/config';
import { createApp } from './src/app.js';
import { prisma }    from './src/db.js';
import { startRelancesScheduler } from './src/jobs/relances.js';

const PORT = process.env.PORT || 3000;
const app  = createApp();

app.listen(PORT, async () => {
  await prisma.$connect();
  console.log(`✅ API DYNIC ERP démarrée sur http://localhost:${PORT}`);
  startRelancesScheduler(); // relances automatiques J+7 / J+15 (M13)
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});
