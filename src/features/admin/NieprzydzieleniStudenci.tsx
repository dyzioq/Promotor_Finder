import { useState } from "react";
import type { NieprzydzielonyStudent, StanPrzydzialu, TematPrzydzialu } from "../../api/przydzialApi";

interface Props {
    stan: StanPrzydzialu;
    busy: boolean;
    onAssign: (temat: TematPrzydzialu, student: NieprzydzielonyStudent) => void;
}

/** Studenci bez tematu z możliwością ręcznego przydziału wolnego tematu z ich kierunku i stopnia. */
export default function NieprzydzieleniStudenci({ stan, busy, onAssign }: Props) {
    const [wybrane, setWybrane] = useState<Record<number, number>>({});

    const maWolneMiejsce = (temat: TematPrzydzialu) => {
        const m = stan.miejsca.find((x) => x.promotorId === temat.promotorId);
        return m ? (temat.stopien === "mgr" ? m.mgrWolne : m.inzWolne) > 0 : false;
    };

    const dostepneTematy = (student: NieprzydzielonyStudent) =>
        stan.tematy.filter(
            (t) =>
                t.przydzieloneZgloszenieId === null &&
                t.stopien === student.stopien &&
                t.kierunek === student.kierunek &&
                maWolneMiejsce(t)
        );

    const handleAssign = (student: NieprzydzielonyStudent, temat: TematPrzydzialu) => {
        const osoby = temat.grupowy ? student.liczbaOsob : 1;
        const komu =
            temat.grupowy && student.grupa
                ? `całej grupie „${student.grupa}” (${osoby} os.)`
                : student.nazwa;
        const pozaLimitem = temat.grupowy && (osoby < temat.minOsob || osoby > temat.maxOsob);
        const uwaga = pozaLimitem
            ? `\n\nUwaga: temat jest przewidziany dla ${temat.minOsob}–${temat.maxOsob} osób.`
            : "";
        if (confirm(`Przydzielić temat „${temat.tytul}” ${komu}?${uwaga}`)) onAssign(temat, student);
    };

    return (
        <section className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <h2 className="px-6 py-4 border-b border-slate-200 text-base font-bold text-slate-900">
                Nieprzydzieleni studenci ({stan.nieprzydzieleni.length})
            </h2>
            {stan.nieprzydzieleni.length === 0 ? (
                <p className="px-6 py-5 text-sm text-slate-500">Wszyscy studenci mają przydzielony temat.</p>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead>
                            <tr className="bg-slate-50 text-slate-500 text-xs border-b border-slate-100">
                                <th className="px-6 py-2.5 font-semibold">Student</th>
                                <th className="px-6 py-2.5 font-semibold">Studia</th>
                                <th className="px-6 py-2.5 font-semibold">Średnia</th>
                                <th className="px-6 py-2.5 font-semibold">Przydziel temat</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {stan.nieprzydzieleni.map((s) => {
                                const tematy = dostepneTematy(s);
                                const wybrany = tematy.find((t) => t.id === wybrane[s.id]);
                                return (
                                    <tr key={s.id}>
                                        <td className="px-6 py-3">
                                            <div className="font-semibold text-slate-900">{s.nazwa}</div>
                                            <div className="text-xs text-slate-500">
                                                {s.email}
                                                {s.grupa && ` · grupa ${s.grupa} (${s.liczbaOsob} os.)`}
                                            </div>
                                        </td>
                                        <td className="px-6 py-3 text-xs text-slate-600">
                                            {s.kierunek}, {s.stopien}, {s.forma}
                                        </td>
                                        <td className="px-6 py-3 font-medium">{s.srednia.toFixed(2)}</td>
                                        <td className="px-6 py-3">
                                            {tematy.length === 0 ? (
                                                <span className="text-xs text-slate-500">
                                                    Brak wolnych tematów dla tych studiów
                                                </span>
                                            ) : (
                                                <div className="flex gap-2">
                                                    <select
                                                        aria-label={`Temat dla: ${s.nazwa}`}
                                                        value={wybrany?.id ?? ""}
                                                        onChange={(e) =>
                                                            setWybrane((prev) => ({
                                                                ...prev,
                                                                [s.id]: Number(e.target.value),
                                                            }))
                                                        }
                                                        className="w-72 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                                                    >
                                                        <option value="">— wybierz temat —</option>
                                                        {tematy.map((t) => (
                                                            <option key={t.id} value={t.id}>
                                                                {t.tytul} · {t.promotor}
                                                                {t.grupowy ? ` · ${t.minOsob}–${t.maxOsob} os.` : ""}
                                                            </option>
                                                        ))}
                                                    </select>
                                                    <button
                                                        type="button"
                                                        disabled={busy || !wybrany}
                                                        onClick={() => wybrany && handleAssign(s, wybrany)}
                                                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
                                                    >
                                                        Przydziel
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </section>
    );
}
