import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext"; 
import { promotorApi, type ProsbaDto } from "../../api/promotorApi";

const REQUEST_TYPE_META: Record<string, { label: string; badgeClass: string }> = {
    DODATKOWY_SLOT: {
        label: "💡 Propozycja tematu / dodatkowy slot",
        badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    },
    ZWIEKSZENIE_LIMITU: {
        label: "👥 Zwiększenie limitu",
        badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    },
    REALIZACJA_SOLO: {
        label: "👤 Zgoda na realizację solo",
        badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    },
};

export default function PromotorRequests() {
    const { user } = useAuth();
    const [requests, setRequests] = useState<ProsbaDto[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState<"ALL" | ProsbaDto["status"]>("ALL");
    const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});

    useEffect(() => {
        if (!user?.promotorId) {
            setError("Twoje konto nie jest powiązane z profilem promotora.");
            setLoading(false);
            return;
        }

        promotorApi
            .getRequests(user.promotorId)
            .then(setRequests)
            .catch((err) => setError(err instanceof Error ? err.message : "Błąd pobierania próśb."))
            .finally(() => setLoading(false));
    }, [user?.promotorId]);

    const pendingCount = requests.filter((r) => r.status === "OCZEKUJACA").length;
    const approvedCount = requests.filter((r) => r.status === "ZAAKCEPTOWANA").length;
    const rejectedCount = requests.filter((r) => r.status === "ODRZUCONA").length;

    const filteredRequests = requests.filter(
        (req) => statusFilter === "ALL" || req.status === statusFilter
    );

    const handleDecision = async (id: number, decision: "ZAAKCEPTOWANA" | "ODRZUCONA") => {
        const reply = replyDrafts[id]?.trim();

        if (decision === "ODRZUCONA" && !reply) {
            alert("Wpisz krótkie uzasadnienie przed odrzuceniem prośby studenta.");
            return;
        }

        const finalReply =
            reply ||
            (decision === "ZAAKCEPTOWANA"
                ? "Prośba została zaakceptowana."
                : "Prośba została odrzucona.");

        try {
            const updated = await promotorApi.updateRequestStatus(id, decision, finalReply);
            setRequests((prev) => prev.map((req) => (req.id === id ? updated : req)));
        } catch (err) {
            alert(err instanceof Error ? err.message : "Nie udało się zapisać decyzji.");
        }
    };

    const handleResetDecision = async (id: number) => {
        try {
            const updated = await promotorApi.updateRequestStatus(id, "OCZEKUJACA", null);
            setRequests((prev) => prev.map((req) => (req.id === id ? updated : req)));
        } catch (err) {
            alert(err instanceof Error ? err.message : "Nie udało się cofnąć decyzji.");
        }
    };

    if (loading) {
        return (
            <div className="text-center py-12 bg-white rounded-xl border border-slate-200">
                <p className="text-slate-500 text-sm">Ładowanie próśb studentów...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center py-12 bg-rose-50 rounded-xl border border-rose-200">
                <p className="text-rose-700 text-sm font-medium">{error}</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Prośby Studentów</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Rozpatruj wnioski o dodatkowe sloty, powiększenie limitów oraz realizację indywidualną.
                    </p>
                </div>

                <div className="inline-flex items-center gap-2 self-start sm:self-center px-3.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm font-medium">
                    <span>⏳ Oczekujące na decyzję:</span>
                    <strong className="text-base">{pendingCount}</strong>
                </div>
            </div>

            <div className="inline-flex flex-wrap bg-slate-200/70 p-1 rounded-lg text-xs font-medium">
                {(
                    [
                        { key: "ALL", label: `Wszystkie (${requests.length})` },
                        { key: "OCZEKUJACA", label: `Oczekujące (${pendingCount})` },
                        { key: "ZAAKCEPTOWANA", label: `Zaakceptowane (${approvedCount})` },
                        { key: "ODRZUCONA", label: `Odrzucone (${rejectedCount})` },
                    ] as const
                ).map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        onClick={() => setStatusFilter(tab.key)}
                        className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                            statusFilter === tab.key
                                ? "bg-white text-emerald-700 shadow-xs"
                                : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="space-y-4">
                {filteredRequests.map((req) => {
                    const typeMeta = REQUEST_TYPE_META[req.typ] ?? {
                        label: `📩 ${req.typ}`,
                        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
                    };
                    const isPending = req.status === "OCZEKUJACA";

                    return (
                        <div
                            key={req.id}
                            className={`bg-white rounded-xl border p-6 shadow-xs space-y-4 ${
                                isPending ? "border-slate-200 border-l-4 border-l-amber-400" : "border-slate-200"
                            }`}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${typeMeta.badgeClass}`}
                                >
                                    {typeMeta.label}
                                </span>

                                <div className="flex items-center gap-3 text-xs">
                                    <span className="text-slate-400">
                                        {new Date(req.dataUtworzenia).toLocaleString("pl-PL")}
                                    </span>
                                    {req.status === "OCZEKUJACA" && (
                                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 font-semibold">
                                            ⏳ Oczekuje
                                        </span>
                                    )}
                                    {req.status === "ZAAKCEPTOWANA" && (
                                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                                            ✅ Zaakceptowano
                                        </span>
                                    )}
                                    {req.status === "ODRZUCONA" && (
                                        <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 font-semibold">
                                            ❌ Odrzucono
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
                                <div>
                                    <span className="text-slate-500">ID studenta: </span>
                                    <strong className="text-slate-900">#{req.studentId}</strong>
                                </div>
                                {req.grupaId && (
                                    <div>
                                        <span className="text-slate-500">ID grupy: </span>
                                        <strong className="text-slate-900">#{req.grupaId}</strong>
                                    </div>
                                )}
                            </div>

                            <p className="text-sm text-slate-700 leading-relaxed bg-slate-50/60 p-4 rounded-lg border border-slate-100">
                                „{req.wiadomosc}”
                            </p>

                            {isPending ? (
                                <div className="pt-2 space-y-3">
                                    <textarea
                                        rows={2}
                                        placeholder="Opcjonalna odpowiedź / uzasadnienie dla studenta (wymagane przy odrzuceniu)..."
                                        value={replyDrafts[req.id] ?? ""}
                                        onChange={(e) =>
                                            setReplyDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                                        }
                                        className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                    />
                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={() => handleDecision(req.id, "ZAAKCEPTOWANA")}
                                            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                                        >
                                            ✅ Akceptuj prośbę
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDecision(req.id, "ODRZUCONA")}
                                            className="px-4 py-2 rounded-lg border border-rose-300 text-rose-600 hover:bg-rose-50 text-sm font-medium transition-colors cursor-pointer"
                                        >
                                            ✕ Odrzuć
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                                    <div className="text-slate-600">
                                        <span className="font-semibold text-slate-800">Twoja odpowiedź: </span>
                                        {req.odpowiedzPromotora || "Brak komentarza"}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleResetDecision(req.id)}
                                        className="text-slate-500 hover:text-slate-800 underline cursor-pointer"
                                    >
                                        Cofnij decyzję
                                    </button>
                                </div>
                            )}
                        </div>
                    );
                })}

                {filteredRequests.length === 0 && (
                    <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
                        Brak próśb studentów w wybranej kategorii.
                    </div>
                )}
            </div>
        </div>
    );
}