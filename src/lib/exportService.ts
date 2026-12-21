import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { BackupPayload, Compteur, Marche, OrdreService, Parametres, TypeOrdre } from '../types';
import { formatFrenchDate, getTodayIsoDate } from './numbering';

export function buildBackupPayload(
  parametres: Parametres,
  typesOrdres: TypeOrdre[],
  marches: Marche[],
  compteurs: Compteur[],
  ordres: OrdreService[],
): BackupPayload {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    parametres: {
      nomOrganisme: parametres.nomOrganisme,
      formatNumerotation: parametres.formatNumerotation,
      remiseAZeroAnnuelle: parametres.remiseAZeroAnnuelle,
    },
    typesOrdres: typesOrdres.map((t) => ({
      id: t.id,
      code: t.code,
      libelle: t.libelle,
      actif: t.actif,
      estSysteme: t.estSysteme,
      ordreAffichage: t.ordreAffichage,
    })),
    marches: marches.map((m) => ({
      id: m.id,
      numero: m.numero,
      numeroBase: m.numeroBase,
      intitule: m.intitule,
      titulaire: m.titulaire,
      typeMarche: m.typeMarche,
      delaiExecution: m.delaiExecution,
      annee: m.annee,
      statut: m.statut,
      nombreOrdres: m.nombreOrdres,
    })),
    compteurs: compteurs.map((c) => ({
      id: c.id,
      marcheId: c.marcheId,
      marcheNumero: c.marcheNumero,
      marcheNumeroBase: c.marcheNumeroBase,
      annee: c.annee,
      dernierNumero: c.dernierNumero,
    })),
    ordresService: ordres.map((o) => ({
      id: o.id,
      marcheId: o.marcheId,
      marcheNumero: o.marcheNumero,
      marcheNumeroBase: o.marcheNumeroBase,
      marcheIntitule: o.marcheIntitule,
      numeroSequence: o.numeroSequence,
      numeroComplet: o.numeroComplet,
      typeCode: o.typeCode,
      typeLibelle: o.typeLibelle,
      dateOrdre: o.dateOrdre,
      annee: o.annee,
      observation: o.observation,
    })),
  };
}

export function downloadJsonBackup(payload: BackupPayload): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sauvegarde-registre-os-${getTodayIsoDate()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportToExcel(
  marches: Marche[],
  ordres: OrdreService[],
  compteurs: Compteur[],
): void {
  const wb = XLSX.utils.book_new();

  const marchesRows = marches.map((m) => ({
    'N° Marché': m.numero,
    'Intitulé': m.intitule,
    'Titulaire': m.titulaire,
    'Type': m.typeMarche,
    'Délai': m.delaiExecution,
    'Année': m.annee,
    'Statut': m.statut === 'Actif' ? 'Actif' : 'Archivé',
    "Nombre d'ordres": m.nombreOrdres,
  }));

  const ordresRows = ordres.map((o) => ({
    "N° Ordre complet": o.numeroComplet,
    'N° Marché': o.marcheNumero,
    'Intitulé du marché': o.marcheIntitule,
    'Code type': o.typeCode,
    "Type d'ordre": o.typeLibelle,
    'Date': formatFrenchDate(o.dateOrdre),
    'Année': o.annee,
    'Observation': o.observation || '',
  }));

  const compteursRows = compteurs.map((c) => ({
    'N° Marché': c.marcheNumero,
    'Année': c.annee,
    'Dernier N° attribué': c.dernierNumero,
    'Prochain N° prévu': c.dernierNumero + 1,
  }));

  const wsMarches = XLSX.utils.json_to_sheet(marchesRows);
  const wsOrdres = XLSX.utils.json_to_sheet(ordresRows);
  const wsCompteurs = XLSX.utils.json_to_sheet(compteursRows);

  XLSX.utils.book_append_sheet(wb, wsOrdres, 'Ordres de service');
  XLSX.utils.book_append_sheet(wb, wsMarches, 'Marchés');
  XLSX.utils.book_append_sheet(wb, wsCompteurs, 'Compteurs');

  XLSX.writeFile(wb, `registre-ordres-service-${getTodayIsoDate()}.xlsx`);
}

export function exportToPdf(
  parametres: Parametres,
  marches: Marche[],
  ordres: OrdreService[],
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const dateImpression = formatFrenchDate(getTodayIsoDate());

  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text('Registre des ordres de service et des marchés', 14, 16);

  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${parametres.nomOrganisme} · Édité le ${dateImpression} · ${marches.length} marché(s) · ${ordres.length} ordre(s)`,
    14,
    22,
  );

  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Ordres de service enregistrés', 14, 32);

  autoTable(doc, {
    startY: 36,
    head: [['N° Ordre', 'N° Marché', 'Intitulé', 'Type', 'Date', 'Année']],
    body: ordres.map((o) => [
      o.numeroComplet,
      o.marcheNumero,
      o.marcheIntitule,
      `${o.typeCode} — ${o.typeLibelle}`,
      formatFrenchDate(o.dateOrdre),
      String(o.annee),
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  doc.addPage();
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Répertoire des marchés', 14, 16);

  autoTable(doc, {
    startY: 20,
    head: [['N° Marché', 'Intitulé', 'Titulaire', 'Type', 'Délai', 'Année', 'Statut', 'Ordres']],
    body: marches.map((m) => [
      m.numero,
      m.intitule,
      m.titulaire,
      m.typeMarche,
      m.delaiExecution,
      String(m.annee),
      m.statut === 'Actif' ? 'Actif' : 'Archivé',
      String(m.nombreOrdres),
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [29, 78, 216], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 14, right: 14 },
  });

  doc.save(`registre-ordres-service-${getTodayIsoDate()}.pdf`);
}
