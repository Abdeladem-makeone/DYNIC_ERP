import { prisma } from '../db.js';

const num = (v) => (v === '' || v === null || v === undefined ? undefined : Number(v));

function pick(body) {
  const data = {};
  if (body.machineId !== undefined) data.machineId = body.machineId;
  if (body.matierePremiereId !== undefined) data.matierePremiereId = body.matierePremiereId || null;
  if (body.matiereLibre !== undefined) data.matiereLibre = body.matiereLibre || null;
  if (body.notes !== undefined) data.notes = body.notes || null;
  if (body.epaisseurMm !== undefined) data.epaisseurMm = Number(body.epaisseurMm) || 0;
  if (body.puissancePct !== undefined) data.puissancePct = num(body.puissancePct) ?? null;
  if (body.vitesse !== undefined) data.vitesse = num(body.vitesse) ?? null;
  if (body.passes !== undefined) data.passes = Number(body.passes) || 1;
  if (body.coutM2 !== undefined) data.coutM2 = num(body.coutM2) ?? null;
  if (body.coutMinute !== undefined) data.coutMinute = num(body.coutMinute) ?? null;
  return data;
}

export const decoupeService = {

  async findAll({ machineId, matierePremiereId } = {}) {
    const where = {
      ...(machineId ? { machineId } : {}),
      ...(matierePremiereId ? { matierePremiereId } : {}),
    };
    return prisma.parametreDecoupe.findMany({
      where,
      orderBy: [{ machineId: 'asc' }, { matiereLibre: 'asc' }, { epaisseurMm: 'asc' }],
      include: {
        machine: { select: { id: true, nom: true, type: true } },
        matierePremiere: { select: { id: true, reference: true, designation: true, matiere: true } },
      },
    });
  },

  async create(body) {
    const data = pick(body);
    if (!data.machineId) throw Object.assign(new Error('La machine est obligatoire.'), { status: 400 });
    if (!data.matierePremiereId && !data.matiereLibre) {
      throw Object.assign(new Error('Indiquez une matière (fiche ou texte libre).'), { status: 400 });
    }
    if (!(data.epaisseurMm > 0)) throw Object.assign(new Error("L'épaisseur doit être supérieure à 0."), { status: 400 });

    const machine = await prisma.machine.findUnique({ where: { id: data.machineId }, select: { id: true } });
    if (!machine) throw Object.assign(new Error('Machine introuvable'), { status: 404 });

    return prisma.parametreDecoupe.create({
      data,
      include: { matierePremiere: { select: { id: true, reference: true, designation: true } } },
    });
  },

  async update(id, body) {
    const existing = await prisma.parametreDecoupe.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw Object.assign(new Error('Recette introuvable'), { status: 404 });
    return prisma.parametreDecoupe.update({
      where: { id },
      data: pick(body),
      include: { matierePremiere: { select: { id: true, reference: true, designation: true } } },
    });
  },

  async remove(id) {
    const existing = await prisma.parametreDecoupe.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw Object.assign(new Error('Recette introuvable'), { status: 404 });
    await prisma.parametreDecoupe.delete({ where: { id } });
  },
};
