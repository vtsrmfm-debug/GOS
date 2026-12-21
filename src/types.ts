export type TypeMarche = 'Simple' | 'Cadre';
export type StatutMarche = 'Actif' | 'Archive';

export type NavSection =
  | 'dashboard'
  | 'nouveau-marche'
  | 'nouvel-ordre'
  | 'historique-marches'
  | 'historique-ordres'
  | 'parametres';

export interface Marche {
  id: string;
  ownerId: string;
  numero: string;
  numeroBase: string;
  intitule: string;
  titulaire: string;
  typeMarche: TypeMarche;
  delaiExecution: string;
  annee: number;
  statut: StatutMarche;
  nombreOrdres: number;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface Compteur {
  id: string;
  ownerId: string;
  marcheId: string;
  marcheNumero: string;
  marcheNumeroBase: string;
  annee: number;
  dernierNumero: number;
  updatedAt: Date | null;
}

export interface OrdreService {
  id: string;
  ownerId: string;
  marcheId: string;
  marcheNumero: string;
  marcheNumeroBase: string;
  marcheIntitule: string;
  numeroSequence: number;
  numeroComplet: string;
  typeCode: string;
  typeLibelle: string;
  dateOrdre: string; // YYYY-MM-DD
  annee: number;
  observation: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface Parametres {
  ownerId: string;
  nomOrganisme: string;
  formatNumerotation: string;
  remiseAZeroAnnuelle: boolean;
  updatedAt: Date | null;
}

export interface TypeOrdre {
  id: string;
  ownerId: string;
  code: string;
  libelle: string;
  actif: boolean;
  estSysteme: boolean;
  ordreAffichage: number;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  parametres: {
    nomOrganisme: string;
    formatNumerotation: string;
    remiseAZeroAnnuelle: boolean;
  };
  typesOrdres: Array<{
    id: string;
    code: string;
    libelle: string;
    actif: boolean;
    estSysteme: boolean;
    ordreAffichage: number;
  }>;
  marches: Array<{
    id: string;
    numero: string;
    numeroBase: string;
    intitule: string;
    titulaire: string;
    typeMarche: TypeMarche;
    delaiExecution: string;
    annee: number;
    statut: StatutMarche;
    nombreOrdres: number;
  }>;
  compteurs: Array<{
    id: string;
    marcheId: string;
    marcheNumero: string;
    marcheNumeroBase: string;
    annee: number;
    dernierNumero: number;
  }>;
  ordresService: Array<{
    id: string;
    marcheId: string;
    marcheNumero: string;
    marcheNumeroBase: string;
    marcheIntitule: string;
    numeroSequence: number;
    numeroComplet: string;
    typeCode: string;
    typeLibelle: string;
    dateOrdre: string;
    annee: number;
    observation: string;
  }>;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

export const WORKSPACE_ID = 'workspace_principal';
export const DEFAULT_FORMAT_NUMEROTATION = 'D/{seq}/{marche}/{annee}';
export const DEFAULT_ORGANISME = 'Direction Générale des Marchés';

export const DEFAULT_TYPES_ORDRES: Array<{
  id: string;
  code: string;
  libelle: string;
  ordreAffichage: number;
}> = [
  { id: 'type_ocg', code: 'OCG', libelle: 'Ordre de commencement global', ordreAffichage: 1 },
  { id: 'type_ocp', code: 'OCP', libelle: 'Ordre de commencement partiel', ordreAffichage: 2 },
  { id: 'type_or', code: 'OR', libelle: 'Ordre de service', ordreAffichage: 3 },
  { id: 'type_oa', code: 'OA', libelle: "Ordre d'arrêt", ordreAffichage: 4 },
  { id: 'type_on', code: 'ON', libelle: 'Ordre de notification', ordreAffichage: 5 },
  { id: 'type_autre', code: 'AUTRE', libelle: 'Type personnalisé', ordreAffichage: 99 },
];

export const SCHEMA_LIMITS = {
  marcheNumeroMax: 40,
  marcheNumeroBaseMax: 30,
  marcheIntituleMin: 2,
  marcheIntituleMax: 200,
  marcheTitulaireMin: 2,
  marcheTitulaireMax: 150,
  marcheDelaiMax: 80,
  ordreTypeCodeMax: 20,
  ordreTypeLibelleMin: 2,
  ordreTypeLibelleMax: 120,
  ordreObservationMax: 500,
  nomOrganismeMin: 2,
  nomOrganismeMax: 150,
  formatNumerotationMin: 5,
  formatNumerotationMax: 60,
  yearMin: 2000,
  yearMax: 2100,
} as const;
