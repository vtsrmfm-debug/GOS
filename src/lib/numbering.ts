import { DEFAULT_FORMAT_NUMEROTATION } from '../types';

/**
 * Extracts the short market number and optional year from user input.
 * Example: "15/2026" -> { numero: "15/2026", numeroBase: "15", detectedYear: 2026 }
 * Example: "M-042"   -> { numero: "M-042",   numeroBase: "M-042", detectedYear: null }
 */
export function parseMarcheNumero(rawInput: string): {
  numero: string;
  numeroBase: string;
  detectedYear: number | null;
} {
  const cleaned = rawInput.trim().replace(/\s+/g, ' ');
  const yearSuffixMatch = cleaned.match(/^(.+?)\s*\/\s*(20\d{2}|2100)$/);
  if (yearSuffixMatch) {
    const base = yearSuffixMatch[1].trim();
    const yr = Number.parseInt(yearSuffixMatch[2], 10);
    if (base.length >= 1) {
      return {
        numero: `${base}/${yr}`,
        numeroBase: base,
        detectedYear: yr,
      };
    }
  }
  return {
    numero: cleaned,
    numeroBase: cleaned,
    detectedYear: null,
  };
}

/**
 * Produces a Firestore-safe document ID slug matching ^[a-zA-Z0-9_\-]+$.
 */
export function sanitizeDocIdSegment(value: string, maxLen = 48): string {
  const normalized = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  const safe = normalized || 'item';
  return safe.slice(0, maxLen);
}

/**
 * Builds deterministic market ID so duplicate (numeroBase, annee) per owner are prevented atomically.
 */
export function buildMarcheDocId(ownerId: string, numeroBase: string, annee: number): string {
  const ownerPrefix = sanitizeDocIdSegment(ownerId, 16);
  const slug = sanitizeDocIdSegment(numeroBase, 40);
  return `m_${ownerPrefix}_${slug}_${annee}`.slice(0, 128);
}

export function buildCompteurDocId(marcheId: string, annee: number): string {
  return `${marcheId}_${annee}`.slice(0, 128);
}

export function buildOrdreDocId(marcheId: string, annee: number, sequence: number): string {
  return `${marcheId}_${annee}_${sequence}`.slice(0, 128);
}

/**
 * Formats an order number using the configured template.
 * Default template: "D/{seq}/{marche}/{annee}" -> "D/1/15/2026"
 */
export function formatOrdreNumero(
  template: string,
  seq: number,
  marcheNumeroBase: string,
  annee: number,
): string {
  const tpl = template.trim() || DEFAULT_FORMAT_NUMEROTATION;
  return tpl
    .replaceAll('{seq}', String(seq))
    .replaceAll('{marche}', marcheNumeroBase.trim())
    .replaceAll('{annee}', String(annee));
}

export function extractYearFromDateString(dateStr: string): number {
  const match = dateStr.match(/^(\d{4})-\d{2}-\d{2}$/);
  if (!match) return new Date().getFullYear();
  return Number.parseInt(match[1], 10);
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatFrenchDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}
