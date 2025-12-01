import { useEffect, useState } from 'react';
import { format, startOfMonth, endOfMonth, subMonths, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  ShoppingCart,
  AlertTriangle,
  PlusCircle,
  Calendar,
  CreditCard,
  Euro,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, LineChart, Line, XAxis, YAxis, CartesianGrid, Legend } from 'recharts';

import type { Ausgaben, Budgets, Kategorien } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { APP_IDS } from '@/types/app';

// Farbpalette für Charts
const COLORS = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#6366f1', '#14b8a6'];

// Farbe für Kategorien basierend auf Living Apps Lookup
const KATEGORIE_FARBEN: Record<string, string> = {
  rot: '#ef4444',
  blau: '#3b82f6',
  gruen: '#10b981',
  gelb: '#f59e0b',
  orange: '#f97316',
  lila: '#8b5cf6',
  rosa: '#ec4899',
  grau: '#6b7280',
};

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Data States
  const [ausgaben, setAusgaben] = useState<Ausgaben[]>([]);
  const [budgets, setBudgets] = useState<Budgets[]>([]);
  const [kategorien, setKategorien] = useState<Kategorien[]>([]);

  // Dialog State
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    betrag: '',
    kategorieId: '',
    beschreibung: '',
    datum: format(new Date(), 'yyyy-MM-dd'),
    zahlungsort: '',
    zahlungsmethode: 'bargeld' as const,
    notizen: '',
  });

  // Load all data
  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      setError(null);

      const [ausgabenData, budgetsData, kategorienData] = await Promise.all([
        LivingAppsService.getAusgaben(),
        LivingAppsService.getBudgets(),
        LivingAppsService.getKategorien(),
      ]);

      setAusgaben(ausgabenData);
      setBudgets(budgetsData);
      setKategorien(kategorienData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Laden der Daten');
      console.error('Load error:', err);
    } finally {
      setLoading(false);
    }
  }

  // Helper: Get category name by record_id
  function getKategorieName(kategorieUrl: string | null | undefined): string {
    const kategorieId = extractRecordId(kategorieUrl);
    if (!kategorieId) return 'Unbekannt';
    const kategorie = kategorien.find(k => k.record_id === kategorieId);
    return kategorie?.fields.kategoriename || 'Unbekannt';
  }

  // Helper: Get category color
  function getKategorieColor(kategorieUrl: string | null | undefined): string {
    const kategorieId = extractRecordId(kategorieUrl);
    if (!kategorieId) return COLORS[0];
    const kategorie = kategorien.find(k => k.record_id === kategorieId);
    return kategorie?.fields.farbe ? KATEGORIE_FARBEN[kategorie.fields.farbe] : COLORS[0];
  }

  // KPI Calculations
  const currentMonth = new Date();
  const currentMonthStart = startOfMonth(currentMonth);
  const currentMonthEnd = endOfMonth(currentMonth);

  const ausgabenThisMonth = ausgaben.filter(a => {
    if (!a.fields.datum) return false;
    const datum = parseISO(a.fields.datum);
    return datum >= currentMonthStart && datum <= currentMonthEnd;
  });

  const totalAusgabenThisMonth = ausgabenThisMonth.reduce((sum, a) => sum + (a.fields.betrag || 0), 0);
  const anzahlAusgabenThisMonth = ausgabenThisMonth.length;

  const lastMonth = subMonths(currentMonth, 1);
  const lastMonthStart = startOfMonth(lastMonth);
  const lastMonthEnd = endOfMonth(lastMonth);

  const ausgabenLastMonth = ausgaben.filter(a => {
    if (!a.fields.datum) return false;
    const datum = parseISO(a.fields.datum);
    return datum >= lastMonthStart && datum <= lastMonthEnd;
  });

  const totalAusgabenLastMonth = ausgabenLastMonth.reduce((sum, a) => sum + (a.fields.betrag || 0), 0);

  const trend = totalAusgabenLastMonth > 0
    ? ((totalAusgabenThisMonth - totalAusgabenLastMonth) / totalAusgabenLastMonth * 100).toFixed(1)
    : '0';

  const highestAusgabe = ausgabenThisMonth.length > 0
    ? Math.max(...ausgabenThisMonth.map(a => a.fields.betrag || 0))
    : 0;

  // Budget Analysis
  const budgetsByKategorie: Record<string, { budget: number; ausgaben: number; kategorieName: string }> = {};

  budgets.forEach(b => {
    const kategorieId = extractRecordId(b.fields.kategorie);
    if (!kategorieId) return;

    // Check if budget is valid for current month
    const gueltigAb = b.fields.gueltig_ab ? parseISO(b.fields.gueltig_ab) : null;
    const gueltigBis = b.fields.gueltig_bis ? parseISO(b.fields.gueltig_bis) : null;

    const isValid = (!gueltigAb || gueltigAb <= currentMonthEnd) &&
                    (!gueltigBis || gueltigBis >= currentMonthStart);

    if (!isValid) return;

    const kategorieAusgaben = ausgabenThisMonth
      .filter(a => extractRecordId(a.fields.kategorie) === kategorieId)
      .reduce((sum, a) => sum + (a.fields.betrag || 0), 0);

    budgetsByKategorie[kategorieId] = {
      budget: b.fields.budgetbetrag || 0,
      ausgaben: kategorieAusgaben,
      kategorieName: getKategorieName(b.fields.kategorie),
    };
  });

  const totalBudget = Object.values(budgetsByKategorie).reduce((sum, b) => sum + b.budget, 0);
  const budgetExceeded = Object.values(budgetsByKategorie).some(b => b.ausgaben > b.budget);

  // Chart Data: Ausgaben nach Kategorie
  const ausgabenByKategorie: Record<string, number> = {};
  ausgabenThisMonth.forEach(a => {
    const kategorieId = extractRecordId(a.fields.kategorie);
    if (!kategorieId) return;
    const name = getKategorieName(a.fields.kategorie);
    ausgabenByKategorie[name] = (ausgabenByKategorie[name] || 0) + (a.fields.betrag || 0);
  });

  const pieData = Object.entries(ausgabenByKategorie).map(([name, value]) => ({
    name,
    value,
  }));

  // Chart Data: Ausgaben Trend (letzte 6 Monate)
  const trendData = [];
  for (let i = 5; i >= 0; i--) {
    const month = subMonths(currentMonth, i);
    const monthStart = startOfMonth(month);
    const monthEnd = endOfMonth(month);

    const monthAusgaben = ausgaben.filter(a => {
      if (!a.fields.datum) return false;
      const datum = parseISO(a.fields.datum);
      return datum >= monthStart && datum <= monthEnd;
    });

    const total = monthAusgaben.reduce((sum, a) => sum + (a.fields.betrag || 0), 0);

    trendData.push({
      monat: format(month, 'MMM yy', { locale: de }),
      ausgaben: total,
    });
  }

  // Latest Transactions
  const latestAusgaben = [...ausgabenThisMonth]
    .sort((a, b) => {
      const dateA = a.fields.datum ? new Date(a.fields.datum).getTime() : 0;
      const dateB = b.fields.datum ? new Date(b.fields.datum).getTime() : 0;
      return dateB - dateA;
    })
    .slice(0, 5);

  // Handle Form Submit
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!formData.betrag || !formData.kategorieId) {
      alert('Bitte Betrag und Kategorie ausfüllen');
      return;
    }

    try {
      setSaving(true);

      // Build datum in correct format (date/datetimeminute -> YYYY-MM-DDTHH:MM)
      const datum = formData.datum + 'T12:00';

      await LivingAppsService.createAusgabenEntry({
        betrag: parseFloat(formData.betrag),
        kategorie: createRecordUrl(APP_IDS.KATEGORIEN, formData.kategorieId),
        beschreibung: formData.beschreibung || undefined,
        datum,
        zahlungsort: formData.zahlungsort || undefined,
        zahlungsmethode: formData.zahlungsmethode,
        notizen: formData.notizen || undefined,
      });

      // Reset form
      setFormData({
        betrag: '',
        kategorieId: '',
        beschreibung: '',
        datum: format(new Date(), 'yyyy-MM-dd'),
        zahlungsort: '',
        zahlungsmethode: 'bargeld',
        notizen: '',
      });

      setDialogOpen(false);

      // Reload data
      await loadData();
    } catch (err) {
      alert('Fehler beim Speichern: ' + (err instanceof Error ? err.message : 'Unbekannter Fehler'));
      console.error('Save error:', err);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Lade Dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle className="text-red-600 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Fehler
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-slate-700 mb-4">{error}</p>
            <Button onClick={loadData} className="w-full">
              Erneut versuchen
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Finanzmanager</h1>
              <p className="text-sm text-slate-600 mt-1">
                {format(currentMonth, 'MMMM yyyy', { locale: de })}
              </p>
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button size="lg" className="gap-2">
                  <PlusCircle className="h-5 w-5" />
                  Neue Ausgabe
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Neue Ausgabe erfassen</DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="betrag">Betrag (EUR) *</Label>
                      <Input
                        id="betrag"
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={formData.betrag}
                        onChange={(e) => setFormData({ ...formData, betrag: e.target.value })}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="kategorie">Kategorie *</Label>
                      <Select
                        value={formData.kategorieId}
                        onValueChange={(value) => setFormData({ ...formData, kategorieId: value })}
                        required
                      >
                        <SelectTrigger id="kategorie">
                          <SelectValue placeholder="Kategorie wählen" />
                        </SelectTrigger>
                        <SelectContent>
                          {kategorien.map((k) => (
                            <SelectItem key={k.record_id} value={k.record_id}>
                              {k.fields.kategoriename || 'Unbenannt'}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="beschreibung">Wofür?</Label>
                    <Input
                      id="beschreibung"
                      placeholder="z.B. Einkauf bei Rewe"
                      value={formData.beschreibung}
                      onChange={(e) => setFormData({ ...formData, beschreibung: e.target.value })}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="datum">Datum</Label>
                      <Input
                        id="datum"
                        type="date"
                        value={formData.datum}
                        onChange={(e) => setFormData({ ...formData, datum: e.target.value })}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="zahlungsmethode">Zahlungsmethode</Label>
                      <Select
                        value={formData.zahlungsmethode}
                        onValueChange={(value: any) => setFormData({ ...formData, zahlungsmethode: value })}
                      >
                        <SelectTrigger id="zahlungsmethode">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="bargeld">Bargeld</SelectItem>
                          <SelectItem value="kreditkarte">Kreditkarte</SelectItem>
                          <SelectItem value="debitkarte">Debitkarte</SelectItem>
                          <SelectItem value="paypal">PayPal</SelectItem>
                          <SelectItem value="ueberweisung">Überweisung</SelectItem>
                          <SelectItem value="sonstige">Sonstige</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="zahlungsort">Zahlungsort</Label>
                    <Input
                      id="zahlungsort"
                      placeholder="z.B. Rewe, Amazon"
                      value={formData.zahlungsort}
                      onChange={(e) => setFormData({ ...formData, zahlungsort: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notizen">Notizen</Label>
                    <Textarea
                      id="notizen"
                      placeholder="Weitere Details..."
                      rows={3}
                      value={formData.notizen}
                      onChange={(e) => setFormData({ ...formData, notizen: e.target.value })}
                    />
                  </div>

                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                      Abbrechen
                    </Button>
                    <Button type="submit" disabled={saving}>
                      {saving ? 'Speichern...' : 'Speichern'}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {/* Total Ausgaben */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                Ausgaben diesen Monat
              </CardTitle>
              <Wallet className="h-4 w-4 text-slate-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">
                {totalAusgabenThisMonth.toFixed(2)} €
              </div>
              <div className="flex items-center gap-1 mt-1">
                {parseFloat(trend) > 0 ? (
                  <>
                    <TrendingUp className="h-4 w-4 text-red-500" />
                    <span className="text-sm text-red-600">+{trend}%</span>
                  </>
                ) : parseFloat(trend) < 0 ? (
                  <>
                    <TrendingDown className="h-4 w-4 text-green-500" />
                    <span className="text-sm text-green-600">{trend}%</span>
                  </>
                ) : (
                  <span className="text-sm text-slate-500">±0%</span>
                )}
                <span className="text-sm text-slate-500 ml-1">vs. Vormonat</span>
              </div>
            </CardContent>
          </Card>

          {/* Budget Status */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                Budget Status
              </CardTitle>
              <Euro className="h-4 w-4 text-slate-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">
                {totalBudget > 0 ? `${totalBudget.toFixed(2)} €` : 'Kein Budget'}
              </div>
              {totalBudget > 0 && (
                <div className="flex items-center gap-1 mt-1">
                  {budgetExceeded ? (
                    <>
                      <AlertTriangle className="h-4 w-4 text-red-500" />
                      <span className="text-sm text-red-600">Überschritten</span>
                    </>
                  ) : (
                    <span className="text-sm text-green-600">Im Rahmen</span>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Anzahl Transaktionen */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                Transaktionen
              </CardTitle>
              <ShoppingCart className="h-4 w-4 text-slate-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">
                {anzahlAusgabenThisMonth}
              </div>
              <p className="text-sm text-slate-500 mt-1">
                Ausgaben erfasst
              </p>
            </CardContent>
          </Card>

          {/* Highest Ausgabe */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-600">
                Größte Ausgabe
              </CardTitle>
              <CreditCard className="h-4 w-4 text-slate-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-slate-900">
                {highestAusgabe.toFixed(2)} €
              </div>
              <p className="text-sm text-slate-500 mt-1">
                Einzeltransaktion
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Budget Warnings */}
        {budgetExceeded && (
          <Card className="mb-8 border-red-200 bg-red-50">
            <CardHeader>
              <CardTitle className="text-red-700 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Budget-Warnung
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {Object.entries(budgetsByKategorie)
                  .filter(([_, data]) => data.ausgaben > data.budget)
                  .map(([kategorieId, data]) => (
                    <div key={kategorieId} className="flex items-center justify-between">
                      <span className="text-red-700 font-medium">{data.kategorieName}</span>
                      <span className="text-red-600">
                        {data.ausgaben.toFixed(2)} € / {data.budget.toFixed(2)} €
                        <span className="ml-2 text-sm">
                          (+{(data.ausgaben - data.budget).toFixed(2)} €)
                        </span>
                      </span>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Ausgaben nach Kategorie */}
          <Card>
            <CardHeader>
              <CardTitle>Ausgaben nach Kategorie</CardTitle>
              <CardDescription>Verteilung für {format(currentMonth, 'MMMM yyyy', { locale: de })}</CardDescription>
            </CardHeader>
            <CardContent>
              {pieData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {pieData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => `${value.toFixed(2)} €`} />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-slate-500">
                  Keine Ausgaben vorhanden
                </div>
              )}
            </CardContent>
          </Card>

          {/* Ausgaben Trend */}
          <Card>
            <CardHeader>
              <CardTitle>Ausgaben-Trend</CardTitle>
              <CardDescription>Letzte 6 Monate</CardDescription>
            </CardHeader>
            <CardContent>
              {trendData.some(d => d.ausgaben > 0) ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="monat" />
                    <YAxis />
                    <Tooltip formatter={(value: number) => `${value.toFixed(2)} €`} />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="ausgaben"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      name="Ausgaben"
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[300px] flex items-center justify-center text-slate-500">
                  Keine Daten verfügbar
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Budget Overview */}
        {Object.keys(budgetsByKategorie).length > 0 && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Budget-Übersicht</CardTitle>
              <CardDescription>{format(currentMonth, 'MMMM yyyy', { locale: de })}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {Object.entries(budgetsByKategorie).map(([kategorieId, data]) => {
                  const percentage = (data.ausgaben / data.budget) * 100;
                  const isExceeded = percentage > 100;

                  return (
                    <div key={kategorieId}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-slate-700">{data.kategorieName}</span>
                        <div className="flex items-center gap-2">
                          <span className={`text-sm ${isExceeded ? 'text-red-600' : 'text-slate-600'}`}>
                            {data.ausgaben.toFixed(2)} € / {data.budget.toFixed(2)} €
                          </span>
                          <Badge variant={isExceeded ? 'destructive' : 'default'}>
                            {percentage.toFixed(0)}%
                          </Badge>
                        </div>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full transition-all ${
                            isExceeded ? 'bg-red-500' : 'bg-green-500'
                          }`}
                          style={{ width: `${Math.min(percentage, 100)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Letzte Transaktionen */}
        <Card>
          <CardHeader>
            <CardTitle>Letzte Transaktionen</CardTitle>
            <CardDescription>Neueste Ausgaben in diesem Monat</CardDescription>
          </CardHeader>
          <CardContent>
            {latestAusgaben.length > 0 ? (
              <div className="space-y-4">
                {latestAusgaben.map((ausgabe) => (
                  <div
                    key={ausgabe.record_id}
                    className="flex items-center justify-between border-b border-slate-200 pb-4 last:border-0 last:pb-0"
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className="w-2 h-12 rounded"
                        style={{ backgroundColor: getKategorieColor(ausgabe.fields.kategorie) }}
                      />
                      <div>
                        <p className="font-medium text-slate-900">
                          {ausgabe.fields.beschreibung || 'Keine Beschreibung'}
                        </p>
                        <div className="flex items-center gap-3 mt-1 text-sm text-slate-500">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {ausgabe.fields.datum
                              ? format(parseISO(ausgabe.fields.datum), 'dd.MM.yyyy', { locale: de })
                              : 'Kein Datum'}
                          </span>
                          <span>{getKategorieName(ausgabe.fields.kategorie)}</span>
                          {ausgabe.fields.zahlungsort && (
                            <span>{ausgabe.fields.zahlungsort}</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-slate-900">
                        {(ausgabe.fields.betrag || 0).toFixed(2)} €
                      </p>
                      {ausgabe.fields.zahlungsmethode && (
                        <p className="text-sm text-slate-500 capitalize">
                          {ausgabe.fields.zahlungsmethode}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-slate-500">
                <ShoppingCart className="h-12 w-12 mx-auto mb-3 text-slate-300" />
                <p>Noch keine Ausgaben in diesem Monat</p>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => setDialogOpen(true)}
                >
                  Erste Ausgabe erfassen
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
