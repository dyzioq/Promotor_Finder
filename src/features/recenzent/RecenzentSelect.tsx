import { useEffect, useState } from "react";
import { recenzentApi, type RecenzentDto } from "../../api/recenzentApi";

interface Props {
    promotorId: number;
    stopien: string;
    /** Zapisana propozycja (null = brak). */
    recenzentId: number | null;
    /** Zapisuje wybór; błąd z serwera zostanie pokazany pod listą. */
    onSave: (recenzentId: number | null) => Promise<void>;
}

/** Lista dozwolonych recenzentów z zapisem od razu po wyborze. */
export default function RecenzentSelect({ promotorId, stopien, recenzentId, onSave }: Props) {
    const [recenzenci, setRecenzenci] = useState<RecenzentDto[] | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        recenzentApi
            .getDostepni(promotorId, stopien)
            .then((list) => {
                if (!cancelled) setRecenzenci(list);
            })
            .catch(() => {
                if (!cancelled) setError("Nie udało się pobrać listy recenzentów.");
            });
        return () => {
            cancelled = true;
        };
    }, [promotorId, stopien]);

    const handleChange = async (value: string) => {
        setSaving(true);
        setError(null);
        try {
            await onSave(value ? Number(value) : null);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Nie udało się zapisać recenzenta.");
        } finally {
            setSaving(false);
        }
    };

    const wymagaSamodzielnego = stopien.toLowerCase().startsWith("m");

    return (
        <label className="block text-xs">
            <span className="block font-semibold text-slate-700 mb-1.5">
                Proponowany recenzent
                {wymagaSamodzielnego && (
                    <span className="font-normal text-slate-500">
                        {" "}
                        (praca mgr: tylko dr hab. / prof.)
                    </span>
                )}
            </span>
            <select
                value={recenzentId ?? ""}
                disabled={saving || recenzenci === null}
                onChange={(e) => handleChange(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm disabled:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
                <option value="">
                    {recenzenci === null && !error ? "Ładowanie..." : "— nie wskazano —"}
                </option>
                {recenzenci?.map((r) => (
                    <option key={r.id} value={r.id}>
                        {r.pelnaNazwa}
                        {r.katedra ? ` · ${r.katedra}` : ""}
                    </option>
                ))}
            </select>
            {error && <span className="block mt-1.5 text-rose-700">{error}</span>}
        </label>
    );
}
