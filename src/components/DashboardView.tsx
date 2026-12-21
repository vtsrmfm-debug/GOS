import {
  ArrowRight,
  FilePlus2,
  FolderKanban,
  FolderPlus,
  ListOrdered,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Marche, NavSection, OrdreService, TypeOrdre } from '../types';
import { formatFrenchDate } from '../lib/numbering';

interface Props {
  marches: Marche[];
  ordres: OrdreService[];
  typesOrdres: TypeOrdre[];
  currentYear: number;
  nomOrganisme: string;
  onNavigate: (section: NavSection) => void;
  onConsultOrdre: (ordre: OrdreService) => void;
}

const CHART_COLORS = ['#1d4ed8', '#0f172a', '#0284c7', '#059669', '#d97706', '#64748b'];

export function DashboardView({
  marches,
  ordres,
  typesOrdres,
  currentYear,
  nomOrganisme,
  onNavigate,
  onConsultOrdre,
}: Props) {
  const totalMarches = marches.length;
  const totalOrdres = ordres.length;
  const marchesActifs = marches.filter((m) => m.statut === 'Actif').length;
  const ordresAnnee = ordres.filter((o) => o.annee === currentYear).length;

  // Répartition par catégorie
  const countsMap = new Map<string, { code: string; label: string; count: number }>();
  for (const t of typesOrdres) {
    if (t.actif || ordres.some((o) => o.typeCode === t.code)) {
      countsMap.set(t.code, { code: t.code, label: t.libelle, count: 0 });
    }
  }
  for (const o of ordres) {
    const existing = countsMap.get(o.typeCode);
    if (existing) {
      existing.count += 1;
    } else {
      countsMap.set(o.typeCode, { code: o.typeCode, label: o.typeLibelle, count: 1 });
    }
  }
  const chartData = Array.from(countsMap.values())
    .filter((item) => item.count > 0 || typesOrdres.some((t) => t.code === item.code && t.actif))
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));

  const derniersOrdres = ordres.slice(0, 8);

  return (
    <div className="space-y-8">
      {/* En-tête */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 tracking-tight">
            Tableau de bord
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {nomOrganisme} · Exercice en cours {currentYear}
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('nouveau-marche')}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
          >
            <FolderPlus className="w-4 h-4" />
            Nouveau marché
          </button>
          <button
            type="button"
            onClick={() => onNavigate('nouvel-ordre')}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-2"
          >
            <FilePlus2 className="w-4 h-4" />
            Créer un ordre
          </button>
        </div>
      </div>

      {/* Indicateurs clés */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-6">
          <p className="text-sm font-medium text-slate-600">Marchés enregistrés</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {totalMarches}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Tous exercices confondus
          </p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-slate-600">Ordres de service</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {totalOrdres}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Historique cumulé
          </p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-slate-600">Marchés actifs</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 tabular-nums">
            {marchesActifs}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            {totalMarches - marchesActifs} archivé(s)
          </p>
        </div>
        <div className="p-6">
          <p className="text-sm font-medium text-slate-600">Ordres en {currentYear}</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-blue-700 tabular-nums">
            {ordresAnnee}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Séquence annuelle active
          </p>
        </div>
      </div>

      {/* Raccourcis rapides */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('nouveau-marche')}
          className="group bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-5 text-left transition-colors flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between">
            <FolderPlus className="w-5 h-5 text-blue-700" />
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-700 transition-colors" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Enregistrer un marché</p>
            <p className="text-xs text-slate-500 mt-0.5">Ouvrir une nouvelle séquence</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('nouvel-ordre')}
          className="group bg-white border border-slate-200 hover:border-blue-300 rounded-xl p-5 text-left transition-colors flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between">
            <FilePlus2 className="w-5 h-5 text-blue-700" />
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-700 transition-colors" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Créer un ordre</p>
            <p className="text-xs text-slate-500 mt-0.5">Générer un numéro unique</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('historique-marches')}
          className="group bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 text-left transition-colors flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between">
            <FolderKanban className="w-5 h-5 text-slate-700" />
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 transition-colors" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Consulter les marchés</p>
            <p className="text-xs text-slate-500 mt-0.5">{totalMarches} dossier(s) répertorié(s)</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('historique-ordres')}
          className="group bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 text-left transition-colors flex flex-col justify-between gap-4"
        >
          <div className="flex items-center justify-between">
            <ListOrdered className="w-5 h-5 text-slate-700" />
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 transition-colors" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">Consulter les ordres</p>
            <p className="text-xs text-slate-500 mt-0.5">{totalOrdres} acte(s) archivé(s)</p>
          </div>
        </button>
      </div>

      {/* Graphique + Derniers ordres */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Répartition par catégorie */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="mb-5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Répartition des ordres par catégorie
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribution cumulée par type d'ordre de service
            </p>
          </div>

          {totalOrdres === 0 ? (
            <div className="flex-1 min-h-[240px] flex flex-col items-center justify-center text-center px-4">
              <p className="text-sm font-medium text-slate-700">Aucune donnée à afficher</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Créez votre premier ordre de service pour visualiser la répartition par catégorie.
              </p>
            </div>
          ) : (
            <div className="flex-1 min-h-[260px]">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="code"
                    width={58}
                    tick={{ fontSize: 12, fill: '#0f172a', fontFamily: 'IBM Plex Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) => [`${value} ordre(s)`, 'Volume']}
                    labelFormatter={(label) => {
                      const found = chartData.find((c) => c.code === label);
                      return found ? `${found.code} — ${found.label}` : String(label);
                    }}
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '12px',
                      boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                    }}
                  />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={26}>
                    {chartData.map((entry, idx) => (
                      <Cell key={entry.code} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Derniers ordres enregistrés */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Derniers ordres enregistrés
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Les 8 numéros les plus récents générés
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('historique-ordres')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              Tout voir
            </button>
          </div>

          {derniersOrdres.length === 0 ? (
            <div className="flex-1 min-h-[240px] flex flex-col items-center justify-center text-center px-6 py-10">
              <p className="text-sm font-medium text-slate-700">
                Aucun ordre de service enregistré
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                {totalMarches === 0
                  ? "Commencez par enregistrer un marché, puis générez votre premier ordre de service."
                  : "Sélectionnez un marché existant pour générer automatiquement un premier numéro d'ordre."}
              </p>
              <button
                type="button"
                onClick={() =>
                  onNavigate(totalMarches === 0 ? 'nouveau-marche' : 'nouvel-ordre')
                }
                className="mt-5 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors"
              >
                {totalMarches === 0 ? 'Enregistrer un marché' : 'Créer le premier ordre'}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70">
                    <th className="px-6 py-3 text-xs font-medium text-slate-600">N° Ordre</th>
                    <th className="px-4 py-3 text-xs font-medium text-slate-600">Marché</th>
                    <th className="px-4 py-3 text-xs font-medium text-slate-600">Type</th>
                    <th className="px-6 py-3 text-xs font-medium text-slate-600 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {derniersOrdres.map((o) => (
                    <tr
                      key={o.id}
                      onClick={() => onConsultOrdre(o)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="px-6 py-3 font-mono text-sm font-medium text-blue-700 whitespace-nowrap tabular-nums">
                        {o.numeroComplet}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-700 max-w-[240px] truncate">
                        <span className="font-mono text-xs text-slate-500 mr-1.5 tabular-nums">
                          {o.marcheNumero}
                        </span>
                        <span className="text-slate-400 mr-1.5">·</span>
                        <span>{o.marcheIntitule}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap">
                        <span className="font-mono font-medium text-slate-900">{o.typeCode}</span>
                        <span className="text-slate-400 mx-1.5">·</span>
                        <span className="text-slate-600">{o.typeLibelle}</span>
                      </td>
                      <td className="px-6 py-3 font-mono text-xs text-slate-600 text-right whitespace-nowrap tabular-nums">
                        {formatFrenchDate(o.dateOrdre)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
