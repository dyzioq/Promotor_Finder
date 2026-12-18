import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { studentApi } from "../../api/studentApi";
import type { Promotor } from "../../api/studentApi";
import { useStudent } from "./StudentContext";

export default function StudentPanel() {
    const navigate = useNavigate();
    const { currentStudent } = useStudent();

    const [promoters, setPromoters] = useState<Promotor[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDepartment, setSelectedDepartment] = useState("all");
    const [studentDegree, setStudentDegree] = useState<"inż" | "mgr">("inż");

    useEffect(() => {
        if (currentStudent?.stopien === "inż" || currentStudent?.stopien === "mgr") {
            setStudentDegree(currentStudent.stopien);
        }
    }, [currentStudent?.stopien]);

    useEffect(() => {
        let isMounted = true;

        studentApi
            .getPromoters()
            .then((data) => {
                if (!isMounted) return;
                setPromoters(data);
                setLoading(false);
            })
            .catch((err: unknown) => {
                if (!isMounted) return;
                const message =
                    err instanceof Error
                        ? err.message
                        : "Nie udało się pobrać listy promotorów z serwera.";
                setError(message);
                setLoading(false);
            });

        return () => {
            isMounted = false;
        };
    }, []);

    const filteredPromoters = promoters.filter((promoter) => {
        const fullName = `${promoter.imie} ${promoter.nazwisko}`.toLowerCase();
        const matchesSearch =
            fullName.includes(searchTerm.toLowerCase()) ||
            promoter.tytul.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesDept =
            selectedDepartment === "all" || promoter.katedra === selectedDepartment;
        return matchesSearch && matchesDept;
    });

    const departments = Array.from(new Set(promoters.map((p) => p.katedra)));

    if (loading) {
        return (
            <div className="text-center py-12 bg-white rounded-xl border border-slate-200">
                <p className="text-slate-500 text-sm">Ładowanie listy promotorów z bazy danych...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center py-12 bg-red-50 rounded-xl border border-red-200">
                <p className="text-red-700 text-sm font-medium">{error}</p>
                <p className="text-red-500 text-xs mt-1">
                    Sprawdź, czy backend Spring Boot działa na porcie 8080.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Nagłówek i przełącznik stopnia studiów */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Wybór Promotora</h1>
                    <p className="text-sm text-slate-500 mt-1">
                        Wybierz prowadzącego, aby przejrzeć dostępne tematy dla Twojego kierunku.
                    </p>
                    {currentStudent && (
                        <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
                            <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold border border-blue-100">
                                Kierunek: {currentStudent.kierunek}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                                Stopień: {currentStudent.stopien === "inż" ? "I st. (inż.)" : "II st. (mgr)"}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                                Forma: {currentStudent.forma}
                            </span>
                        </div>
                    )}
                </div>

                {/* Segmentowy przełącznik stopnia */}
                <div className="inline-flex items-center bg-slate-200/70 p-1 rounded-lg self-start">
                    <button
                        type="button"
                        onClick={() => setStudentDegree("inż")}
                        className={`px-3.5 py-1.5 rounded-md text-sm font-medium transition-all cursor-pointer ${
                            studentDegree === "inż"
                                ? "bg-white text-blue-700 shadow-xs"
                                : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        Inżynierskie (I st.)
                    </button>
                    <button
                        type="button"
                        onClick={() => setStudentDegree("mgr")}
                        className={`px-3.5 py-1.5 rounded-md text-sm font-medium transition-all cursor-pointer ${
                            studentDegree === "mgr"
                                ? "bg-white text-blue-700 shadow-xs"
                                : "text-slate-600 hover:text-slate-900"
                        }`}
                    >
                        Magisterskie (II st.)
                    </button>
                </div>
            </div>

            {/* Pasek wyszukiwania i filtrów */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3">
                <input
                    type="text"
                    placeholder="Szukaj promotora po nazwisku lub tytule..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="flex-1 px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />

                <select
                    value={selectedDepartment}
                    onChange={(e) => setSelectedDepartment(e.target.value)}
                    className="sm:w-72 px-3.5 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                    <option value="all">Wszystkie katedry</option>
                    {departments.map((dept) => (
                        <option key={dept} value={dept}>
                            {dept}
                        </option>
                    ))}
                </select>
            </div>

            {/* Siatka kart promotorów */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredPromoters.map((promoter) => {
                    const availableCount =
                        studentDegree === "inż" ? promoter.inzWolne : promoter.mgrWolne;
                    const totalCount =
                        studentDegree === "inż" ? promoter.inzWszystkie : promoter.mgrWszystkie;

                    const fullName = `${promoter.imie} ${promoter.nazwisko}`;
                    const initials = `${promoter.imie?.[0] ?? ""}${promoter.nazwisko?.[0] ?? ""}`.toUpperCase();

                    return (
                        <div
                            key={promoter.id}
                            className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs hover:shadow-md hover:border-blue-200 transition-all flex flex-col justify-between"
                        >
                            <div>
                                <div className="flex items-start gap-3.5">
                                    <div className="w-11 h-11 rounded-full bg-blue-50 text-blue-700 font-bold flex items-center justify-center shrink-0 border border-blue-100">
                                        {initials}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium text-blue-600">{promoter.tytul}</p>
                                        <h3 className="text-base font-bold text-slate-900 truncate">{fullName}</h3>
                                        <p className="text-xs text-slate-500 mt-0.5">{promoter.katedra}</p>
                                    </div>
                                </div>

                                <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-400">
                                    <span className="truncate">📧 {promoter.email}</span>
                                    {promoter.domyslnyKierunek && (
                                        <span className="shrink-0 px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                                            {promoter.domyslnyKierunek}
                                        </span>
                                    )}
                                </div>

                                <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between text-sm">
                                    <span className="text-slate-600">
                                        Miejsca ({studentDegree === "inż" ? "inż." : "mgr"}):
                                    </span>
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                            availableCount > 0
                                                ? "bg-emerald-50 text-emerald-700"
                                                : "bg-slate-100 text-slate-500"
                                        }`}
                                    >
                                        {availableCount} wolnych / {totalCount}
                                    </span>
                                </div>
                            </div>

                            <button
                                onClick={() =>
                                    navigate(`/student/promotor/${promoter.id}?degree=${studentDegree}`)
                                }
                                className="mt-5 w-full py-2 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors cursor-pointer"
                            >
                                Zobacz tematy →
                            </button>
                        </div>
                    );
                })}
            </div>

            {filteredPromoters.length === 0 && (
                <div className="text-center py-12 bg-white rounded-xl border border-dashed border-slate-300">
                    <p className="text-slate-500 text-sm">Nie znaleziono promotorów spełniających kryteria.</p>
                </div>
            )}
        </div>
    );
}