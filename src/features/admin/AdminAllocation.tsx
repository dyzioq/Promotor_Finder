import { useEffect, useState } from "react";
import { przydzialApi, type StanPrzydzialu, type TematPrzydzialu } from "../../api/przydzialApi";
import NieprzydzieleniStudenci from "./NieprzydzieleniStudenci";
import WolneMiejsca from "./WolneMiejsca";

type AllocationStatus = "pending" | "resolved" | "tie";

interface TopicApplicant {
    id: string;
    studentId: number;
    type: "group" | "student";
    name: string;
    members: string[];
    memberGpas: number[]; // Średnie wszystkich członków (do porównywania kolejnych par)
    averageGpa: number; // Średnia arytmetyczna członków
    submittedAt: string;
}

interface AllocationTopic extends TematPrzydzialu {
    applicants: TopicApplicant[];
    winnerId: string | null;
    tiedIds: string[];
    resolutionNote?: string;
    status: AllocationStatus;
}

interface Tie {
    tiedIds: string[];
    note: string;
}

function toAllocationTopic(temat: TematPrzydzialu, tie: Tie | undefined): AllocationTopic {
    const winnerId = temat.przydzieloneZgloszenieId;
    return {
        ...temat,
        applicants: temat.kandydaci.map((k) => ({
            id: String(k.zgloszenieId),
            studentId: k.studentId,
            type: k.grupa ? "group" : "student",
            name: k.nazwa,
            members: k.czlonkowie.map((c) => `${c.nazwa} (${c.srednia.toFixed(2)})`),
            memberGpas: k.czlonkowie.map((c) => c.srednia),
            averageGpa: k.srednia,
            submittedAt: k.data ? new Date(k.data).toLocaleString("pl-PL") : "—",
        })),
        winnerId: winnerId !== null ? String(winnerId) : null,
        tiedIds: winnerId === null && tie ? tie.tiedIds : [],
        resolutionNote: winnerId === null ? tie?.note : undefined,
        status: winnerId !== null ? "resolved" : tie ? "tie" : "pending",
    };
}

// Zwraca średnie członków posortowane malejąco
function getSortedGpas(applicant: TopicApplicant): number[] {
    return [...applicant.memberGpas].sort((a, b) => b - a);
}

// Sortowanie kandydatów w tabeli wg kolejnych par średnich
function compareApplicants(a: TopicApplicant, b: TopicApplicant): number {
    const gpasA = getSortedGpas(a);
    const gpasB = getSortedGpas(b);
    const comparablePairs = Math.min(gpasA.length, gpasB.length);

    for (let i = 0; i < comparablePairs; i++) {
        if (gpasB[i] !== gpasA[i]) {
            return gpasB[i] - gpasA[i];
        }
    }
    return 0;
}

// Algorytm rozstrzygania konkursu z dogrywką po kolejnych parach średnich
function resolveTopicAllocation(applicants: TopicApplicant[]): {
    winnerId: string | null;
    tiedIds: string[];
    resolutionNote: string;
} {
    if (applicants.length === 0) {
        return { winnerId: null, tiedIds: [], resolutionNote: "" };
    }

    if (applicants.length === 1) {
        return {
            winnerId: applicants[0].id,
            tiedIds: [],
            resolutionNote: "Jedyny kandydat na ten temat.",
        };
    }

    let contenders = [...applicants];
    let pairIndex = 0;

    while (contenders.length > 1) {
        // Zabezpieczenie: sprawdzamy maksymalnie tyle par, ile osób liczy najmniejsza z remisujących grup
        const maxComparablePairs = Math.min(...contenders.map((c) => c.memberGpas.length));

        if (pairIndex >= maxComparablePairs) {
            return {
                winnerId: null,
                tiedIds: contenders.map((c) => c.id),
                resolutionNote: `Remis po porównaniu ${maxComparablePairs} ${
                    maxComparablePairs === 1 ? "pary" : "par"
                } średnich — wymagana ręczna decyzja.`,
            };
        }

        const bestGpaInPair = Math.max(
            ...contenders.map((c) => getSortedGpas(c)[pairIndex])
        );

        contenders = contenders.filter(
            (c) => getSortedGpas(c)[pairIndex] === bestGpaInPair
        );

        if (contenders.length === 1) {
            const note =
                pairIndex === 0
                    ? `Wyłoniono na podstawie 1. najwyższej średniej (${bestGpaInPair.toFixed(2)}).`
                    : `Rozstrzygnięto automatycznie w ${pairIndex + 1}. parze średnich (${bestGpaInPair.toFixed(2)}).`;

            return {
                winnerId: contenders[0].id,
                tiedIds: [],
                resolutionNote: note,
            };
        }

        pairIndex++;
    }

    return { winnerId: null, tiedIds: [], resolutionNote: "" };
}

