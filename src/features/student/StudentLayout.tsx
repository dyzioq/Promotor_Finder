import { useEffect, useState } from "react";
import { Outlet, NavLink } from "react-router-dom";
import { StudentProvider, useStudent } from "./StudentContext";

const API_BASE = "http://localhost:8080/api";

interface Temat {
    id: number;
    tytul: string;
}

interface BackendZgloszenie {
    tematId: number;
    promotorId: number;
}

function StudentLayoutContent() {
    const { currentStudent, selectedTopicId } = useStudent();
    const [selectedTopicTitle, setSelectedTopicTitle] = useState<string | null>(null);

    useEffect(() => {
        if (!selectedTopicId || !currentStudent) {
            setSelectedTopicTitle(null);
            return;
        }

        let cancelled = false;

        const fetchTopicTitle = async () => {
            try {
                const zglRes = await fetch(`${API_BASE}/zgloszenia/student/${currentStudent.id}`);
                const zgloszenia: BackendZgloszenie[] = zglRes.ok ? await zglRes.json() : [];
                const matching = [...zgloszenia]
                    .reverse()
                    .find((z) => z.tematId === selectedTopicId);

                const promotorId = matching?.promotorId ?? 1;

                const [inzRes, mgrRes] = await Promise.all([
                    fetch(`${API_BASE}/tematy/promotor/${promotorId}?stopien=${encodeURIComponent("inż")}`),
                    fetch(`${API_BASE}/tematy/promotor/${promotorId}?stopien=mgr`),
                ]);

                const inzTopics: Temat[] = inzRes.ok ? await inzRes.json() : [];
                const mgrTopics: Temat[] = mgrRes.ok ? await mgrRes.json() : [];
                const found = [...inzTopics, ...mgrTopics].find((t) => t.id === selectedTopicId);

                if (!cancelled) {
                    setSelectedTopicTitle(found ? found.tytul : `Temat #${selectedTopicId}`);
                }
            } catch {
                if (!cancelled) {
                    setSelectedTopicTitle(`Temat #${selectedTopicId}`);
                }
            }
        };

        fetchTopicTitle();
        return () => {
            cancelled = true;
        };
    }, [selectedTopicId, currentStudent]);

    const linkClass = ({ isActive }: { isActive: boolean }) =>
        `py-3.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
            isActive
                ? "border-blue-600 text-blue-600"
                : "border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300"
        }`;

    return (
        <div>
            <div className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-xs">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4">
                    <nav className="flex items-center gap-6 overflow-x-auto">
                        <NavLink to="/student" end className={linkClass}>
                            📚 Wybór Promotora
                        </NavLink>
                        <NavLink to="/student/group" className={linkClass}>
                            👥 Moja Grupa Projektowa
                        </NavLink>
                        <NavLink to="/student/application" className={linkClass}>
                            📄 Karta Zgłoszenia
                        </NavLink>
                    </nav>

                    <div className="my-2 flex items-center gap-3">
                        {selectedTopicId && (
                            <div className="inline-flex items-center gap-1.5 text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full">
                                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                <span className="truncate max-w-[240px]">
                                    Wybrany temat: {selectedTopicTitle ?? `#${selectedTopicId}`}
                                </span>
                            </div>
                        )}
                        {currentStudent && (
                            <span className="text-xs text-slate-500 hidden sm:inline">
                                👤 {currentStudent.imie} {currentStudent.nazwisko} (śr.{" "}
                                {currentStudent.srednia.toFixed(2)})
                            </span>
                        )}
                    </div>
                </div>
            </div>

            <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
                <Outlet />
            </main>
        </div>
    );
}

export default function StudentLayout() {
    return (
        <StudentProvider>
            <StudentLayoutContent />
        </StudentProvider>
    );
}