import express from 'express';
import cors from 'cors';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const app = express();

// Autorise le frontend Vercel + localhost en dev
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "http://localhost:3001")
  .split(",")
  .map(o => o.trim());

app.use(cors({
  origin: (origin, cb) => {
    if (!origin || ALLOWED_ORIGINS.some(o => origin.startsWith(o))) return cb(null, true);
    cb(new Error(`CORS bloqué : ${origin}`));
  },
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));

const PORT = process.env.PORT || 3000;

// ==========================================
// CRM — Clients
// ==========================================

app.get('/api/clients', async (req, res) => {
  try {
    const clients = await prisma.client.findMany({ orderBy: { id: 'desc' } });
    res.json(clients);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/clients', async (req, res) => {
  try {
    const { type, nom, contact, email, telephone, ville, adresse, statut, ca, logo,
      ice, rc, if_fiscal, patente, cnss, formeJuridique, capitalSocial,
      profession, ordreNum, cin, dateNaissance } = req.body;
    if (!nom || !statut) return res.status(400).json({ error: "Champs requis manquants" });
    const client = await prisma.client.create({ data: {
      type: type || "Société", nom,
      contact: contact || "", email: email || "", telephone: telephone || "",
      ville: ville || "", adresse: adresse || "", statut, ca: ca || "0 MAD", logo: logo || "",
      ice: ice || "", rc: rc || "", if_fiscal: if_fiscal || "",
      patente: patente || "", cnss: cnss || "",
      formeJuridique: formeJuridique || "", capitalSocial: capitalSocial || "",
      profession: profession || "", ordreNum: ordreNum || "",
      cin: cin || "", dateNaissance: dateNaissance || "",
    }});
    res.status(201).json(client);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/clients/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { type, nom, contact, email, telephone, ville, adresse, statut, ca, logo,
      ice, rc, if_fiscal, patente, cnss, formeJuridique, capitalSocial,
      profession, ordreNum, cin, dateNaissance } = req.body;
    if (!nom || !statut) return res.status(400).json({ error: "Champs requis manquants" });
    const client = await prisma.client.update({ where: { id }, data: {
      type, nom, contact: contact || "", email: email || "", telephone: telephone || "",
      ville: ville || "", adresse: adresse || "", statut, ca: ca || "0 MAD", logo: logo || "",
      ice: ice || "", rc: rc || "", if_fiscal: if_fiscal || "",
      patente: patente || "", cnss: cnss || "",
      formeJuridique: formeJuridique || "", capitalSocial: capitalSocial || "",
      profession: profession || "", ordreNum: ordreNum || "",
      cin: cin || "", dateNaissance: dateNaissance || "",
    }});
    res.json(client);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ==========================================
// CATALOGUE — Articles (Produits & Services)
// ==========================================

app.get('/api/catalogue', async (req, res) => {
  try {
    const articles = await prisma.article.findMany({ orderBy: [{ type: 'asc' }, { ref: 'asc' }] });
    res.json(articles);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/catalogue', async (req, res) => {
  try {
    const { type, ref, designation, description, prixUnitaire, tva, unite, categorie,
      condActive, condType, condQte, condUnite, stockActuel, stockMin } = req.body;
    if (!designation || !type) return res.status(400).json({ error: "Champs requis manquants" });
    const article = await prisma.article.create({ data: {
      type, ref: ref || `${type === 'Produit' ? 'ART' : 'SRV'}-${Date.now()}`,
      designation, description: description || "",
      prixUnitaire: prixUnitaire || 0, tva: tva || 20,
      unite: unite || (type === 'Service' ? 'forfait' : 'pcs'),
      categorie: categorie || "",
      condActive: !!condActive, condType: condType || "", condQte: condQte || 1, condUnite: condUnite || "",
      stockActuel: stockActuel || 0, stockMin: stockMin || 0,
    }});
    res.status(201).json(article);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/catalogue/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { type, ref, designation, description, prixUnitaire, tva, unite, categorie,
      condActive, condType, condQte, condUnite, stockActuel, stockMin, actif } = req.body;
    const article = await prisma.article.update({ where: { id }, data: {
      type, ref, designation, description: description || "",
      prixUnitaire: prixUnitaire || 0, tva: tva || 20,
      unite: unite || 'pcs', categorie: categorie || "",
      condActive: !!condActive, condType: condType || "", condQte: condQte || 1, condUnite: condUnite || "",
      stockActuel: stockActuel || 0, stockMin: stockMin || 0,
      actif: actif !== undefined ? actif : true,
    }});
    res.json(article);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/catalogue/:id', async (req, res) => {
  try {
    await prisma.article.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.listen(PORT, () => {
  console.log(`Backend API running on http://localhost:${PORT}`);
});
