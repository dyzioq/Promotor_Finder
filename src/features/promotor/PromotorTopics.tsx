import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { formatPromoterName } from "../../api/adminApi";
import { harmonogramApi, type HarmonogramDto, type StatusTematu } from "../../api/harmonogramApi";
import {
    promotorApi,
    type PromotorDto,
    type StopienTematu,
    type TematDto,
} from "../../api/promotorApi";
import { recenzentApi } from "../../api/recenzentApi";
import RecenzentSelect from "../recenzent/RecenzentSelect";

const MAJORS = ["Informatyka", "IDiSI", "Matematyka"];

const VERIFICATION_BADGE: Record<StatusTematu, { label: string; className: string }> = {
    OCZEKUJE: {
        label: "⏳ Oczekuje na weryfikację",
        className: "bg-amber-50 text-amber-800 border-amber-200",
    },
    ZATWIERDZONY: {
        label: "✓ Zatwierdzony",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    DO_POPRAWY: {
        label: "↩ Do poprawy",
        className: "bg-rose-50 text-rose-700 border-rose-200",
    },
};

const DEGREE_LABEL: Record<StopienTematu, string> = {
    "inż": "Inżynierska",
    lic: "Licencjacka",
    mgr: "Magisterska",
};

export default function PromotorTopics() {
    const { user } = useAuth();
    const [currentPromoter, setCurrentPromoter] = useState<PromotorDto | null>(null);
    const [harmonogram, setHarmonogram] = useState<HarmonogramDto | null>(null);
    const [topics, setTopics] = useState<TematDto[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [degreeFilter, setDegreeFilter] = useState<"all" | StopienTematu>("all");

    // Formularz tematu (dodawanie / edycja)
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingTopicId, setEditingTopicId] = useState<number | null>(null);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [kierunek, setKierunek] = useState("Informatyka");
    const [degreeType, setDegreeType] = useState<StopienTematu>("inż");
    const [isGroup, setIsGroup] = useState(true);
    const [minMembers, setMinMembers] = useState(2);
    const [maxMembers, setMaxMembers] = useState(4);
    const [isReserved, setIsReserved] = useState(false);
    const [reservedForEmail, setReservedForEmail] = useState("");

    // Edycja limitów
    const [isEditingLimits, setIsEditingLimits] = useState(false);
    const [editInzLimit, setEditInzLimit] = useState(0);
    const [editMgrLimit, setEditMgrLimit] = useState(0);

    useEffect(() => {
        if (!user?.promotorId) {
            setError("Twoje konto nie jest powiązane z profilem promotora.");
            setLoading(false);
            return;
        }

        const promotorId = user.promotorId;
        Promise.all([
            promotorApi.getPromotor(promotorId),
            promotorApi.getTopics(promotorId),
            harmonogramApi.getHarmonogram().catch(() => null),
        ])
            .then(([promoterData, topicsData, harmonogramData]) => {
                setCurrentPromoter(promoterData);
                setEditInzLimit(promoterData.inzWszystkie);
                setEditMgrLimit(promoterData.mgrWszystkie);
                setKierunek(promoterData.domyslnyKierunek || "Informatyka");
                setTopics(topicsData);
                setHarmonogram(harmonogramData);
            })
            .catch((err) => {
                setError(err instanceof Error ? err.message : "Błąd pobierania danych.");
            })
            .finally(() => setLoading(false));
    }, [user?.promotorId]);

    const canModifyTopics =
        !harmonogram ||
        !harmonogram.wymuszajEtapy ||
        harmonogram.aktualnyEtap === "ETAP_1_TEMATY" ||
        harmonogram.aktualnyEtap === "ETAP_1_5_RMS1";

    const inzLimit = currentPromoter?.inzWszystkie ?? 0;
    const mgrLimit = currentPromoter?.mgrWszystkie ?? 0;

    // Limit I stopnia obejmuje zarówno prace inżynierskie, jak i licencjackie
    const firstCycleCount = topics.filter((t) => t.stopien === "inż" || t.stopien === "lic").length;
    const mgrCount = topics.filter((t) => t.stopien === "mgr").length;

    const filteredTopics = topics.filter(
        (t) => degreeFilter === "all" || t.stopien === degreeFilter
    );

    const resetForm = () => {
        setEditingTopicId(null);
        setTitle("");
        setDescription("");
        setKierunek(currentPromoter?.domyslnyKierunek || "Informatyka");
        setDegreeType(currentPromoter?.domyslnyKierunek === "Matematyka" ? "lic" : "inż");
        setIsGroup(true);
        setMinMembers(2);
        setMaxMembers(4);
        setIsReserved(false);
        setReservedForEmail("");
        setIsFormOpen(false);
    };

    const startEditTopic = (topic: TematDto) => {
        setEditingTopicId(topic.id);
        setTitle(topic.tytul);
        setDescription(topic.opis);
        setKierunek(topic.kierunek || currentPromoter?.domyslnyKierunek || "Informatyka");
        setDegreeType(topic.stopien);
        setIsGroup(topic.grupowy);
        setMinMembers(topic.grupowy ? topic.minOsob : 2);
        setMaxMembers(topic.grupowy ? topic.maxOsob : 4);
        setIsReserved(topic.zarezerwowany);
        setReservedForEmail(topic.zarezerwowanyDlaEmail ?? "");
        setIsFormOpen(true);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const handleSaveLimits = async () => {
        if (!currentPromoter) return;
        try {
            const updated = await promotorApi.updateLimits(
                currentPromoter.id,
                editInzLimit,
                editMgrLimit
            );
            setCurrentPromoter(updated);
            setIsEditingLimits(false);
        } catch (err) {
            alert(err instanceof Error ? err.message : "Nie udało się zapisać limitów.");
        }
    };

    const handleSubmitTopic = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!currentPromoter || !title.trim() || !description.trim()) return;

        if (!editingTopicId) {
            const isFirstCycle = degreeType === "inż" || degreeType === "lic";
            const currentLimit = isFirstCycle ? inzLimit : mgrLimit;
            const currentUsed = isFirstCycle ? firstCycleCount : mgrCount;
            if (currentUsed >= currentLimit) {
                alert(
                    `Osiągnięto limit tematów dla studiów ${
                        isFirstCycle ? "I stopnia (inż./lic.)" : "magisterskich (II st.)"
                    } (${currentLimit}).`
                );
                return;
            }
        }

        if (isGroup && minMembers > maxMembers) {
            alert("Minimalna liczba członków nie może być większa niż maksymalna.");
            return;
        }

        const payload = {
            tytul: title.trim(),
            opis: description.trim(),
            kierunek,
            stopien: degreeType,
            grupowy: isGroup,
            minOsob: isGroup ? minMembers : 1,
            maxOsob: isGroup ? maxMembers : 1,
            zarezerwowany: isReserved,
            zarezerwowanyDlaEmail: isReserved ? reservedForEmail.trim() : null,
            liczbaChetnych: 0,
        };

        try {
            if (editingTopicId) {
                const updated = await promotorApi.updateTopic(editingTopicId, payload);
                setTopics((prev) => prev.map((t) => (t.id === editingTopicId ? updated : t)));
            } else {
                const saved = await promotorApi.addTopic(currentPromoter.id, payload);
                setTopics((prev) => [saved, ...prev]);
            }
            resetForm();
        } catch (err) {
            alert(err instanceof Error ? err.message : "Błąd zapisu tematu.");
        }
    };

    const handleDeleteTopic = async (id: number) => {
        if (!confirm("Czy na pewno chcesz usunąć ten temat?")) return;
        try {
            await promotorApi.deleteTopic(id);
            setTopics((prev) => prev.filter((t) => t.id !== id));
        } catch (err) {
            alert(err instanceof Error ? err.message : "Nie udało się usunąć tematu.");
        }
    };

    const handleReleaseReservation = async (id: number) => {
        try {
            const updated = await promotorApi.releaseReservation(id);
            setTopics((prev) => prev.map((t) => (t.id === id ? updated : t)));
        } catch (err) {
            alert(err instanceof Error ? err.message : "Nie udało się zwolnić rezerwacji.");
        }
    };

    const handleRecenzent = async (topicId: number, recenzentId: number | null) => {
        const updated = await recenzentApi.ustawDlaTematu(topicId, recenzentId);
        setTopics((prev) => prev.map((t) => (t.id === topicId ? updated : t)));
    };

    const renderProgress = (used: number, limit: number) => {
        const percent = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 100;
        const isFull = used >= limit;
        return (
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden mt-2">
                <div
                    className={`h-full rounded-full transition-all ${
                        isFull ? "bg-amber-500" : "bg-emerald-500"
                    }`}
                    style={{ width: `${percent}%` }}
                />
            </div>
        );
    };

    if (loading) {
        return (
            <div className="text-center py-12 bg-white rounded-xl border border-slate-200">
                <p className="text-slate-500 text-sm">Ładowanie tematów z bazy danych...</p>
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
            {/* Nagłówek i przyciski */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Moje Tematy i Limity</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        {currentPromoter
                            ? `Zalogowany jako: ${formatPromoterName(currentPromoter)}`
                            : "Dodawaj tematy prac dyplomowych, zarządzaj rezerwacjami oraz kontroluj przydzielone limity."}
                    </p>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-center">
                    <button
                        onClick={() => setIsEditingLimits((prev) => !prev)}
                        className="px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors cursor-pointer"
                    >
                        {isEditingLimits ? "Anuluj limity" : "⚙️ Edytuj limity"}
                    </button>
                    <button
                        disabled={!canModifyTopics}
                        onClick={() => {
                            if (isFormOpen) resetForm();
                            else setIsFormOpen(true);
                        }}
                        className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer shadow-xs"
                    >
                        {isFormOpen ? "✕ Zamknij formularz" : "+ Dodaj nowy temat"}
                    </button>
                </div>
            </div>

            {!canModifyTopics && harmonogram && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
                    Dodawanie, edycja i usuwanie tematów są zablokowane w obecnym etapie (
                    <strong>{harmonogram.nazwaEtapu}</strong>).
                </div>
            )}

            {/* Karty limitów */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-slate-600">
                            Prace I stopnia (inż. / lic.)
                        </span>
                        {isEditingLimits ? (
                            <input
                                type="number"
                                min={0}
                                max={50}
                                value={editInzLimit}
                                onChange={(e) => setEditInzLimit(Number(e.target.value))}
                                className="w-20 px-2 py-1 rounded border border-slate-300 text-sm font-bold text-right"
                            />
                        ) : (
                            <span className="text-sm font-bold text-slate-900">
                                {firstCycleCount} / {inzLimit}
                            </span>
                        )}
                    </div>
                    {renderProgress(firstCycleCount, isEditingLimits ? editInzLimit : inzLimit)}
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-slate-600">
                            Prace Magisterskie (II stopień)
                        </span>
                        {isEditingLimits ? (
                            <input
                                type="number"
                                min={0}
                                max={50}
                                value={editMgrLimit}
                                onChange={(e) => setEditMgrLimit(Number(e.target.value))}
                                className="w-20 px-2 py-1 rounded border border-slate-300 text-sm font-bold text-right"
                            />
                        ) : (
                            <span className="text-sm font-bold text-slate-900">
                                {mgrCount} / {mgrLimit}
                            </span>
                        )}
                    </div>
                    {renderProgress(mgrCount, isEditingLimits ? editMgrLimit : mgrLimit)}
                </div>
            </div>

            {isEditingLimits && (
                <div className="flex justify-end">
                    <button
                        onClick={handleSaveLimits}
                        className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
                    >
                        Zapisz nowe limity
                    </button>
                </div>
            )}

            {/* Formularz dodawania / edycji tematu */}
            {isFormOpen && canModifyTopics && (
                <form
                    onSubmit={handleSubmitTopic}
                    className="bg-white rounded-xl border-2 border-emerald-200 p-6 shadow-xs space-y-4"
                >
                    <h2 className="text-lg font-bold text-slate-900">
                        {editingTopicId ? "Edytuj temat pracy dyplomowej" : "Nowy temat pracy dyplomowej"}
                    </h2>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Tytuł tematu
                        </label>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="np. Zastosowanie modeli językowych w analizie dokumentów..."
                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Opis i wstępne wymagania
                        </label>
                        <textarea
                            rows={3}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Krótki opis zakresu pracy, sugerowane technologie..."
                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            required
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Kierunek
                            </label>
                            <select
                                value={kierunek}
                                onChange={(e) => setKierunek(e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                            >
                                {MAJORS.map((m) => (
                                    <option key={m} value={m}>
                                        {m}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Stopień studiów
                            </label>
                            <select
                                value={degreeType}
                                onChange={(e) => setDegreeType(e.target.value as StopienTematu)}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                            >
                                <option value="inż">Inżynierskie (I st.)</option>
                                <option value="lic">Licencjackie (I st.)</option>
                                <option value="mgr">Magisterskie (II st.)</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Formuła realizacji
                            </label>
                            <select
                                value={isGroup ? "group" : "solo"}
                                onChange={(e) => setIsGroup(e.target.value === "group")}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                            >
                                <option value="group">Projekt grupowy</option>
                                <option value="solo">Praca indywidualna</option>
                            </select>
                        </div>

                        {isGroup && (
                            <div className="flex gap-2">
                                <div className="flex-1">
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Min. osób
                                    </label>
                                    <input
                                        type="number"
                                        min={2}
                                        max={6}
                                        value={minMembers}
                                        onChange={(e) => setMinMembers(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                                    />
                                </div>
                                <div className="flex-1">
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        Max. osób
                                    </label>
                                    <input
                                        type="number"
                                        min={2}
                                        max={6}
                                        value={maxMembers}
                                        onChange={(e) => setMaxMembers(Number(e.target.value))}
                                        className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                                    />
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
                        <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={isReserved}
                                onChange={(e) => setIsReserved(e.target.checked)}
                                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                            />
                            Zarezerwuj temat dla konkretnego studenta / lidera grupy
                        </label>

                        {isReserved && (
                            <input
                                type="email"
                                value={reservedForEmail}
                                onChange={(e) => setReservedForEmail(e.target.value)}
                                placeholder="Adres e-mail studenta (np. jan.nowak@student.polsl.pl)"
                                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                                required
                            />
                        )}
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={resetForm}
                            className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
                        >
                            Anuluj
                        </button>
                        <button
                            type="submit"
                            className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold cursor-pointer"
                        >
                            {editingTopicId ? "Zapisz zmiany" : "Zapisz temat"}
                        </button>
                    </div>
                </form>
            )}

            {/* Filtry listy */}
            <div className="flex items-center justify-between flex-wrap gap-3">
                <h2 className="text-lg font-bold text-slate-900">
                    Zgłoszone tematy ({filteredTopics.length})
                </h2>

                <div className="inline-flex bg-slate-200/70 p-1 rounded-lg text-xs font-medium">
                    {(["all", "inż", "lic", "mgr"] as const).map((filter) => (
                        <button
                            key={filter}
                            type="button"
                            onClick={() => setDegreeFilter(filter)}
                            className={`px-3 py-1.5 rounded-md transition-all cursor-pointer ${
                                degreeFilter === filter
                                    ? "bg-white text-emerald-700 shadow-xs"
                                    : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            {filter === "all"
                                ? "Wszystkie"
                                : filter === "inż"
                                    ? "Inżynierskie"
                                    : filter === "lic"
                                        ? "Licencjackie"
                                        : "Magisterskie"}
                        </button>
                    ))}
                </div>
            </div>

            {/* Lista tematów */}
            <div className="space-y-4">
                {filteredTopics.map((topic) => {
                    const verification = topic.statusWeryfikacji
                        ? VERIFICATION_BADGE[topic.statusWeryfikacji]
                        : null;

                    return (
                        <div
                            key={topic.id}
                            className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-3"
                        >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                    <h3 className="text-base font-bold text-slate-900">{topic.tytul}</h3>
                                    {topic.kierunek && (
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            Kierunek: <strong>{topic.kierunek}</strong>
                                        </p>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {verification && (
                                        <span
                                            className={`px-2.5 py-0.5 rounded-full border text-xs font-semibold ${verification.className}`}
                                        >
                                            {verification.label}
                                        </span>
                                    )}
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                            topic.stopien === "mgr"
                                                ? "bg-purple-50 text-purple-700"
                                                : "bg-blue-50 text-blue-700"
                                        }`}
                                    >
                                        {DEGREE_LABEL[topic.stopien] ?? topic.stopien}
                                    </span>
                                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-medium">
                                        {topic.grupowy
                                            ? `👥 ${topic.minOsob}–${topic.maxOsob} osoby`
                                            : "👤 Indywidualna"}
                                    </span>
                                </div>
                            </div>

                            <p className="text-sm text-slate-600 leading-relaxed">{topic.opis}</p>

                            {topic.komentarzKierownika && (
                                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-900">
                                    <strong>Uwagi Kierownika Katedry:</strong> {topic.komentarzKierownika}
                                </div>
                            )}

                            {topic.statusWeryfikacji === "ZATWIERDZONY" && currentPromoter && (
                                <div className="max-w-xl">
                                    <RecenzentSelect
                                        promotorId={currentPromoter.id}
                                        stopien={topic.stopien}
                                        recenzentId={topic.recenzent?.id ?? null}
                                        onSave={(id) => handleRecenzent(topic.id, id)}
                                    />
                                </div>
                            )}

                            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                                <div className="flex flex-wrap items-center gap-4">
                                    <span className="text-slate-500">
                                        📊 Chętnych:{" "}
                                        <strong className="text-slate-800">{topic.liczbaChetnych}</strong>
                                    </span>
                                    {topic.zarezerwowany ? (
                                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                                            🔒 Zarezerwowany dla: {topic.zarezerwowanyDlaEmail}
                                        </span>
                                    ) : (
                                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                                            🔓 Otwarty dla studentów
                                        </span>
                                    )}
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        disabled={!canModifyTopics}
                                        onClick={() => startEditTopic(topic)}
                                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium cursor-pointer"
                                    >
                                        Edytuj
                                    </button>
                                    {topic.zarezerwowany && (
                                        <button
                                            onClick={() => handleReleaseReservation(topic.id)}
                                            className="px-3 py-1.5 rounded-lg border border-amber-300 text-amber-800 hover:bg-amber-50 font-medium cursor-pointer"
                                        >
                                            Zwolnij rezerwację
                                        </button>
                                    )}
                                    <button
                                        disabled={!canModifyTopics}
                                        onClick={() => handleDeleteTopic(topic.id)}
                                        className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium cursor-pointer"
                                    >
                                        Usuń
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })}

                {filteredTopics.length === 0 && (
                    <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
                        Brak tematów w wybranej kategorii. Kliknij „+ Dodaj nowy temat”, aby utworzyć pierwszy.
                    </div>
                )}
            </div>
        </div>
    );
}