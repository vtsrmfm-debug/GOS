import React, { useMemo, useState } from 'react';
import { CheckCircle2, FolderPlus } from 'lucide-react';
import { Marche, NavSection, SCHEMA_LIMITS, TypeMarche } from '../types';
import { formatOrdreNumero, parseMarcheNumero } from '../lib/numbering';

interface Props {
  formatNumerotation: string;
  currentYear: number;
  onCreateMarche: (input: {
    numero: string;
    intitule: string;
    titulaire: string;
    typeMarche: TypeMarche;
    delaiExecution: string;
    annee: number;
  }) => Promise<Marche>;
  onNavigate: (section: NavSection) => void;
}

export function MarcheFormView({
  formatNumerotation,
  currentYear,
  onCreateMarche,
  onNavigate,
}: Props) {
  const [numero, setNumero] = useState('');
  const [annee, setAnnee] = useState(String(currentYear));
  const [intitule, setIntitule] = useState('');
  const [titulaire, setTitulaire] = useState('');
  const [typeMarche, setTypeMarche] = useState<TypeMarche>('Simple');
  const [delaiExecution, setDelaiExecution] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastCreated, setLastCreated] = useState<Marche | null>(null);

  const parsed = useMemo(() => parseMarcheNumero(numero), [numero]);
  const effectiveYear = useMemo(() => {
    if (parsed.detectedYear) return parsed.detectedYear;
    const n = Number.parseInt(annee, 10);
    return Number.isFinite(n) ? n : currentYear;
  }, [parsed.detectedYear, annee, currentYear]);

  const handleNumeroChange = (val: string) => {
    setNumero(val);
    const p = parseMarcheNumero(val);
    if (p.detectedYear) {
      setAnnee(String(p.detectedYear));
    }
    if (error) setError(null);
  };

  const resetForm = () => {
    setNumero('');
    setAnnee(String(currentYear));
    setIntitule('');
    setTitulaire('');
    setTypeMarche('Simple');
    setDelaiExecution('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedYear = Number.parseInt(String(effectiveYear), 10);
    if (!numero.trim()) {
      setError('Veuillez saisir le numéro du marché.');
      return;
    }
    if (intitule.trim().length < SCHEMA_LIMITS.marcheIntituleMin) {
      setError("L'intitulé du marché doit contenir au moins 2 caractères.");
      return;
    }
    if (titulaire.trim().length < SCHEMA_LIMITS.marcheTitulaireMin) {
      setError('Veuillez renseigner le nom du titulaire (fournisseur ou entreprise).');
      return;
    }
    if (!delaiExecution.trim()) {
      setError("Veuillez renseigner le délai d'exécution.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await onCreateMarche({
        numero: numero.trim(),
        intitule: intitule.trim(),
        titulaire: titulaire.trim(),
        typeMarche,
        delaiExecution: delaiExecution.trim(),
        annee: parsedYear,
      });
      setLastCreated(created);
      resetForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'enregistrer le marché.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
          Enregistrement d'un marché
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Chaque marché enregistré dispose de sa propre séquence de numérotation d'ordres de service, remise à zéro chaque année.
        </p>
      </div>

      {lastCreated && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-emerald-900">
                Marché {lastCreated.numero} enregistré avec succès
              </p>
              <p className="text-xs text-emerald-800 mt-0.5">
                {lastCreated.intitule} · Titulaire : {lastCreated.titulaire} · Formulaire prêt pour un autre marché.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('nouvel-ordre')}
            className="text-xs font-medium text-emerald-900 underline hover:text-emerald-700 whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            Créer un ordre
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6"
      >
        {error && (
          <div
            role="alert"
            className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="sm:col-span-2">
            <label
              htmlFor="marche-numero"
              className="block text-sm font-medium text-slate-900 mb-1.5"
            >
              N° du marché <span className="text-red-700">*</span>
            </label>
            <input
              id="marche-numero"
              type="text"
              required
              maxLength={SCHEMA_LIMITS.marcheNumeroMax}
              value={numero}
              onChange={(e) => handleNumeroChange(e.target.value)}
              placeholder="Ex : 15/2026 ou M-042"
              className="w-full px-3.5 py-2.5 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div>
            <label
              htmlFor="marche-annee"
              className="block text-sm font-medium text-slate-900 mb-1.5"
            >
              Année du marché <span className="text-red-700">*</span>
            </label>
            <input
              id="marche-annee"
              type="number"
              required
              min={SCHEMA_LIMITS.yearMin}
              max={SCHEMA_LIMITS.yearMax}
              value={annee}
              onChange={(e) => setAnnee(e.target.value)}
              disabled={Boolean(parsed.detectedYear)}
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15 disabled:bg-slate-50 disabled:text-slate-600"
            />
          </div>
        </div>

        {numero.trim() && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span>
              Référence retenue : <strong className="font-mono text-slate-900">{parsed.numeroBase}</strong> · Année <strong className="font-mono text-slate-900">{effectiveYear}</strong>
            </span>
            <span>
              Modèle des futurs OS :{' '}
              <strong className="font-mono text-blue-700">
                {formatOrdreNumero(formatNumerotation, 1, parsed.numeroBase, effectiveYear)}
              </strong>
            </span>
          </div>
        )}

        <div>
          <label
            htmlFor="marche-intitule"
            className="block text-sm font-medium text-slate-900 mb-1.5"
          >
            Intitulé du marché <span className="text-red-700">*</span>
          </label>
          <input
            id="marche-intitule"
            type="text"
            required
            maxLength={SCHEMA_LIMITS.marcheIntituleMax}
            value={intitule}
            onChange={(e) => setIntitule(e.target.value)}
            placeholder="Ex : Travaux de réhabilitation de la voirie communale"
            className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
          />
        </div>

        <div>
          <label
            htmlFor="marche-titulaire"
            className="block text-sm font-medium text-slate-900 mb-1.5"
          >
            Titulaire (fournisseur ou entreprise) <span className="text-red-700">*</span>
          </label>
          <input
            id="marche-titulaire"
            type="text"
            required
            maxLength={SCHEMA_LIMITS.marcheTitulaireMax}
            value={titulaire}
            onChange={(e) => setTitulaire(e.target.value)}
            placeholder="Ex : Entreprise Atlas Travaux SARL"
            className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <span className="block text-sm font-medium text-slate-900 mb-1.5">
              Type de marché <span className="text-red-700">*</span>
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              {(['Simple', 'Cadre'] as TypeMarche[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setTypeMarche(option)}
                  className={`py-2 px-3 text-sm font-medium rounded-md transition-colors ${
                    typeMarche === option
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="marche-delai"
              className="block text-sm font-medium text-slate-900 mb-1.5"
            >
              Délai d'exécution <span className="text-red-700">*</span>
            </label>
            <input
              id="marche-delai"
              type="text"
              required
              maxLength={SCHEMA_LIMITS.marcheDelaiMax}
              value={delaiExecution}
              onChange={(e) => setDelaiExecution(e.target.value)}
              placeholder="Ex : 12 mois, 90 jours"
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={resetForm}
            disabled={submitting}
            className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            Réinitialiser
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors disabled:opacity-60"
          >
            <FolderPlus className="w-4 h-4" />
            {submitting ? 'Enregistrement...' : 'ENREGISTRER'}
          </button>
        </div>
      </form>
    </div>
  );
}
