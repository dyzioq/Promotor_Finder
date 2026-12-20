import { useEffect, useState } from "react";
import { ApiError } from "../../api/client";
import { harmonogramApi } from "../../api/harmonogramApi";
import type { EtapSystemu, HarmonogramDto } from "../../api/harmonogramApi";

export default function AdminHarmonogram() {
    const [data, setData] = useState<HarmonogramDto | null>(null);
    const [etap, setEtap] = useState<EtapSystemu>("ETAP_1_TEMATY");
    const [dataOd, setDataOd] = useState("");
    const [dataDo, setDataDo] = useState("");
    const [komunikat, setKomunikat] = useState("");
    const [wymuszajEtapy, setWymuszajEtapy] = useState(true);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    useEffect(() => {
        harmonogramApi
            .getHarmonogram()
            .then((res) => {
                setData(res);
                setEtap(res.aktualnyEtap);
                setDataOd(res.dataOd ?? "");
                setDataDo(res.dataDo ?? "");
                setKomunikat(res.komunikat ?? "");
                setWymuszajEtapy(res.wymuszajEtapy);
            })
            .catch((err) =>
                setFeedback({
                    type: "error",
                    text: err instanceof ApiError ? err.message : "Nie udało się pobrać harmonogramu.",
                })
            )
            .finally(() => setLoading(false));
    }, []);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setFeedback(null);
        try {
            const updated = await harmonogramApi.updateHarmonogram({
                aktualnyEtap: etap,
                dataOd: dataOd || null,
                dataDo: dataDo || null,
                komunikat: komunikat.trim() || null,
                wymuszajEtapy,
            });
            setData(updated);
            window.dispatchEvent(new CustomEvent("harmonogram-updated", { detail: updated }));
            setFeedback({
                type: "success",
                text: `Zapisano harmonogram. Aktywny etap: ${updated.nazwaEtapu}.`,
            });
        } catch (err) {
            setFeedback({
                type: "error",
                text: err instanceof ApiError ? err.message : "Nie udało się zapisać harmonogramu.",
            });
        } finally {
            setSaving(false);
        }
    };

    const inputClass =
        "w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500";

    if (loading) {
        return (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                Ładowanie harmonogramu...
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-3xl">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Harmonogram i etapy procesu</h1>
                <p className="text-sm text-slate-500 mt-1">
                    Sterowanie aktywnym etapem wyboru prac dyplomowych oraz blokadami akcji w systemie.
                </p>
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

            <form
                onSubmit={handleSave}
                className="bg-white rounded-xl border border-slate-200 p-6 space-y-5 shadow-xs"
            >
                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Aktualny etap systemu
                    </label>
                    <select
                        value={etap}
                        onChange={(e) => setEtap(e.target.value as EtapSystemu)}
                        className={inputClass}
                    >
                        {(data?.dostepneEtapy ?? []).map((opt) => (
                            <option key={opt.kod} value={opt.kod}>
                                {opt.nazwa}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Data rozpoczęcia etapu (opcjonalnie)
                        </label>
                        <input
                            type="date"
                            value={dataOd}
                            onChange={(e) => setDataOd(e.target.value)}
                            className={inputClass}
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Data zakończenia etapu (opcjonalnie)
                        </label>
                        <input
                            type="date"
                            value={dataDo}
                            onChange={(e) => setDataDo(e.target.value)}
                            className={inputClass}
                        />
                    </div>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Komunikat dla użytkowników (opcjonalnie)
                    </label>
                    <textarea
                        rows={3}
                        placeholder="Np. Prosimy promotorów katedry RMS1 o zgłaszanie tematów do piątku 15:00..."
                        value={komunikat}
                        onChange={(e) => setKomunikat(e.target.value)}
                        className={inputClass}
                    />
                </div>

                <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
                    <input
                        type="checkbox"
                        checked={wymuszajEtapy}
                        onChange={(e) => setWymuszajEtapy(e.target.checked)}
                        className="mt-1"
                    />
                    <span>
                        <strong>Wymuszaj blokady etapów</strong> — blokuje dodawanie/edycję tematów i
                        weryfikację poza wyznaczonymi etapami (Admin ma dostęp zawsze).
                    </span>
                </label>

                <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-sm font-semibold cursor-pointer"
                >
                    {saving ? "Zapisywanie..." : "Zapisz ustawienia harmonogramu"}
                </button>
            </form>
        </div>
    );
}