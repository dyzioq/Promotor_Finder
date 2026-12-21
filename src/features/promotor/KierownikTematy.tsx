import { useCallback, useEffect, useState } from "react";
import { formatPromoterName } from "../../api/adminApi";
import { ApiError } from "../../api/client";
import { harmonogramApi } from "../../api/harmonogramApi";
import type { StatusTematu, TematWeryfikacja } from "../../api/harmonogramApi";
import { recenzentApi } from "../../api/recenzentApi";
import { useAuth } from "../auth/AuthContext";
import RecenzentSelect from "../recenzent/RecenzentSelect";

const STATUS_BADGE: Record<StatusTematu, string> = {
    OCZEKUJE: "bg-amber-100 text-amber-800 border-amber-200",
    ZATWIERDZONY: "bg-emerald-100 text-emerald-800 border-emerald-200",
    DO_POPRAWY: "bg-rose-100 text-rose-800 border-rose-200",
};

const STATUS_LABEL: Record<StatusTematu, string> = {
    OCZEKUJE: "Oczekuje na weryfikację",
    ZATWIERDZONY: "Zatwierdzony",
    DO_POPRAWY: "Do poprawy",
};

export default function KierownikTematy() {
    const { user } = useAuth();
    const isAdmin = user?.rola === "ADMIN";

    const [tematy, setTematy] = useState<TematWeryfikacja[]>([]);
    const [katedraFilter, setKatedraFilter] = useState(isAdmin ? "RMS1" : "");
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [komentarze, setKomentarze] = useState<Record<number, string>>({});
    const [loading, setLoading] = useState(true);
    const [busyId, setBusyId] = useState<number | null>(null);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    const loadTematy = useCallback(async () => {
        setLoading(true);
        try {
            const list = await harmonogramApi.getTematyKatedry(
                isAdmin ? katedraFilter || undefined : undefined
            );
            setTematy(list);
        } catch (err) {
            setFeedback({
                type: "error",
                text: err instanceof ApiError ? err.message : "Nie udało się pobrać tematów katedry.",
            });
        } finally {
            setLoading(false);
        }
    }, [isAdmin, katedraFilter]);

    useEffect(() => {
        loadTematy();
    }, [loadTematy]);

    const handleDecyzja = async (temat: TematWeryfikacja, status: StatusTematu) => {
        const komentarz = (komentarze[temat.id] ?? temat.komentarzKierownika ?? "").trim();
        if (status === "DO_POPRAWY" && !komentarz) {
            setFeedback({
                type: "error",
                text: "Wpisz komentarz z uwagami przed odesłaniem tematu do poprawy.",
            });
            return;
        }

        setBusyId(temat.id);
        setFeedback(null);
        try {
            await harmonogramApi.ocenTemat(temat.id, status, komentarz);
            setFeedback({
                type: "success",
                text:
                    status === "ZATWIERDZONY"
                        ? `Zatwierdzono temat „${temat.tytul}”.`
                        : `Odesłano temat „${temat.tytul}” do poprawy.`,
            });
            await loadTematy();
        } catch (err) {
            setFeedback({
                type: "error",
                text: err instanceof ApiError ? err.message : "Błąd zapisu decyzji.",
            });
        } finally {
            setBusyId(null);
        }
    };

    const handleRecenzent = async (tematId: number, recenzentId: number | null) => {
        const updated = await recenzentApi.ustawDlaTematu(tematId, recenzentId);
        setTematy((prev) =>
            prev.map((t) => (t.id === tematId ? { ...t, recenzent: updated.recenzent } : t))
        );
    };

    const filtered = tematy.filter(
        (t) => statusFilter === "all" || t.statusWeryfikacji === statusFilter
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        Weryfikacja tematów {user?.katedra ? `(${user.katedra})` : ""}
                    </h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Etap 1.5 — przegląd, zatwierdzanie oraz odsyłanie tematów do poprawy.
                    </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                    {isAdmin && (
                        <select
                            value={katedraFilter}
                            onChange={(e) => setKatedraFilter(e.target.value)}
                            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                        >
                            <option value="">Wszystkie katedry</option>
                            <option value="RMS1">RMS1</option>
                            <option value="RMS2">RMS2</option>
                            <option value="RMS3">RMS3</option>
                        </select>
                    )}
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    >
                        <option value="all">Wszystkie statusy ({tematy.length})</option>
                        <option value="OCZEKUJE">
                            Oczekujące ({tematy.filter((t) => t.statusWeryfikacji === "OCZEKUJE").length})
                        </option>
                        <option value="DO_POPRAWY">
                            Do poprawy ({tematy.filter((t) => t.statusWeryfikacji === "DO_POPRAWY").length})
                        </option>
                        <option value="ZATWIERDZONY">
                            Zatwierdzone ({tematy.filter((t) => t.statusWeryfikacji === "ZATWIERDZONY").length})
                        </option>
                    </select>
                </div>
            </div>

            {feedback && (
                <div
                    className={`p-3.5 rounded-xl border text-sm ${
                        feedback.type === "success"
                            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                            : "bg-rose-50 border-rose-200 text-rose-800"
                    }`}
                >
                    {feedback.text}
                </div>
            )}

            {loading ? (
                <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                    Ładowanie tematów...
                </div>
            ) : filtered.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                    Brak tematów w wybranej katedrze / statusie.
                </div>
            ) : (
                <div className="space-y-4">
                    {filtered.map((t) => (
                        <div
                            key={t.id}
                            className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">{t.tytul}</h3>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        {formatPromoterName(t.promotor)} · {t.promotor.katedra} ·{" "}
                                        <strong>{t.kierunek}</strong> ({t.stopien}) ·{" "}
                                        {t.grupowy ? `grupowy (${t.minOsob}–${t.maxOsob} os.)` : "indywidualny"}
                                    </p>
                                </div>
                                <span
                                    className={`px-2.5 py-1 rounded-full border text-xs font-semibold ${
                                        STATUS_BADGE[t.statusWeryfikacji]
                                    }`}
                                >
                                    {STATUS_LABEL[t.statusWeryfikacji]}
                                </span>
                            </div>

                            {t.opis && <p className="text-sm text-slate-700 leading-relaxed">{t.opis}</p>}

                            {t.statusWeryfikacji === "ZATWIERDZONY" && (
                                <div className="max-w-xl">
                                    <RecenzentSelect
                                        promotorId={t.promotor.id}
                                        stopien={t.stopien}
                                        recenzentId={t.recenzent?.id ?? null}
                                        onSave={(id) => handleRecenzent(t.id, id)}
                                    />
                                </div>
                            )}

                            <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                                <input
                                    type="text"
                                    placeholder="Komentarz dla promotora (wymagany przy odesłaniu do poprawy)..."
                                    value={komentarze[t.id] ?? t.komentarzKierownika ?? ""}
                                    onChange={(e) =>
                                        setKomentarze((prev) => ({ ...prev, [t.id]: e.target.value }))
                                    }
                                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <div className="flex gap-2 shrink-0">
                                    <button
                                        type="button"
                                        disabled={busyId === t.id}
                                        onClick={() => handleDecyzja(t, "ZATWIERDZONY")}
                                        className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                                    >
                                        ✓ Zatwierdź
                                    </button>
                                    <button
                                        type="button"
                                        disabled={busyId === t.id}
                                        onClick={() => handleDecyzja(t, "DO_POPRAWY")}
                                        className="px-3.5 py-2 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 disabled:opacity-50 text-xs font-semibold cursor-pointer"
                                    >
                                        ↩ Do poprawy
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}