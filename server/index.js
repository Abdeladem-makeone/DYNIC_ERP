import 'dotenv/config';
import { createApp } from './src/app.js';
import { prisma }    from './src/db.js';

const PORT = process.env.PORT || 3000;
const app  = createApp();

app.listen(PORT, async () => {
  await prisma.$connect();
  console.log(`✅ API DYNIC ERP démarrée sur http://localhost:${PORT}`);
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});
