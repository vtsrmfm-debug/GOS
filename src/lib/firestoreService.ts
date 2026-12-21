import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BackupPayload,
  Compteur,
  DEFAULT_FORMAT_NUMEROTATION,
  DEFAULT_ORGANISME,
  DEFAULT_TYPES_ORDRES,
  Marche,
  OrdreService,
  Parametres,
  SCHEMA_LIMITS,
  StatutMarche,
  TypeMarche,
  TypeOrdre,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  buildCompteurDocId,
  buildMarcheDocId,
  buildOrdreDocId,
  extractYearFromDateString,
  formatOrdreNumero,
  parseMarcheNumero,
  sanitizeDocIdSegment,
} from './numbering';

export class BusinessRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BusinessRuleError';
  }
}

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function mapMarche(id: string, data: Record<string, unknown>): Marche {
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    numero: String(data.numero ?? ''),
    numeroBase: String(data.numeroBase ?? ''),
    intitule: String(data.intitule ?? ''),
    titulaire: String(data.titulaire ?? ''),
    typeMarche: data.typeMarche === 'Cadre' ? 'Cadre' : 'Simple',
    delaiExecution: String(data.delaiExecution ?? ''),
    annee: Number(data.annee ?? new Date().getFullYear()),
    statut: data.statut === 'Archive' ? 'Archive' : 'Actif',
    nombreOrdres: Number(data.nombreOrdres ?? 0),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapCompteur(id: string, data: Record<string, unknown>): Compteur {
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    marcheId: String(data.marcheId ?? ''),
    marcheNumero: String(data.marcheNumero ?? ''),
    marcheNumeroBase: String(data.marcheNumeroBase ?? ''),
    annee: Number(data.annee ?? new Date().getFullYear()),
    dernierNumero: Number(data.dernierNumero ?? 0),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapOrdre(id: string, data: Record<string, unknown>): OrdreService {
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    marcheId: String(data.marcheId ?? ''),
    marcheNumero: String(data.marcheNumero ?? ''),
    marcheNumeroBase: String(data.marcheNumeroBase ?? ''),
    marcheIntitule: String(data.marcheIntitule ?? ''),
    numeroSequence: Number(data.numeroSequence ?? 0),
    numeroComplet: String(data.numeroComplet ?? ''),
    typeCode: String(data.typeCode ?? ''),
    typeLibelle: String(data.typeLibelle ?? ''),
    dateOrdre: String(data.dateOrdre ?? ''),
    annee: Number(data.annee ?? new Date().getFullYear()),
    observation: String(data.observation ?? ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapTypeOrdre(id: string, data: Record<string, unknown>): TypeOrdre {
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    code: String(data.code ?? ''),
    libelle: String(data.libelle ?? ''),
    actif: Boolean(data.actif),
    estSysteme: Boolean(data.estSysteme),
    ordreAffichage: Number(data.ordreAffichage ?? 0),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function isFirestorePermissionError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.message.includes('Missing or insufficient permissions') ||
    err.message.includes('PERMISSION_DENIED')
  );
}

// ---------- Initialisation paramètres & types ----------

export async function ensureInitialSettings(uid: string): Promise<{
  parametres: Parametres;
  typesOrdres: TypeOrdre[];
}> {
  const paramPath = `parametres/${uid}`;
  const typesPath = `parametres/${uid}/types_ordres`;
  try {
    const paramRef = doc(db, 'parametres', uid);
    const paramSnap = await getDoc(paramRef);
    let parametres: Parametres;

    if (!paramSnap.exists()) {
      await setDoc(paramRef, {
        ownerId: uid,
        nomOrganisme: DEFAULT_ORGANISME,
        formatNumerotation: DEFAULT_FORMAT_NUMEROTATION,
        remiseAZeroAnnuelle: true,
        updatedAt: serverTimestamp(),
      });
      parametres = {
        ownerId: uid,
        nomOrganisme: DEFAULT_ORGANISME,
        formatNumerotation: DEFAULT_FORMAT_NUMEROTATION,
        remiseAZeroAnnuelle: true,
        updatedAt: new Date(),
      };
    } else {
      const d = paramSnap.data();
      parametres = {
        ownerId: uid,
        nomOrganisme: String(d.nomOrganisme ?? DEFAULT_ORGANISME),
        formatNumerotation: String(d.formatNumerotation ?? DEFAULT_FORMAT_NUMEROTATION),
        remiseAZeroAnnuelle: Boolean(d.remiseAZeroAnnuelle ?? true),
        updatedAt: toDate(d.updatedAt),
      };
    }

    const typesSnap = await getDocs(query(collection(db, 'parametres', uid, 'types_ordres'), limit(100)));
    if (typesSnap.empty) {
      const batch = writeBatch(db);
      for (const t of DEFAULT_TYPES_ORDRES) {
        const ref = doc(db, 'parametres', uid, 'types_ordres', t.id);
        batch.set(ref, {
          ownerId: uid,
          code: t.code,
          libelle: t.libelle,
          actif: true,
          estSysteme: true,
          ordreAffichage: t.ordreAffichage,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      return {
        parametres,
        typesOrdres: DEFAULT_TYPES_ORDRES.map((t) => ({
          id: t.id,
          ownerId: uid,
          code: t.code,
          libelle: t.libelle,
          actif: true,
          estSysteme: true,
          ordreAffichage: t.ordreAffichage,
          createdAt: new Date(),
          updatedAt: new Date(),
        })),
      };
    }

    const typesOrdres = typesSnap.docs
      .map((d) => mapTypeOrdre(d.id, d.data()))
      .sort((a, b) => a.ordreAffichage - b.ordreAffichage || a.code.localeCompare(b.code));

    return { parametres, typesOrdres };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${paramPath} | ${typesPath}`);
  }
}

// ---------- Chargement global de l'espace de travail ----------

export async function loadWorkspaceData(uid: string): Promise<{
  marches: Marche[];
  compteurs: Compteur[];
  ordres: OrdreService[];
  parametres: Parametres;
  typesOrdres: TypeOrdre[];
}> {
  const { parametres, typesOrdres } = await ensureInitialSettings(uid);

  let marches: Marche[] = [];
  let compteurs: Compteur[] = [];
  let ordres: OrdreService[] = [];

  try {
    const snap = await getDocs(
      query(collection(db, 'marches'), where('ownerId', '==', uid), limit(500)),
    );
    marches = snap.docs
      .map((d) => mapMarche(d.id, d.data()))
      .sort((a, b) => b.annee - a.annee || b.numero.localeCompare(a.numero, 'fr', { numeric: true }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'marches');
  }

  try {
    const snap = await getDocs(
      query(collection(db, 'compteurs'), where('ownerId', '==', uid), limit(1000)),
    );
    compteurs = snap.docs
      .map((d) => mapCompteur(d.id, d.data()))
      .sort((a, b) => b.annee - a.annee || a.marcheNumero.localeCompare(b.marcheNumero, 'fr', { numeric: true }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'compteurs');
  }

  try {
    const snap = await getDocs(
      query(collection(db, 'ordres_service'), where('ownerId', '==', uid), limit(1500)),
    );
    ordres = snap.docs
      .map((d) => mapOrdre(d.id, d.data()))
      .sort((a, b) => {
        if (b.dateOrdre !== a.dateOrdre) return b.dateOrdre.localeCompare(a.dateOrdre);
        if (b.annee !== a.annee) return b.annee - a.annee;
        return b.numeroSequence - a.numeroSequence;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'ordres_service');
  }

  return { marches, compteurs, ordres, parametres, typesOrdres };
}

// ---------- Marchés ----------

export async function creerMarche(
  uid: string,
  input: {
    numero: string;
    intitule: string;
    titulaire: string;
    typeMarche: TypeMarche;
    delaiExecution: string;
    annee: number;
  },
): Promise<Marche> {
  const parsed = parseMarcheNumero(input.numero);
  const intitule = input.intitule.trim().slice(0, SCHEMA_LIMITS.marcheIntituleMax);
  const titulaire = input.titulaire.trim().slice(0, SCHEMA_LIMITS.marcheTitulaireMax);
  const delaiExecution = input.delaiExecution.trim().slice(0, SCHEMA_LIMITS.marcheDelaiMax);
  const annee = Math.trunc(input.annee);

  if (!parsed.numero || parsed.numero.length > SCHEMA_LIMITS.marcheNumeroMax) {
    throw new BusinessRuleError('Veuillez renseigner un numéro de marché valide.');
  }
  if (intitule.length < SCHEMA_LIMITS.marcheIntituleMin) {
    throw new BusinessRuleError("L'intitulé du marché doit contenir au moins 2 caractères.");
  }
  if (titulaire.length < SCHEMA_LIMITS.marcheTitulaireMin) {
    throw new BusinessRuleError('Le titulaire du marché doit contenir au moins 2 caractères.');
  }
  if (!delaiExecution) {
    throw new BusinessRuleError("Veuillez indiquer le délai d'exécution.");
  }
  if (annee < SCHEMA_LIMITS.yearMin || annee > SCHEMA_LIMITS.yearMax) {
    throw new BusinessRuleError("L'année du marché doit être comprise entre 2000 et 2100.");
  }

  const marcheId = buildMarcheDocId(uid, parsed.numeroBase, annee);
  const marcheRef = doc(db, 'marches', marcheId);

  try {
    await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(marcheRef);
      if (existingSnap.exists()) {
        throw new BusinessRuleError(
          `Un marché portant le numéro « ${parsed.numeroBase} » existe déjà pour l'année ${annee}.`,
        );
      }

      tx.set(marcheRef, {
        ownerId: uid,
        numero: parsed.numero.slice(0, SCHEMA_LIMITS.marcheNumeroMax),
        numeroBase: parsed.numeroBase.slice(0, SCHEMA_LIMITS.marcheNumeroBaseMax),
        intitule,
        titulaire,
        typeMarche: input.typeMarche,
        delaiExecution,
        annee,
        statut: 'Actif' as StatutMarche,
        nombreOrdres: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const createdSnap = await getDoc(marcheRef);
    return mapMarche(createdSnap.id, createdSnap.data() ?? {});
  } catch (error) {
    if (error instanceof BusinessRuleError) throw error;
    if (isFirestorePermissionError(error)) {
      handleFirestoreError(error, OperationType.CREATE, `marches/${marcheId}`);
    }
    throw error;
  }
}

export async function modifierMarche(
  uid: string,
  marche: Marche,
  input: {
    numero: string;
    intitule: string;
    titulaire: string;
    typeMarche: TypeMarche;
    delaiExecution: string;
  },
): Promise<Marche> {
  const intitule = input.intitule.trim().slice(0, SCHEMA_LIMITS.marcheIntituleMax);
  const titulaire = input.titulaire.trim().slice(0, SCHEMA_LIMITS.marcheTitulaireMax);
  const delaiExecution = input.delaiExecution.trim().slice(0, SCHEMA_LIMITS.marcheDelaiMax);

  if (intitule.length < SCHEMA_LIMITS.marcheIntituleMin) {
    throw new BusinessRuleError("L'intitulé du marché doit contenir au moins 2 caractères.");
  }
  if (titulaire.length < SCHEMA_LIMITS.marcheTitulaireMin) {
    throw new BusinessRuleError('Le titulaire doit contenir au moins 2 caractères.');
  }
  if (!delaiExecution) {
    throw new BusinessRuleError("Veuillez indiquer le délai d'exécution.");
  }

  let nextNumero = marche.numero;
  let nextNumeroBase = marche.numeroBase;

  if (marche.nombreOrdres === 0) {
    const parsed = parseMarcheNumero(input.numero);
    if (!parsed.numero) {
      throw new BusinessRuleError('Veuillez renseigner un numéro de marché valide.');
    }
    nextNumero = parsed.numero.slice(0, SCHEMA_LIMITS.marcheNumeroMax);
    nextNumeroBase = parsed.numeroBase.slice(0, SCHEMA_LIMITS.marcheNumeroBaseMax);
  }

  const marcheRef = doc(db, 'marches', marche.id);

  try {
    await updateDoc(marcheRef, {
      numero: nextNumero,
      numeroBase: nextNumeroBase,
      intitule,
      titulaire,
      typeMarche: input.typeMarche,
      delaiExecution,
      updatedAt: serverTimestamp(),
    });

    // Propagate updated title to associated orders without altering sequence numbers
    if (intitule !== marche.intitule && marche.nombreOrdres > 0) {
      const ordresSnap = await getDocs(
        query(
          collection(db, 'ordres_service'),
          where('ownerId', '==', uid),
          where('marcheId', '==', marche.id),
          limit(450),
        ),
      );
      if (!ordresSnap.empty) {
        const batch = writeBatch(db);
        for (const d of ordresSnap.docs) {
          batch.update(d.ref, {
            marcheNumero: nextNumero,
            marcheNumeroBase: nextNumeroBase,
            marcheIntitule: intitule,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
    }

    return {
      ...marche,
      numero: nextNumero,
      numeroBase: nextNumeroBase,
      intitule,
      titulaire,
      typeMarche: input.typeMarche,
      delaiExecution,
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `marches/${marche.id}`);
  }
}

export async function changerStatutMarche(marche: Marche, statut: StatutMarche): Promise<Marche> {
  const marcheRef = doc(db, 'marches', marche.id);
  try {
    await updateDoc(marcheRef, {
      statut,
      updatedAt: serverTimestamp(),
    });
    return { ...marche, statut, updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `marches/${marche.id}`);
  }
}

export async function supprimerMarche(uid: string, marche: Marche): Promise<number> {
  try {
    const ordresSnap = await getDocs(
      query(
        collection(db, 'ordres_service'),
        where('ownerId', '==', uid),
        where('marcheId', '==', marche.id),
        limit(500),
      ),
    );

    const batch = writeBatch(db);
    let deletedOrders = 0;
    for (const d of ordresSnap.docs) {
      batch.delete(d.ref);
      deletedOrders += 1;
    }
    batch.delete(doc(db, 'marches', marche.id));
    await batch.commit();
    return deletedOrders;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `marches/${marche.id}`);
  }
}

// ---------- Ordres de service (génération transactionnelle) ----------

export async function creerOrdreService(
  uid: string,
  input: {
    marcheId: string;
    typeCode: string;
    typeLibelle: string;
    dateOrdre: string;
    observation?: string;
  },
): Promise<OrdreService> {
  if (!input.marcheId) {
    throw new BusinessRuleError('Veuillez sélectionner un marché avant de créer un ordre.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dateOrdre)) {
    throw new BusinessRuleError("Veuillez sélectionner une date d'ordre valide.");
  }

  const typeCode = input.typeCode.trim().toUpperCase().slice(0, SCHEMA_LIMITS.ordreTypeCodeMax);
  const typeLibelle = input.typeLibelle.trim().slice(0, SCHEMA_LIMITS.ordreTypeLibelleMax);
  const observation = (input.observation ?? '').trim().slice(0, SCHEMA_LIMITS.ordreObservationMax);

  if (!typeCode || typeLibelle.length < SCHEMA_LIMITS.ordreTypeLibelleMin) {
    throw new BusinessRuleError("Veuillez renseigner un type d'ordre valide.");
  }

  const annee = extractYearFromDateString(input.dateOrdre);
  if (annee < SCHEMA_LIMITS.yearMin || annee > SCHEMA_LIMITS.yearMax) {
    throw new BusinessRuleError("L'année de la date d'ordre doit être comprise entre 2000 et 2100.");
  }

  // Inspect settings and (if annual reset is disabled) prior counters before the transaction
  const settingsRef = doc(db, 'parametres', uid);
  let fallbackBaseSeq = 0;
  try {
    const settingsSnap = await getDoc(settingsRef);
    const remiseAZero = settingsSnap.exists()
      ? Boolean(settingsSnap.data().remiseAZeroAnnuelle ?? true)
      : true;

    if (!remiseAZero) {
      const priorCountersSnap = await getDocs(
        query(
          collection(db, 'compteurs'),
          where('ownerId', '==', uid),
          where('marcheId', '==', input.marcheId),
          limit(100),
        ),
      );
      for (const cDoc of priorCountersSnap.docs) {
        const d = cDoc.data();
        if (Number(d.annee) < annee) {
          fallbackBaseSeq = Math.max(fallbackBaseSeq, Number(d.dernierNumero ?? 0));
        }
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'compteurs');
  }

  const marcheRef = doc(db, 'marches', input.marcheId);
  const compteurId = buildCompteurDocId(input.marcheId, annee);
  const compteurRef = doc(db, 'compteurs', compteurId);

  try {
    const createdOrdre = await runTransaction(db, async (tx) => {
      const marcheSnap = await tx.get(marcheRef);
      if (!marcheSnap.exists()) {
        throw new BusinessRuleError('Le marché sélectionné est introuvable.');
      }
      const marcheData = marcheSnap.data();
      if (marcheData.ownerId !== uid) {
        throw new BusinessRuleError("Vous n'êtes pas autorisé à créer un ordre sur ce marché.");
      }

      const settingsSnap = await tx.get(settingsRef);
      const formatTpl = settingsSnap.exists()
        ? String(settingsSnap.data().formatNumerotation ?? DEFAULT_FORMAT_NUMEROTATION)
        : DEFAULT_FORMAT_NUMEROTATION;

      const compteurSnap = await tx.get(compteurRef);
      const nextSeq = compteurSnap.exists()
        ? Number(compteurSnap.data().dernierNumero) + 1
        : fallbackBaseSeq + 1;

      const marcheNumero = String(marcheData.numero);
      const marcheNumeroBase = String(marcheData.numeroBase);
      const marcheIntitule = String(marcheData.intitule);
      const numeroComplet = formatOrdreNumero(formatTpl, nextSeq, marcheNumeroBase, annee);
      const ordreId = buildOrdreDocId(input.marcheId, annee, nextSeq);
      const ordreRef = doc(db, 'ordres_service', ordreId);

      const existingOrdreSnap = await tx.get(ordreRef);
      if (existingOrdreSnap.exists()) {
        throw new BusinessRuleError(
          `Conflit de numérotation détecté pour ${numeroComplet}. Veuillez réessayer.`,
        );
      }

      if (compteurSnap.exists()) {
        tx.update(compteurRef, {
          dernierNumero: nextSeq,
          marcheNumero,
          marcheNumeroBase,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(compteurRef, {
          ownerId: uid,
          marcheId: input.marcheId,
          marcheNumero,
          marcheNumeroBase,
          annee,
          dernierNumero: nextSeq,
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(ordreRef, {
        ownerId: uid,
        marcheId: input.marcheId,
        marcheNumero,
        marcheNumeroBase,
        marcheIntitule,
        numeroSequence: nextSeq,
        numeroComplet,
        typeCode,
        typeLibelle,
        dateOrdre: input.dateOrdre,
        annee,
        observation,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const currentCount = Number(marcheData.nombreOrdres ?? 0);
      tx.update(marcheRef, {
        nombreOrdres: currentCount + 1,
        updatedAt: serverTimestamp(),
      });

      return {
        id: ordreId,
        ownerId: uid,
        marcheId: input.marcheId,
        marcheNumero,
        marcheNumeroBase,
        marcheIntitule,
        numeroSequence: nextSeq,
        numeroComplet,
        typeCode,
        typeLibelle,
        dateOrdre: input.dateOrdre,
        annee,
        observation,
        createdAt: new Date(),
        updatedAt: new Date(),
      } satisfies OrdreService;
    });

    return createdOrdre;
  } catch (error) {
    if (error instanceof BusinessRuleError) throw error;
    handleFirestoreError(error, OperationType.WRITE, `ordres_service/${input.marcheId}_${annee}`);
  }
}

export async function modifierOrdreService(
  ordre: OrdreService,
  input: {
    typeCode: string;
    typeLibelle: string;
    dateOrdre: string;
    observation: string;
  },
): Promise<OrdreService> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dateOrdre)) {
    throw new BusinessRuleError("Veuillez sélectionner une date d'ordre valide.");
  }
  const newYear = extractYearFromDateString(input.dateOrdre);
  if (newYear !== ordre.annee) {
    throw new BusinessRuleError(
      `La date modifiée doit rester dans l'année d'exercice ${ordre.annee} afin de préserver la numérotation ${ordre.numeroComplet}.`,
    );
  }

  const typeCode = input.typeCode.trim().toUpperCase().slice(0, SCHEMA_LIMITS.ordreTypeCodeMax);
  const typeLibelle = input.typeLibelle.trim().slice(0, SCHEMA_LIMITS.ordreTypeLibelleMax);
  const observation = input.observation.trim().slice(0, SCHEMA_LIMITS.ordreObservationMax);

  if (!typeCode || typeLibelle.length < SCHEMA_LIMITS.ordreTypeLibelleMin) {
    throw new BusinessRuleError("Veuillez renseigner un type d'ordre valide.");
  }

  const ordreRef = doc(db, 'ordres_service', ordre.id);
  try {
    await updateDoc(ordreRef, {
      typeCode,
      typeLibelle,
      dateOrdre: input.dateOrdre,
      observation,
      updatedAt: serverTimestamp(),
    });
    return {
      ...ordre,
      typeCode,
      typeLibelle,
      dateOrdre: input.dateOrdre,
      observation,
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `ordres_service/${ordre.id}`);
  }
}

export async function supprimerOrdreService(ordre: OrdreService): Promise<void> {
  const ordreRef = doc(db, 'ordres_service', ordre.id);
  const marcheRef = doc(db, 'marches', ordre.marcheId);

  try {
    await runTransaction(db, async (tx) => {
      const ordreSnap = await tx.get(ordreRef);
      if (!ordreSnap.exists()) return;

      const marcheSnap = await tx.get(marcheRef);
      tx.delete(ordreRef);

      // Update active order count ONLY; sequence counter is intentionally NEVER decremented.
      if (marcheSnap.exists()) {
        const currentCount = Number(marcheSnap.data().nombreOrdres ?? 0);
        tx.update(marcheRef, {
          nombreOrdres: Math.max(0, currentCount - 1),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `ordres_service/${ordre.id}`);
  }
}

// ---------- Paramètres généraux ----------

export async function enregistrerParametres(
  uid: string,
  input: {
    nomOrganisme: string;
    formatNumerotation: string;
    remiseAZeroAnnuelle: boolean;
  },
): Promise<Parametres> {
  const nomOrganisme = input.nomOrganisme.trim().slice(0, SCHEMA_LIMITS.nomOrganismeMax);
  const formatNumerotation = input.formatNumerotation
    .trim()
    .slice(0, SCHEMA_LIMITS.formatNumerotationMax);

  if (nomOrganisme.length < SCHEMA_LIMITS.nomOrganismeMin) {
    throw new BusinessRuleError("Le nom de l'organisme doit contenir au moins 2 caractères.");
  }
  if (
    formatNumerotation.length < SCHEMA_LIMITS.formatNumerotationMin ||
    !formatNumerotation.includes('{seq}') ||
    !formatNumerotation.includes('{marche}') ||
    !formatNumerotation.includes('{annee}')
  ) {
    throw new BusinessRuleError(
      'Le format de numérotation doit inclure les jetons {seq}, {marche} et {annee}.',
    );
  }

  const ref = doc(db, 'parametres', uid);
  try {
    await updateDoc(ref, {
      nomOrganisme,
      formatNumerotation,
      remiseAZeroAnnuelle: input.remiseAZeroAnnuelle,
      updatedAt: serverTimestamp(),
    });
    return {
      ownerId: uid,
      nomOrganisme,
      formatNumerotation,
      remiseAZeroAnnuelle: input.remiseAZeroAnnuelle,
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `parametres/${uid}`);
  }
}

// ---------- Types d'ordres ----------

export async function ajouterTypeOrdre(
  uid: string,
  input: { code: string; libelle: string; ordreAffichage: number },
): Promise<TypeOrdre> {
  const code = input.code.trim().toUpperCase().slice(0, SCHEMA_LIMITS.ordreTypeCodeMax);
  const libelle = input.libelle.trim().slice(0, SCHEMA_LIMITS.ordreTypeLibelleMax);
  if (!code || code.length < 1) {
    throw new BusinessRuleError('Veuillez renseigner un code court pour ce type.');
  }
  if (libelle.length < SCHEMA_LIMITS.ordreTypeLibelleMin) {
    throw new BusinessRuleError('Le libellé du type doit contenir au moins 2 caractères.');
  }

  const typeId = `type_${sanitizeDocIdSegment(code, 30)}_${Date.now().toString(36)}`;
  const ref = doc(db, 'parametres', uid, 'types_ordres', typeId);

  try {
    await setDoc(ref, {
      ownerId: uid,
      code,
      libelle,
      actif: true,
      estSysteme: false,
      ordreAffichage: Math.max(0, Math.min(999, Math.trunc(input.ordreAffichage))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      id: typeId,
      ownerId: uid,
      code,
      libelle,
      actif: true,
      estSysteme: false,
      ordreAffichage: Math.max(0, Math.min(999, Math.trunc(input.ordreAffichage))),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `parametres/${uid}/types_ordres/${typeId}`);
  }
}

export async function modifierTypeOrdre(
  uid: string,
  typeOrdre: TypeOrdre,
  input: { code: string; libelle: string; actif: boolean },
): Promise<TypeOrdre> {
  const code = input.code.trim().toUpperCase().slice(0, SCHEMA_LIMITS.ordreTypeCodeMax);
  const libelle = input.libelle.trim().slice(0, SCHEMA_LIMITS.ordreTypeLibelleMax);
  if (!code) throw new BusinessRuleError('Le code ne peut pas être vide.');
  if (libelle.length < SCHEMA_LIMITS.ordreTypeLibelleMin) {
    throw new BusinessRuleError('Le libellé doit contenir au moins 2 caractères.');
  }

  const ref = doc(db, 'parametres', uid, 'types_ordres', typeOrdre.id);
  try {
    await updateDoc(ref, {
      code: typeOrdre.estSysteme ? typeOrdre.code : code,
      libelle,
      actif: input.actif,
      ordreAffichage: typeOrdre.ordreAffichage,
      updatedAt: serverTimestamp(),
    });
    return {
      ...typeOrdre,
      code: typeOrdre.estSysteme ? typeOrdre.code : code,
      libelle,
      actif: input.actif,
      updatedAt: new Date(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `parametres/${uid}/types_ordres/${typeOrdre.id}`);
  }
}

export async function supprimerTypeOrdre(uid: string, typeOrdre: TypeOrdre): Promise<void> {
  if (typeOrdre.estSysteme) {
    throw new BusinessRuleError('Les types système ne peuvent pas être supprimés (désactivez-les à la place).');
  }
  const ref = doc(db, 'parametres', uid, 'types_ordres', typeOrdre.id);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `parametres/${uid}/types_ordres/${typeOrdre.id}`);
  }
}

// ---------- Restauration de sauvegarde ----------

export async function restaurerSauvegarde(
  uid: string,
  payload: BackupPayload,
): Promise<{
  marchesRestaures: number;
  ordresRestaures: number;
  ordresIgnores: number;
  typesRestaures: number;
}> {
  if (!payload || !Array.isArray(payload.marches) || !Array.isArray(payload.ordresService)) {
    throw new BusinessRuleError('Le fichier de sauvegarde est invalide ou incomplet.');
  }

  let marchesRestaures = 0;
  let ordresRestaures = 0;
  let ordresIgnores = 0;
  let typesRestaures = 0;

  try {
    // 1. Paramètres
    if (payload.parametres?.nomOrganisme && payload.parametres?.formatNumerotation) {
      const pRef = doc(db, 'parametres', uid);
      await updateDoc(pRef, {
        nomOrganisme: String(payload.parametres.nomOrganisme).slice(0, SCHEMA_LIMITS.nomOrganismeMax),
        formatNumerotation: String(payload.parametres.formatNumerotation).slice(
          0,
          SCHEMA_LIMITS.formatNumerotationMax,
        ),
        remiseAZeroAnnuelle: Boolean(payload.parametres.remiseAZeroAnnuelle),
        updatedAt: serverTimestamp(),
      });
    }

    // 2. Types d'ordres
    for (const t of payload.typesOrdres ?? []) {
      const safeId = sanitizeDocIdSegment(t.id, 60);
      const tRef = doc(db, 'parametres', uid, 'types_ordres', safeId);
      const tSnap = await getDoc(tRef);
      if (!tSnap.exists()) {
        await setDoc(tRef, {
          ownerId: uid,
          code: String(t.code).toUpperCase().slice(0, SCHEMA_LIMITS.ordreTypeCodeMax),
          libelle: String(t.libelle).slice(0, SCHEMA_LIMITS.ordreTypeLibelleMax),
          actif: Boolean(t.actif),
          estSysteme: false,
          ordreAffichage: Math.max(0, Math.min(999, Math.trunc(Number(t.ordreAffichage ?? 50)))),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        typesRestaures += 1;
      }
    }

    // 3. Marchés (map old ID -> new deterministic owner ID)
    const marcheIdMap = new Map<string, string>();
    for (const m of payload.marches) {
      const annee = Math.trunc(Number(m.annee));
      const numeroBase = String(m.numeroBase || parseMarcheNumero(m.numero).numeroBase).slice(
        0,
        SCHEMA_LIMITS.marcheNumeroBaseMax,
      );
      const newMarcheId = buildMarcheDocId(uid, numeroBase, annee);
      marcheIdMap.set(m.id, newMarcheId);

      const mRef = doc(db, 'marches', newMarcheId);
      const mSnap = await getDoc(mRef);
      if (!mSnap.exists()) {
        await setDoc(mRef, {
          ownerId: uid,
          numero: String(m.numero).slice(0, SCHEMA_LIMITS.marcheNumeroMax),
          numeroBase,
          intitule: String(m.intitule).slice(0, SCHEMA_LIMITS.marcheIntituleMax),
          titulaire: String(m.titulaire).slice(0, SCHEMA_LIMITS.marcheTitulaireMax),
          typeMarche: m.typeMarche === 'Cadre' ? 'Cadre' : 'Simple',
          delaiExecution: String(m.delaiExecution).slice(0, SCHEMA_LIMITS.marcheDelaiMax),
          annee,
          statut: 'Actif',
          nombreOrdres: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (m.statut === 'Archive') {
          await updateDoc(mRef, { statut: 'Archive', updatedAt: serverTimestamp() });
        }
        marchesRestaures += 1;
      }
    }

    // 4. Compteurs (ne jamais faire régresser un compteur existant)
    for (const c of payload.compteurs ?? []) {
      const mappedMarcheId = marcheIdMap.get(c.marcheId);
      if (!mappedMarcheId) continue;
      const annee = Math.trunc(Number(c.annee));
      const dernierNumero = Math.max(1, Math.trunc(Number(c.dernierNumero)));
      const cId = buildCompteurDocId(mappedMarcheId, annee);
      const cRef = doc(db, 'compteurs', cId);
      const cSnap = await getDoc(cRef);
      if (!cSnap.exists()) {
        await setDoc(cRef, {
          ownerId: uid,
          marcheId: mappedMarcheId,
          marcheNumero: String(c.marcheNumero).slice(0, SCHEMA_LIMITS.marcheNumeroMax),
          marcheNumeroBase: String(c.marcheNumeroBase).slice(0, SCHEMA_LIMITS.marcheNumeroBaseMax),
          annee,
          dernierNumero,
          updatedAt: serverTimestamp(),
        });
      } else if (dernierNumero > Number(cSnap.data().dernierNumero ?? 0)) {
        await updateDoc(cRef, {
          dernierNumero,
          updatedAt: serverTimestamp(),
        });
      }
    }

    // 5. Ordres de service (atomiquement avec garantie du compteur)
    for (const o of payload.ordresService) {
      const mappedMarcheId = marcheIdMap.get(o.marcheId);
      if (!mappedMarcheId) {
        ordresIgnores += 1;
        continue;
      }
      const annee = Math.trunc(Number(o.annee));
      const seq = Math.max(1, Math.trunc(Number(o.numeroSequence)));
      const ordreId = buildOrdreDocId(mappedMarcheId, annee, seq);
      const oRef = doc(db, 'ordres_service', ordreId);
      const cId = buildCompteurDocId(mappedMarcheId, annee);
      const cRef = doc(db, 'compteurs', cId);
      const mRef = doc(db, 'marches', mappedMarcheId);

      await runTransaction(db, async (tx) => {
        const oSnap = await tx.get(oRef);
        if (oSnap.exists()) {
          ordresIgnores += 1;
          return;
        }
        const mSnap = await tx.get(mRef);
        if (!mSnap.exists()) {
          ordresIgnores += 1;
          return;
        }
        const cSnap = await tx.get(cRef);
        if (!cSnap.exists()) {
          tx.set(cRef, {
            ownerId: uid,
            marcheId: mappedMarcheId,
            marcheNumero: String(o.marcheNumero).slice(0, SCHEMA_LIMITS.marcheNumeroMax),
            marcheNumeroBase: String(o.marcheNumeroBase).slice(0, SCHEMA_LIMITS.marcheNumeroBaseMax),
            annee,
            dernierNumero: seq,
            updatedAt: serverTimestamp(),
          });
        } else if (seq > Number(cSnap.data().dernierNumero ?? 0)) {
          tx.update(cRef, {
            dernierNumero: seq,
            updatedAt: serverTimestamp(),
          });
        }

        tx.set(oRef, {
          ownerId: uid,
          marcheId: mappedMarcheId,
          marcheNumero: String(o.marcheNumero).slice(0, SCHEMA_LIMITS.marcheNumeroMax),
          marcheNumeroBase: String(o.marcheNumeroBase).slice(0, SCHEMA_LIMITS.marcheNumeroBaseMax),
          marcheIntitule: String(o.marcheIntitule).slice(0, SCHEMA_LIMITS.marcheIntituleMax),
          numeroSequence: seq,
          numeroComplet: String(o.numeroComplet).slice(0, 80),
          typeCode: String(o.typeCode).toUpperCase().slice(0, SCHEMA_LIMITS.ordreTypeCodeMax),
          typeLibelle: String(o.typeLibelle).slice(0, SCHEMA_LIMITS.ordreTypeLibelleMax),
          dateOrdre: String(o.dateOrdre),
          annee,
          observation: String(o.observation ?? '').slice(0, SCHEMA_LIMITS.ordreObservationMax),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        tx.update(mRef, {
          nombreOrdres: Number(mSnap.data().nombreOrdres ?? 0) + 1,
          updatedAt: serverTimestamp(),
        });
        ordresRestaures += 1;
      });
    }

    return { marchesRestaures, ordresRestaures, ordresIgnores, typesRestaures };
  } catch (error) {
    if (error instanceof BusinessRuleError) throw error;
    handleFirestoreError(error, OperationType.WRITE, 'restore_backup');
  }
}
