import { useEffect, useState } from "react";
import { useAuth } from "../auth/AuthContext";
import { promotorApi, type PromotorDto, type TematDto } from "../../api/promotorApi";

export default function PromotorTopics() {
    const { user } = useAuth();
    const [currentPromoter, setCurrentPromoter] = useState<PromotorDto | null>(null);
    const [topics, setTopics] = useState<TematDto[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [degreeFilter, setDegreeFilter] = useState<"all" | "inż" | "mgr">("all");

    // Formularz tematu (dodawanie / edycja)
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingTopicId, setEditingTopicId] = useState<number | null>(null);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [degreeType, setDegreeType] = useState<"inż" | "mgr">("inż");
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
        ])
            .then(([promoterData, topicsData]) => {
                setCurrentPromoter(promoterData);
                setEditInzLimit(promoterData.inzWszystkie);
                setEditMgrLimit(promoterData.mgrWszystkie);
                setTopics(topicsData);
            })
            .catch((err) => {
                setError(err instanceof Error ? err.message : "Błąd pobierania danych.");
            })
            .finally(() => setLoading(false));
    }, [user?.promotorId]);

    const inzLimit = currentPromoter?.inzWszystkie ?? 0;
    const mgrLimit = currentPromoter?.mgrWszystkie ?? 0;

    const inzCount = topics.filter((t) => t.stopien === "inż").length;
    const mgrCount = topics.filter((t) => t.stopien === "mgr").length;

    const filteredTopics = topics.filter(
        (t) => degreeFilter === "all" || t.stopien === degreeFilter
    );

    const resetForm = () => {
        setEditingTopicId(null);
        setTitle("");
        setDescription("");
        setDegreeType("inż");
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
            const currentLimit = degreeType === "inż" ? inzLimit : mgrLimit;
            const currentUsed = degreeType === "inż" ? inzCount : mgrCount;
            if (currentUsed >= currentLimit) {
                alert(
                    `Osiągnięto limit tematów dla studiów ${
                        degreeType === "inż" ? "inżynierskich" : "magisterskich"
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
                            ? `Zalogowany jako: ${currentPromoter.tytul} ${currentPromoter.imie} ${currentPromoter.nazwisko}`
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
                        onClick={() => {
                            if (isFormOpen) resetForm();
                            else setIsFormOpen(true);
                        }}
                        className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors cursor-pointer shadow-xs"
                    >
                        {isFormOpen ? "✕ Zamknij formularz" : "+ Dodaj nowy temat"}
                    </button>
                </div>
            </div>

            {/* Karty limitów */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-slate-600">
                            Prace Inżynierskie (I stopień)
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
                                {inzCount} / {inzLimit}
                            </span>
                        )}
                    </div>
                    {renderProgress(inzCount, isEditingLimits ? editInzLimit : inzLimit)}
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
            {isFormOpen && (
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

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Stopień studiów
                            </label>
                            <select
                                value={degreeType}
                                onChange={(e) => setDegreeType(e.target.value as "inż" | "mgr")}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                            >
                                <option value="inż">Inżynierskie (I st.)</option>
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
                                placeholder="Adres e-mail studenta (np. jan.nowak@polsl.pl)"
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
                    {(["all", "inż", "mgr"] as const).map((filter) => (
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
                            {filter === "all" ? "Wszystkie" : filter === "inż" ? "Inżynierskie" : "Magisterskie"}
                        </button>
                    ))}
                </div>
            </div>

            {/* Lista tematów */}
            <div className="space-y-4">
                {filteredTopics.map((topic) => (
                    <div
                        key={topic.id}
                        className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-3"
                    >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                            <h3 className="text-base font-bold text-slate-900">{topic.tytul}</h3>
                            <div className="flex flex-wrap items-center gap-2">
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                        topic.stopien === "inż"
                                            ? "bg-blue-50 text-blue-700"
                                            : "bg-purple-50 text-purple-700"
                                    }`}
                                >
                                    {topic.stopien === "inż" ? "Inżynierska" : "Magisterska"}
                                </span>
                                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-medium">
                                    {topic.grupowy
                                        ? `👥 ${topic.minOsob}–${topic.maxOsob} osoby`
                                        : "👤 Indywidualna"}
                                </span>
                            </div>
                        </div>

                        <p className="text-sm text-slate-600 leading-relaxed">{topic.opis}</p>

                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div className="flex flex-wrap items-center gap-4">
                                <span className="text-slate-500">
                                    📊 Chętnych: <strong className="text-slate-800">{topic.liczbaChetnych}</strong>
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
                                    onClick={() => startEditTopic(topic)}
                                    className="px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-medium cursor-pointer"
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
                                    onClick={() => handleDeleteTopic(topic.id)}
                                    className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 font-medium cursor-pointer"
                                >
                                    Usuń
                                </button>
                            </div>
                        </div>
                    </div>
                ))}

                {filteredTopics.length === 0 && (
                    <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
                        Brak tematów w wybranej kategorii. Kliknij „+ Dodaj nowy temat”, aby utworzyć pierwszy.
                    </div>
                )}
            </div>
        </div>
    );
}