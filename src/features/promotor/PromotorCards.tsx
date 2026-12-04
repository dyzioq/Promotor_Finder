import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import {
    promotorApi,
    type KartaZgloszeniaDto,
    type PromotorDto,
} from "../../api/promotorApi";

export default function PromotorCards() {
    const { user } = useAuth();
    const [cards, setCards] = useState<KartaZgloszeniaDto[]>([]);
    const [reviewers, setReviewers] = useState<string[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "DO_POPRAWY" | "ZATWIERDZONA">("ALL");
    const [expandedCardId, setExpandedCardId] = useState<number | null>(null);

    const [reviewerDrafts, setReviewerDrafts] = useState<Record<number, string>>({});
    const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});

    useEffect(() => {
        if (!user?.promotorId) {
            setError("Twoje konto nie jest powiązane z profilem promotora.");
            setLoading(false);
            return;
        }

        const promotorId = user.promotorId;
        Promise.all([
            promotorApi.getCards(promotorId),
            promotorApi.getAllPromotors(),
        ])
            .then(([cardsData, promotorsData]) => {
                setCards(cardsData);
                if (cardsData.length > 0) {
                    setExpandedCardId(cardsData[0].id);
                }
                const reviewerList = promotorsData
                    .filter((p: PromotorDto) => p.id !== promotorId)
                    .map((p: PromotorDto) => `${p.tytul} ${p.imie} ${p.nazwisko}`.trim());
                setReviewers(reviewerList.length > 0 ? reviewerList : ["Do wyznaczenia przez Dziekanat"]);
            })
            .catch((err) => setError(err instanceof Error ? err.message : "Błąd pobierania kart."))
            .finally(() => setLoading(false));
    }, [user?.promotorId]);

    const isPendingStatus = (status: string) => status === "ROBOCZA" || status === "ZLOZONA";

    const pendingCount = cards.filter((c) => isPendingStatus(c.status)).length;
    const revisionCount = cards.filter((c) => c.status === "DO_POPRAWY").length;
    const approvedCount = cards.filter((c) => c.status === "ZATWIERDZONA").length;

    const filteredCards = cards.filter((card) => {
        if (statusFilter === "ALL") return true;
        if (statusFilter === "PENDING") return isPendingStatus(card.status);
        return card.status === statusFilter;
    });

    const handleApprove = async (cardId: number) => {
        const selectedReviewer = reviewerDrafts[cardId] || reviewers[0] || "";
        try {
            const updated = await promotorApi.updateCardDecision(cardId, {
                status: "ZATWIERDZONA",
                recenzent: selectedReviewer,
                uwagiPromotora: null,
            });
            setCards((prev) => prev.map((c) => (c.id === cardId ? updated : c)));
        } catch (err) {
            alert(err instanceof Error ? err.message : "Nie udało się zatwierdzić karty.");
        }
    };

    const handleReturnForRevision = async (cardId: number) => {
        const comment = commentDrafts[cardId]?.trim();
        if (!comment) {
            alert("Wpisz uwagi dla studenta przed zwróceniem karty do poprawy.");
            return;
        }
        try {
            const updated = await promotorApi.updateCardDecision(cardId, {
                status: "DO_POPRAWY",
                uwagiPromotora: comment,
            });
            setCards((prev) => prev.map((c) => (c.id === cardId ? updated : c)));
        } catch (err) {
            alert(err instanceof Error ? err.message : "Nie udało się zwrócić karty.");
        }
    };

    const handleReopenCard = async (cardId: number) => {
        try {
            const updated = await promotorApi.updateCardDecision(cardId, {
                status: "ZLOZONA",
            });
            setCards((prev) => prev.map((c) => (c.id === cardId ? updated : c)));
        } catch (err) {
            alert(err instanceof Error ? err.message : "Nie udało się przywrócić karty.");
        }
    };

    const handleOpenPdf = async (cardId: number) => {
        try {
            const blob = await promotorApi.getCardPdfBlob(cardId);
            const url = URL.createObjectURL(blob);
            window.open(url, "_blank", "noopener,noreferrer");
        } catch (err) {
            alert(err instanceof Error ? err.message : "Nie udało się pobrać PDF.");
        }
    };

    if (loading) {
        return (
            <div className="text-center py-12 bg-white rounded-xl border border-slate-200">
                <p className="text-slate-500 text-sm">Ładowanie kart zgłoszeń...</p>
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
                    <h1 className="text-2xl font-bold text-slate-900">Karty Zgłoszeń Prac</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Weryfikuj treść kart zgłoszeń, wskazuj recenzentów i zatwierdzaj dokumenty do wydruku.
                    </p>
                </div>

                <div className="inline-flex items-center gap-2 self-start sm:self-center px-3.5 py-2 rounded-lg bg-blue-50 border border-blue-200 text-blue-900 text-sm font-medium">
                    <span>📄 Do weryfikacji:</span>
                    <strong className="text-base">{pendingCount}</strong>
                </div>
            </div>

            <div className="inline-flex flex-wrap bg-slate-200/70 p-1 rounded-lg text-xs font-medium">
                {(
                    [
                        { key: "ALL", label: `Wszystkie (${cards.length})` },
                        { key: "PENDING", label: `Do weryfikacji (${pendingCount})` },
                        { key: "DO_POPRAWY", label: `Do poprawy (${revisionCount})` },
                        { key: "ZATWIERDZONA", label: `Zatwierdzone (${approvedCount})` },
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
                {filteredCards.map((card) => {
                    const isExpanded = expandedCardId === card.id;
                    const isPending = isPendingStatus(card.status);

                    return (
                        <div
                            key={card.id}
                            className={`bg-white rounded-xl border shadow-xs overflow-hidden transition-all ${
                                isPending
                                    ? "border-slate-200 border-l-4 border-l-blue-500"
                                    : card.status === "ZATWIERDZONA"
                                      ? "border-slate-200 border-l-4 border-l-emerald-500"
                                      : "border-slate-200 border-l-4 border-l-amber-400"
                            }`}
                        >
                            <div
                                onClick={() => setExpandedCardId(isExpanded ? null : card.id)}
                                className="p-5 cursor-pointer hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                                <div className="space-y-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="text-xs font-mono text-slate-400">#{card.id}</span>
                                        <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700">
                                            {card.typPracy}
                                        </span>
                                        <span className="text-xs text-slate-500">{card.kierunek}</span>
                                    </div>
                                    <h3 className="text-base font-bold text-slate-900">{card.tytulPracy}</h3>
                                    <p className="text-xs text-slate-500">
                                        Autorzy: <strong className="text-slate-700">{card.autorzy}</strong> — Przesłano:{" "}
                                        {new Date(card.dataUtworzenia).toLocaleString("pl-PL")}
                                    </p>
                                </div>

                                <div className="flex items-center gap-3 shrink-0">
                                    {isPending && (
                                        <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
                                            ⏳ Do weryfikacji
                                        </span>
                                    )}
                                    {card.status === "DO_POPRAWY" && (
                                        <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-semibold">
                                            ✏️ Zwrócono do poprawy
                                        </span>
                                    )}
                                    {card.status === "ZATWIERDZONA" && (
                                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                                            ✅ Zatwierdzona
                                        </span>
                                    )}
                                    <span className="text-slate-400 text-sm">{isExpanded ? "▲" : "▼"}</span>
                                </div>
                            </div>

                            {isExpanded && (
                                <div className="px-6 pb-6 pt-4 border-t border-slate-100 space-y-5 bg-slate-50/40">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                        <div className="bg-white p-4 rounded-lg border border-slate-200/80 space-y-1">
                                            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                                Tytuł pracy
                                            </div>
                                            <p className="font-semibold text-slate-900">{card.tytulPracy}</p>
                                        </div>

                                        <div className="bg-white p-4 rounded-lg border border-slate-200/80 space-y-1">
                                            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                                                Autorzy i Promotor
                                            </div>
                                            <p className="text-slate-800 font-medium">{card.autorzy}</p>
                                            <p className="text-xs text-slate-500 pt-1">
                                                Promotor: {card.promotorNazwa}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="bg-white p-4 rounded-lg border border-slate-200/80 space-y-2 text-sm">
                                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                                            Cel i zakres pracy
                                        </span>
                                        <p className="text-slate-700 leading-relaxed">{card.zakresPracy}</p>
                                    </div>

                                    {isPending && (
                                        <div className="bg-white p-5 rounded-lg border border-slate-200 space-y-4">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                                    Proponowany recenzent (wymagany przy zatwierdzeniu)
                                                </label>
                                                <select
                                                    value={reviewerDrafts[card.id] ?? reviewers[0] ?? ""}
                                                    onChange={(e) =>
                                                        setReviewerDrafts((prev) => ({
                                                            ...prev,
                                                            [card.id]: e.target.value,
                                                        }))
                                                    }
                                                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                                >
                                                    {reviewers.map((rev) => (
                                                        <option key={rev} value={rev}>
                                                            {rev}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                                    Uwagi do poprawy (wymagane tylko przy zwrocie karty)
                                                </label>
                                                <textarea
                                                    rows={2}
                                                    placeholder="np. Doprecyzuj zakres pracy oraz harmonogram..."
                                                    value={commentDrafts[card.id] ?? ""}
                                                    onChange={(e) =>
                                                        setCommentDrafts((prev) => ({
                                                            ...prev,
                                                            [card.id]: e.target.value,
                                                        }))
                                                    }
                                                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                                />
                                            </div>

                                            <div className="flex flex-wrap gap-2.5 pt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => handleApprove(card.id)}
                                                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                                                >
                                                    ✅ Zatwierdź kartę i przypisz recenzenta
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleReturnForRevision(card.id)}
                                                    className="px-4 py-2 rounded-lg border border-amber-400 text-amber-800 hover:bg-amber-50 text-sm font-medium transition-colors cursor-pointer"
                                                >
                                                    ↩️ Zwróć do poprawy
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenPdf(card.id)}
                                                    className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium transition-colors cursor-pointer"
                                                >
                                                    📄 Podgląd PDF
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {card.status === "DO_POPRAWY" && (
                                        <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-sm">
                                            <div className="text-amber-900">
                                                <strong>Uwagi wysłane do studenta: </strong>
                                                {card.uwagiPromotora}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleReopenCard(card.id)}
                                                className="text-xs font-medium text-amber-900 underline cursor-pointer"
                                            >
                                                Przywróć do weryfikacji
                                            </button>
                                        </div>
                                    )}

                                    {card.status === "ZATWIERDZONA" && (
                                        <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-sm">
                                            <div className="text-emerald-900">
                                                <strong>Przypisany recenzent: </strong>
                                                {card.recenzent || "Nie wskazano"}
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenPdf(card.id)}
                                                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                                                >
                                                    🖨️ Pobierz PDF
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleReopenCard(card.id)}
                                                    className="text-xs text-slate-600 hover:text-slate-900 underline cursor-pointer"
                                                >
                                                    Cofnij zatwierdzenie
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}

                {filteredCards.length === 0 && (
                    <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
                        Brak kart zgłoszeń w wybranej kategorii.
                    </div>
                )}
            </div>
        </div>
    );
}