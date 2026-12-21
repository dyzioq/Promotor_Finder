import { useEffect, useState } from "react";
import {
    eksportApi,
    type FormatEksportu,
    type RaportId,
} from "../../api/eksportApi";
import { promotorApi } from "../../api/promotorApi";
import { useAuth } from "../auth/AuthContext";

const RAPORTY: { id: RaportId; plik: string; tytul: string; opis: string }[] = [
    {
        id: "tematy",
        plik: "przydzielone_tematy",
        tytul: "Przydzielone tematy",
        opis: "Tematy z zatwierdzoną kartą lub zaakceptowanym zgłoszeniem: promotor, autorzy, recenzent.",
    },
    {
        id: "grupy",
        plik: "sklady_grup",
        tytul: "Składy grup studenckich",
        opis: "Członkowie grup z rolą, kierunkiem i średnią oraz temat, na który grupa się zgłosiła.",
    },
    {
        id: "recenzenci",
        plik: "proponowani_recenzenci",
        tytul: "Proponowani recenzenci",
        opis: "Propozycje zapisane na kartach zgłoszeń i przy zatwierdzonych tematach.",
    },
    {
        id: "limity",
        plik: "limity",
        tytul: "Wykorzystanie limitów",
        opis: "Limity, miejsca wykorzystane i wolne dla każdego promotora (I i II stopień).",
    },
];

export default function Eksporty() {
    const { user } = useAuth();
    const isAdmin = user?.rola === "ADMIN";
    const [katedry, setKatedry] = useState<string[]>([]);
    const [katedra, setKatedra] = useState("");
    const [busy, setBusy] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!isAdmin) return;
        promotorApi
            .getAllPromotors()
            .then((list) => {
                const unikalne = new Set(
                    list.map((p) => p.katedra?.trim()).filter((k): k is string => Boolean(k))
                );
                setKatedry([...unikalne].sort((a, b) => a.localeCompare(b, "pl")));
            })
            .catch(() => setError("Nie udało się pobrać listy katedr."));
    }, [isAdmin]);

    const handleDownload = async (raport: (typeof RAPORTY)[number], format: FormatEksportu) => {
        setBusy(`${raport.id}-${format}`);
        setError(null);
        try {
            const blob = await eksportApi.pobierz(raport.id, format, isAdmin ? katedra : undefined);
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `${raport.plik}_${new Date().toLocaleDateString("sv-SE")}.${format}`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 10_000);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Nie udało się pobrać raportu.");
        } finally {
            setBusy(null);
        }
    };

    if (!isAdmin && !user?.kierownikKatedry) {
        return (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                Eksport zestawień jest dostępny dla Administratora i Kierownika Katedry.
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Eksport zestawień</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        {isAdmin
                            ? "Raporty dla wszystkich katedr lub wybranej katedry."
                            : `Raporty dla katedry: ${user?.katedra ?? "—"}.`}
                    </p>
                </div>

                {isAdmin && (
                    <label className="text-xs font-semibold text-slate-700">
                        <span className="block mb-1.5">Katedra</span>
                        <select
                            value={katedra}
                            onChange={(e) => setKatedra(e.target.value)}
                            className="max-w-sm px-3 py-2 rounded-lg border border-slate-300 text-sm font-normal bg-white"
                        >
                            <option value="">Wszystkie katedry</option>
                            {katedry.map((k) => (
                                <option key={k} value={k}>
                                    {k}
                                </option>
                            ))}
                        </select>
                    </label>
                )}
            </div>

            {error && (
                <div className="p-3.5 rounded-xl border text-sm bg-rose-50 border-rose-200 text-rose-800">
                    {error}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {RAPORTY.map((raport) => (
                    <div
                        key={raport.id}
                        className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
                    >
                        <div>
                            <h2 className="text-base font-bold text-slate-900">{raport.tytul}</h2>
                            <p className="text-sm text-slate-600 mt-1">{raport.opis}</p>
                        </div>
                        <div className="flex gap-2">
                            {(["xlsx", "csv"] as const).map((format) => (
                                <button
                                    key={format}
                                    type="button"
                                    disabled={busy !== null}
                                    onClick={() => handleDownload(raport, format)}
                                    aria-label={`Pobierz ${raport.tytul} (${format})`}
                                    className={`px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 cursor-pointer ${
                                        format === "xlsx"
                                            ? "bg-blue-600 hover:bg-blue-700 text-white"
                                            : "border border-slate-300 text-slate-700 hover:bg-slate-50"
                                    }`}
                                >
                                    {busy === `${raport.id}-${format}`
                                        ? "Pobieranie..."
                                        : format === "xlsx"
                                          ? "Pobierz Excel"
                                          : "Pobierz CSV"}
                                </button>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
