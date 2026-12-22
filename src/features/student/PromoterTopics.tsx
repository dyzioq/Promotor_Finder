import { useCallback, useEffect, useState } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useStudent } from "./StudentContext";
import type { PromoterRequest } from "./StudentContext";
import { studentApi } from "../../api/studentApi";
import type { Promotor, Temat, RankingEntry } from "../../api/studentApi";
import { formatPromoterName } from "../../api/adminApi";
import { STOPIEN_INFO, toStopien } from "./stopnie";

export default function PromoterTopics() {
    const { promoterId } = useParams();
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();

    const {
        currentStudent,
        group,
        selectedTopicId,
        selectTopic,
        cancelTopicSelection,
        sendRequest,
        requests,
        enrollmentOpen,
    } = useStudent();

    const [promoter, setPromoter] = useState<Promotor | null>(null);
    const [topics, setTopics] = useState<Temat[]>([]);
    const [loading, setLoading] = useState(true);

    const [openRankingTopicId, setOpenRankingTopicId] = useState<number | null>(null);
    const [rankingList, setRankingList] = useState<RankingEntry[]>([]);

    const [requestFormTopicId, setRequestFormTopicId] = useState<number | "new" | null>(null);
    const [requestType, setRequestType] =
        useState<PromoterRequest["type"]>("increase_group_limit");
    const [requestMessage, setRequestMessage] = useState("");

    const studentDegree =
        toStopien(searchParams.get("degree")) ?? toStopien(currentStudent?.stopien) ?? "inż";
    const studentMajor = currentStudent?.kierunek;
    const id = Number(promoterId);

    const refreshTopics = useCallback(async () => {
        if (!id) return;
        const updatedTopics = await studentApi.getTopicsByPromoter(
            id,
            studentDegree,
            studentMajor
        );
        setTopics(updatedTopics);
    }, [id, studentDegree, studentMajor]);

    useEffect(() => {
        if (!id) {
            setLoading(false);
            return;
        }

        let isMounted = true;
        setLoading(true);

        Promise.all([
            studentApi.getPromoterById(id),
            studentApi.getTopicsByPromoter(id, studentDegree, studentMajor),
        ])
            .then(([promoterData, topicsData]) => {
                if (!isMounted) return;
                setPromoter(promoterData);
                setTopics(topicsData);
                setLoading(false);
            })
            .catch((err) => {
                console.error("Błąd pobierania danych promotora:", err);
                if (!isMounted) return;
                setPromoter(null);
                setTopics([]);
                setLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, [id, studentDegree, studentMajor]);

    const loadRanking = async (topicId: number) => {
        try {
            const list = await studentApi.getTopicRanking(topicId);
            setRankingList(list);
            setOpenRankingTopicId(topicId);
        } catch (err) {
            console.error("Błąd pobierania rankingu:", err);
        }
    };

    if (loading) {
        return (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
                <p className="text-slate-500 text-sm">Ładowanie danych promotora i tematów...</p>
            </div>
        );
    }

    if (!promoter) {
        return (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-4">
                <h2 className="text-xl font-bold text-slate-900">Nie znaleziono takiego promotora</h2>
                <button
                    onClick={() => navigate("/student")}
                    className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 cursor-pointer"
                >
                    ← Powrót do listy promotorów
                </button>
            </div>
        );
    }

    const formatGroupLimit = (topic: Temat) => {
        const hasMin = topic.minOsob > 0;
        const hasMax = topic.maxOsob > 0;
        if (hasMin && hasMax) return `${topic.minOsob}–${topic.maxOsob} os.`;
        if (hasMin) return `od ${topic.minOsob} os.`;
        if (hasMax) return `do ${topic.maxOsob} os.`;
        return "bez limitu";
    };

    const isTopicReservedForMe = (topic: Temat) =>
        topic.zarezerwowany &&
        Boolean(currentStudent?.email) &&
        topic.zarezerwowanyDlaEmail?.trim().toLowerCase() === currentStudent?.email.toLowerCase();

    const getEnrollmentStatus = (topic: Temat): { canEnroll: boolean; reason?: string } => {
        if (!enrollmentOpen) {
            return { canEnroll: false, reason: "Zapisy na tematy są możliwe wyłącznie w Etapie 2." };
        }

        if (topic.zarezerwowany && !isTopicReservedForMe(topic)) {
            return { canEnroll: false, reason: "Temat jest zarezerwowany dla innego studenta/grupy." };
        }

        if (topic.grupowy) {
            if (!group) {
                return { canEnroll: false, reason: "Ten temat wymaga utworzenia grupy projektowej." };
            }
            const currentMember = group.members.find((m) => m.id === currentStudent?.id);
            if (!currentMember?.isLeader) {
                return { canEnroll: false, reason: "Tylko lider może zapisać grupę na temat." };
            }
            if (!group.isLocked) {
                return {
                    canEnroll: false,
                    reason: "Najpierw zamknij i zatwierdź skład grupy w zakładce 'Moja Grupa Projektowa'.",
                };
            }
            const belowMin = topic.minOsob > 0 && group.members.length < topic.minOsob;
            const aboveMax = topic.maxOsob > 0 && group.members.length > topic.maxOsob;
            if (belowMin || aboveMax) {
                return {
                    canEnroll: false,
                    reason: `Liczba osób w grupie (${group.members.length}) nie mieści się w limicie (${formatGroupLimit(topic)}).`,
                };
            }
        }

        return { canEnroll: true };
    };

    const handleEnroll = async (topic: Temat) => {
        if (selectedTopicId && selectedTopicId !== topic.id) {
            const confirmed = confirm(
                "Masz już wybrany inny temat. Czy chcesz z niego zrezygnować i zapisać się na ten?"
            );
            if (!confirmed) return;
        }
        if (!(await selectTopic(topic.id))) return;
        await refreshTopics();
        if (openRankingTopicId === topic.id) {
            await loadRanking(topic.id);
        }
    };

    const handleCancelEnroll = async (topicId: number) => {
        await cancelTopicSelection();
        await refreshTopics();
        if (openRankingTopicId === topicId) {
            await loadRanking(topicId);
        }
    };

    const handleSendRequest = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!requestMessage.trim()) return;

        const sent = await sendRequest({
            promoterId: promoter.id,
            topicId: typeof requestFormTopicId === "number" ? requestFormTopicId : undefined,
            type: requestFormTopicId === "new" ? "new_topic_slot" : requestType,
            message: requestMessage,
        });

        if (!sent) return;

        alert("Wiadomość została wysłana do promotora.");
        setRequestMessage("");
        setRequestFormTopicId(null);
    };

    const promoterRequests = requests.filter((r) => r.promoterId === promoter.id);
    const promoterFullName = formatPromoterName(promoter);

    return (
        <div className="space-y-6">
            <button
                onClick={() => navigate("/student")}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-600 transition-colors cursor-pointer"
            >
                ← Powrót do listy promotorów
            </button>

            {/* Nagłówek promotora */}
            <header className="bg-white rounded-xl border border-slate-200 border-l-4 border-l-blue-600 p-6 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">{promoterFullName}</h1>
                    <p className="text-sm text-slate-600 mt-1">{promoter.katedra}</p>
                    <div className="flex flex-wrap items-center gap-2.5 mt-3 text-xs">
                        <span className="text-slate-500">📧 {promoter.email}</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium">
                            Studia: {STOPIEN_INFO[studentDegree].przelacznik}
                        </span>
                        {studentMajor && (
                            <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium">
                                Kierunek: {studentMajor}
                            </span>
                        )}
                    </div>
                </div>

                <button
                    onClick={() => {
                        setRequestFormTopicId("new");
                        setRequestType("new_topic_slot");
                    }}
                    className="self-start md:self-center px-4 py-2.5 rounded-lg border border-blue-600 text-blue-600 hover:bg-blue-50 text-sm font-medium transition-colors cursor-pointer"
                >
                    ✉️ Zaproponuj własny temat / poproś o slot
                </button>
            </header>

            {/* Formularz prośby o własny temat */}
            {requestFormTopicId === "new" && (
                <form
                    onSubmit={handleSendRequest}
                    className="bg-blue-50/70 border border-blue-200 rounded-xl p-5 space-y-3"
                >
                    <h3 className="text-base font-bold text-slate-900">
                        Prośba o zwiększenie limitu prac i propozycja tematu
                    </h3>
                    <textarea
                        rows={4}
                        placeholder="Opisz proponowany temat pracy oraz skład zespołu..."
                        value={requestMessage}
                        onChange={(e) => setRequestMessage(e.target.value)}
                        className="w-full p-3 rounded-lg border border-blue-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        required
                    />
                    <div className="flex gap-2">
                        <button
                            type="submit"
                            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
                        >
                            Wyślij wiadomość
                        </button>
                        <button
                            type="button"
                            onClick={() => setRequestFormTopicId(null)}
                            className="px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
                        >
                            Anuluj
                        </button>
                    </div>
                </form>
            )}

            {/* Lista tematów */}
            <div className="space-y-4">
                <h2 className="text-lg font-bold text-slate-900">Dostępne tematy ({topics.length})</h2>

                {topics.map((topic) => {
                    const isSelectedByMe = selectedTopicId === topic.id;
                    const isReservedForMe = isTopicReservedForMe(topic);
                    const { canEnroll, reason } = getEnrollmentStatus(topic);

                    return (
                        <div
                            key={topic.id}
                            className={`rounded-xl p-6 transition-all shadow-xs ${
                                isSelectedByMe
                                    ? "bg-emerald-50/40 border-2 border-emerald-500"
                                    : "bg-white border border-slate-200"
                            }`}
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <h3 className="text-lg font-bold text-slate-900">{topic.tytul}</h3>
                                <div className="flex flex-wrap items-center gap-2">
                                    {isSelectedByMe && (
                                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
                                            ✅ Twój wybór
                                        </span>
                                    )}
                                    {isReservedForMe && !isSelectedByMe && (
                                        <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-semibold">
                                            ⭐ Zarezerwowany dla Ciebie
                                        </span>
                                    )}
                                    {topic.kierunek && (
                                        <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-medium">
                                            {topic.kierunek}
                                        </span>
                                    )}
                                    <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium">
                                        {topic.grupowy
                                            ? `👥 Grupowa (${formatGroupLimit(topic)})`
                                            : "👤 Indywidualna"}
                                    </span>
                                </div>
                            </div>

                            <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">{topic.opis}</p>

                            <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                                <span>
                                    📊 Liczba chętnych:{" "}
                                    <strong className="text-slate-800">{topic.liczbaChetnych}</strong>
                                    {topic.liczbaChetnych > 1 && (
                                        <span className="ml-1.5 text-amber-700 font-medium">
                                            (konkurs średnich)
                                        </span>
                                    )}
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        openRankingTopicId === topic.id
                                            ? setOpenRankingTopicId(null)
                                            : loadRanking(topic.id)
                                    }
                                    className="text-blue-600 hover:underline font-medium cursor-pointer"
                                >
                                    {openRankingTopicId === topic.id
                                        ? "Ukryj ranking"
                                        : "Pokaż ranking średnich"}
                                </button>
                            </div>

                            {openRankingTopicId === topic.id && (
                                <div className="mt-3 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                                    <p className="font-semibold text-slate-700">
                                        Ranking zgłoszeń (wg średniej malejąco):
                                    </p>
                                    {rankingList.length === 0 ? (
                                        <p className="text-slate-500">Brak zapisanych zgłoszeń w bazie.</p>
                                    ) : (
                                        <ol className="list-decimal list-inside space-y-1">
                                            {rankingList.map((entry) => (
                                                <li
                                                    key={entry.id}
                                                    className={
                                                        entry.studentId === currentStudent?.id
                                                            ? "font-bold text-emerald-700"
                                                            : "text-slate-700"
                                                    }
                                                >
                                                    {entry.grupaId
                                                        ? `Grupa #${entry.grupaId}`
                                                        : `Student #${entry.studentId}`}{" "}
                                                    — średnia: <strong>{entry.srednia?.toFixed(2)}</strong>
                                                    {entry.studentId === currentStudent?.id && " (Ty)"}
                                                </li>
                                            ))}
                                        </ol>
                                    )}
                                </div>
                            )}

                            {!canEnroll && reason && (
                                <div className="mt-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex flex-wrap items-center gap-2">
                                    <span>⚠️ {reason}</span>
                                    {topic.grupowy && enrollmentOpen && (
                                        <button
                                            onClick={() => navigate("/student/group")}
                                            className="font-semibold text-blue-700 underline hover:text-blue-900 cursor-pointer"
                                        >
                                            Przejdź do grupy →
                                        </button>
                                    )}
                                </div>
                            )}

                            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap gap-2.5">
                                {isSelectedByMe ? (
                                    <button
                                        onClick={() => handleCancelEnroll(topic.id)}
                                        className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium transition-colors cursor-pointer"
                                    >
                                        Zrezygnuj z tematu
                                    </button>
                                ) : (
                                    <button
                                        disabled={!canEnroll}
                                        onClick={() => handleEnroll(topic)}
                                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                                            canEnroll
                                                ? "bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                                                : "bg-slate-200 text-slate-400 cursor-not-allowed"
                                        }`}
                                    >
                                        {topic.grupowy ? "Zapisz grupę na ten temat" : "Wybierz ten temat"}
                                    </button>
                                )}

                                {topic.grupowy && (
                                    <button
                                        onClick={() => {
                                            setRequestFormTopicId(topic.id);
                                            setRequestType("increase_group_limit");
                                        }}
                                        className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium transition-colors cursor-pointer"
                                    >
                                        ✉️ Zapytaj o zmianę limitu / pisanie solo
                                    </button>
                                )}
                            </div>

                            {/* Formularz prośby dotyczącej konkretnego tematu */}
                            {requestFormTopicId === topic.id && (
                                <form
                                    onSubmit={handleSendRequest}
                                    className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3"
                                >
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            Rodzaj prośby
                                        </label>
                                        <select
                                            value={requestType}
                                            onChange={(e) =>
                                                setRequestType(e.target.value as PromoterRequest["type"])
                                            }
                                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                                        >
                                            <option value="increase_group_limit">
                                                Prośba o zwiększenie limitu osób w grupie
                                            </option>
                                            <option value="solo_permission">
                                                Prośba o zgodę na realizację projektu solo
                                            </option>
                                        </select>
                                    </div>
                                    <textarea
                                        rows={3}
                                        placeholder="Wpisz uzasadnienie dla promotora..."
                                        value={requestMessage}
                                        onChange={(e) => setRequestMessage(e.target.value)}
                                        className="w-full p-3 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        required
                                    />
                                    <div className="flex gap-2">
                                        <button
                                            type="submit"
                                            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
                                        >
                                            Wyślij
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setRequestFormTopicId(null)}
                                            className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-sm cursor-pointer"
                                        >
                                            Anuluj
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    );
                })}

                {topics.length === 0 && (
                    <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
                        Ten promotor nie zgłosił żadnych tematów dla studiów{" "}
                        {STOPIEN_INFO[studentDegree].naStudiach}
                        {studentMajor ? ` na kierunku ${studentMajor}` : ""}.
                    </div>
                )}
            </div>

            {/* Historia wysłanych próśb */}
            {promoterRequests.length > 0 && (
                <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                    <h3 className="text-sm font-bold text-slate-900">Wysłane prośby do tego promotora</h3>
                    <ul className="divide-y divide-slate-100 text-sm">
                        {promoterRequests.map((req) => (
                            <li key={req.id} className="py-2.5 flex gap-3">
                                <span className="text-xs font-mono text-slate-400 shrink-0">
                                    {req.createdAt}
                                </span>
                                <span className="text-slate-700">{req.message}</span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}