const DEGREE_LABEL: Record<string, string> = {
    "inż": "Inżynierska",
    lic: "Licencjacka",
    mgr: "Magisterska",
};

function errorText(err: unknown): string {
    return err instanceof Error ? err.message : "Nie udało się zapisać przydziału.";
}

export default function AdminAllocation() {
    const [stan, setStan] = useState<StanPrzydzialu | null>(null);
    const [ties, setTies] = useState<Record<number, Tie>>({});
    const [filter, setFilter] = useState<"all" | "contested" | AllocationStatus>("all");
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    useEffect(() => {
        przydzialApi
            .getStan()
            .then(setStan)
            .catch((err) => setFeedback({ type: "error", text: errorText(err) }));
    }, []);

    if (!stan) {
        return (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                {feedback ? feedback.text : "Ładowanie przydziału..."}
            </div>
        );
    }

    const topics = stan.tematy.map((t) => toAllocationTopic(t, ties[t.id]));

    const runAction = async (action: () => Promise<StanPrzydzialu>, successText: string) => {
        setBusy(true);
        setFeedback(null);
        try {
            setStan(await action());
            setFeedback({ type: "success", text: successText });
        } catch (err) {
            setFeedback({ type: "error", text: errorText(err) });
        } finally {
            setBusy(false);
        }
    };

    const handleRunAllocation = async () => {
        const open = topics.filter((t) => t.status !== "resolved" && t.applicants.length > 0);
        if (open.length === 0) {
            setFeedback({ type: "success", text: "Brak nierozstrzygniętych tematów z kandydatami." });
            return;
        }
        if (!confirm(`Rozstrzygnąć ${open.length} tematów i zapisać przydział?`)) return;

        setBusy(true);
        setFeedback(null);
        const newTies: Record<number, Tie> = {};
        const errors: string[] = [];
        let assigned = 0;

        for (const topic of open) {
            const result = resolveTopicAllocation(topic.applicants);
            const winner = topic.applicants.find((a) => a.id === result.winnerId);
            if (!winner) {
                newTies[topic.id] = { tiedIds: result.tiedIds, note: result.resolutionNote };
                continue;
            }
            try {
                setStan(await przydzialApi.przydziel(topic.id, winner.studentId));
                assigned++;
            } catch (err) {
                errors.push(`„${topic.tytul}”: ${errorText(err)}`);
            }
        }

        setTies(newTies);
        const summary = `Przydzielono: ${assigned}, remisy: ${Object.keys(newTies).length}, nieudane: ${errors.length}.`;
        setFeedback({
            type: errors.length > 0 ? "error" : "success",
            text: [summary, ...errors].join(" "),
        });
        setBusy(false);
    };

    const handleManualPick = (topic: AllocationTopic, applicant: TopicApplicant) => {
        if (
            topic.winnerId &&
            !confirm(`Temat jest już przydzielony. Zmienić przydział na: ${applicant.name}?`)
        ) {
            return;
        }
        runAction(
            () => przydzialApi.przydziel(topic.id, applicant.studentId),
            `Przydzielono temat „${topic.tytul}”: ${applicant.name}.`
        );
    };

    const handleWithdraw = (topic: AllocationTopic) => {
        if (!confirm(`Cofnąć przydział tematu „${topic.tytul}”?`)) return;
        runAction(
            () => przydzialApi.cofnij(Number(topic.winnerId)),
            `Cofnięto przydział tematu „${topic.tytul}”.`
        );
    };

    const resolvedCount = topics.filter((t) => t.status === "resolved").length;
    const tieCount = topics.filter((t) => t.status === "tie").length;
    const pendingCount = topics.filter((t) => t.status === "pending").length;

    const filteredTopics = topics.filter((t) => {
        if (filter === "all") return true;
        if (filter === "contested") return t.applicants.length > 1;
        return t.status === filter;
    });

    return (
        <div className="space-y-6">
            {/* Nagłówek i główne akcje */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Konkurs Średnich i Przydział Tematów</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Przy remisie system automatycznie porównuje kolejne pary średnich (do liczebności mniejszej grupy), a nierozstrzygnięte remisy zostawia do ręcznej decyzji.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 self-start md:self-center">
                    <button
                        type="button"
                        disabled={busy}
                        onClick={handleRunAllocation}
                        className="disabled:opacity-50 px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold transition-colors cursor-pointer shadow-xs"
                    >
                        🏆 Uruchom automatyczny przydział
                    </button>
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

            {/* Kafelki podsumowania */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="text-xs font-medium text-slate-500">Oczekujące na przydział</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1">{pendingCount}</div>
                    <div className="text-xs text-slate-500 mt-0.5">Spośród {topics.length} tematów</div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="text-xs font-medium text-slate-500">Rozstrzygnięte</div>
                    <div className="text-2xl font-bold text-emerald-600 mt-1">{resolvedCount}</div>
                    <div className="text-xs text-slate-500 mt-0.5">Przydzielony zwycięzca</div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="text-xs font-medium text-slate-500">Remisy do decyzji</div>
                    <div className={`text-2xl font-bold mt-1 ${tieCount > 0 ? "text-amber-600" : "text-slate-900"}`}>
                        {tieCount}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">Brak kolejnych par do porównania</div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="text-xs font-medium text-slate-500">Studenci bez przydziału</div>
                    <div className="text-2xl font-bold text-rose-600 mt-1">{stan.nieprzydzieleni.length}</div>
                    <div className="text-xs text-slate-500 mt-0.5">Do tury dodatkowej</div>
                </div>
            </div>

            {/* Filtry */}
            <div className="inline-flex flex-wrap bg-slate-200/70 p-1 rounded-lg text-xs font-medium">
                {(
                    [
                        { key: "all", label: `Wszystkie (${topics.length})` },
                        {
                            key: "contested",
                            label: `Sporne (${topics.filter((t) => t.applicants.length > 1).length})`,
                        },
                        { key: "tie", label: `Remisy (${tieCount})` },
                        { key: "resolved", label: `Rozstrzygnięte (${resolvedCount})` },
                    ] as const
                ).map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        onClick={() => setFilter(tab.key)}
                        className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                            filter === tab.key
                                ? "bg-white text-rose-700 shadow-xs"
                                : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Lista tematów z kandydatami */}
            <div className="space-y-4">
                {filteredTopics.map((topic) => {
                    const sortedApplicants = [...topic.applicants].sort(compareApplicants);

                    return (
                        <div
                            key={topic.id}
                            className={`bg-white rounded-xl border shadow-xs overflow-hidden ${
                                topic.status === "tie"
                                    ? "border-amber-300 border-l-4 border-l-amber-500"
                                    : topic.status === "resolved"
                                        ? "border-slate-200 border-l-4 border-l-emerald-500"
                                        : "border-slate-200"
                            }`}
                        >
                            {/* Nagłówek tematu */}
                            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            topic.stopien === "mgr"
                                ? "bg-purple-50 text-purple-700"
                                : "bg-blue-50 text-blue-700"
                        }`}
                    >
                      {DEGREE_LABEL[topic.stopien] ?? topic.stopien}
                    </span>
                                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-medium">
                      {topic.grupowy ? `👥 Grupowa (${topic.minOsob}–${topic.maxOsob} os.)` : "👤 Indywidualna"}
                    </span>
                                        <span className="text-xs text-slate-500">
                      Chętnych: <strong>{topic.applicants.length}</strong>
                    </span>
                                    </div>
                                    <h3 className="text-base font-bold text-slate-900">{topic.tytul}</h3>
                                    <p className="text-xs text-slate-500 mt-0.5">Promotor: {topic.promotor}</p>
                                </div>

                                <div>
                                    {topic.status === "pending" && (
                                        <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                      ⏳ Oczekuje na przydział
                    </span>
                                    )}
                                    {topic.status === "resolved" && (
                                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold">
                      ✅ Rozstrzygnięty
                    </span>
                                    )}
                                    {topic.status === "tie" && (
                                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold">
                      ⚠️ Remis – wymagana decyzja
                    </span>
                                    )}
                                </div>
                            </div>

                            {/* Informacja o sposobie rozstrzygnięcia / dogrywki */}
                            {topic.resolutionNote && (
                                <div
                                    className={`px-6 py-2.5 text-xs font-medium border-b ${
                                        topic.status === "tie"
                                            ? "bg-amber-50 text-amber-900 border-amber-100"
                                            : "bg-emerald-50/70 text-emerald-800 border-emerald-100"
                                    }`}
                                >
                                    {topic.status === "tie" ? "⚖️ " : "ℹ️ "}
                                    {topic.resolutionNote}
                                </div>
                            )}

                            {/* Tabela kandydatów */}
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-sm">
                                    <thead>
                                    <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-slate-100">
                                        <th className="px-6 py-2.5 font-semibold">Kandydat / Skład</th>
                                        <th className="px-6 py-2.5 font-semibold">
                                            {topic.grupowy ? "Kolejne średnie (malejąco)" : "Średnia ocen"}
                                        </th>
                                        <th className="px-6 py-2.5 font-semibold">Data zgłoszenia</th>
                                        <th className="px-6 py-2.5 font-semibold text-right">Decyzja</th>
                                    </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                    {sortedApplicants.length === 0 && (
                                        <tr>
                                            <td colSpan={4} className="px-6 py-3.5 text-xs text-slate-500">
                                                Brak zgłoszeń na ten temat.
                                            </td>
                                        </tr>
                                    )}
                                    {sortedApplicants.map((app) => {
                                        const isWinner = topic.winnerId === app.id;
                                        const isLost = topic.status === "resolved" && !isWinner;
                                        const isTied = topic.status === "tie" && topic.tiedIds?.includes(app.id);
                                        const sortedGpas = getSortedGpas(app);

                                        return (
                                            <tr
                                                key={app.id}
                                                className={
                                                    isWinner
                                                        ? "bg-emerald-50/60"
                                                        : isTied
                                                            ? "bg-amber-50/50"
                                                            : isLost
                                                                ? "opacity-60"
                                                                : ""
                                                }
                                            >
                                                <td className="px-6 py-3.5">
                                                    <div className="font-semibold text-slate-900 flex items-center gap-2">
                                                        <span>{app.name}</span>
                                                        {isWinner && (
                                                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                                  🏆 Przyznano temat
                                </span>
                                                        )}
                                                        {isLost && (
                                                            <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[11px] font-medium">
                                  Tura dodatkowa
                                </span>
                                                        )}
                                                    </div>
                                                    {app.type === "group" && (
                                                        <div className="text-xs text-slate-500 mt-0.5">
                                                            {app.members.join(" • ")}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-6 py-3.5">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        {sortedGpas.map((gpa, idx) => (
                                                            <span
                                                                key={idx}
                                                                className={`px-2 py-0.5 rounded text-xs font-semibold ${
                                                                    idx === 0
                                                                        ? "bg-slate-900 text-white"
                                                                        : "bg-slate-100 text-slate-700"
                                                                }`}
                                                            >
                                  {gpa.toFixed(2)}
                                </span>
                                                        ))}
                                                        {app.type === "group" && (
                                                            <span className="text-xs text-slate-500">
                                                                śr. grupy {app.averageGpa.toFixed(2)}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-6 py-3.5 text-xs text-slate-500">{app.submittedAt}</td>
                                                <td className="px-6 py-3.5 text-right">
                                                    {!isWinner ? (
                                                        <button
                                                            type="button"
                                                            disabled={busy}
                                                            onClick={() => handleManualPick(topic, app)}
                                                            className={`disabled:opacity-50 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                                                isTied
                                                                    ? "bg-amber-500 hover:bg-amber-600 text-white"
                                                                    : "border border-slate-300 text-slate-700 hover:bg-slate-100"
                                                            }`}
                                                        >
                                                            Przyznaj ręcznie
                                                        </button>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            disabled={busy}
                                                            onClick={() => handleWithdraw(topic)}
                                                            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-rose-300 text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer"
                                                        >
                                                            Cofnij przydział
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    );
                })}

                {filteredTopics.length === 0 && (
                    <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
                        Brak tematów spełniających wybrane kryterium.
                    </div>
                )}
            </div>

            <NieprzydzieleniStudenci
                stan={stan}
                busy={busy}
                onAssign={(temat, student) =>
                    runAction(
                        () => przydzialApi.przydziel(temat.id, student.id),
                        `Przydzielono temat „${temat.tytul}”: ${
                            temat.grupowy && student.grupa ? student.grupa : student.nazwa
                        }.`
                    )
                }
            />

            <WolneMiejsca miejsca={stan.miejsca} />
        </div>
    );
}
