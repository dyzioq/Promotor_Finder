import { useEffect, useState } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";
import type { UserRole } from "../api/authApi";
import { harmonogramApi } from "../api/harmonogramApi";
import type { HarmonogramDto } from "../api/harmonogramApi";

const ROLE_BADGE: Record<UserRole, { label: string; className: string }> = {
    STUDENT: {
        label: "Student",
        className: "bg-blue-500/20 text-blue-300 border-blue-500/30",
    },
    PROMOTOR: {
        label: "Promotor",
        className: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
    },
    ADMIN: {
        label: "Admin",
        className: "bg-rose-500/20 text-rose-300 border-rose-500/30",
    },
};

export default function Layout() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [harmonogram, setHarmonogram] = useState<HarmonogramDto | null>(null);

    useEffect(() => {
        if (!user) return;
        harmonogramApi
            .getHarmonogram()
            .then(setHarmonogram)
            .catch(() => {});
    }, [user, location.pathname]);

    useEffect(() => {
        const handleHarmonogramUpdate = (e: Event) => {
            const updated = (e as CustomEvent<HarmonogramDto>).detail;
            if (updated) {
                setHarmonogram(updated);
            }
        };
        window.addEventListener("harmonogram-updated", handleHarmonogramUpdate);
        return () => window.removeEventListener("harmonogram-updated", handleHarmonogramUpdate);
    }, []);

    const handleLogout = () => {
        logout();
        navigate("/login", { replace: true });
    };

    const roleBadge = user ? ROLE_BADGE[user.rola] : null;

    return (
        <div className="min-h-screen flex flex-col bg-slate-50">
            <header className="bg-slate-900 text-white shadow-md">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
                    <Link to="/" className="flex items-center gap-2 font-bold text-lg tracking-tight">
                        <span className="bg-blue-600 text-white w-8 h-8 rounded-lg flex items-center justify-center text-base">
                            🎓
                        </span>
                        <span>
                            Promotor<span className="text-blue-400">Finder</span>
                        </span>
                        <span className="hidden sm:inline-block text-xs font-normal text-slate-400 border border-slate-700 rounded px-1.5 py-0.5 ml-1">
                            PolSl
                        </span>
                    </Link>

                    {user && (
                        <div className="flex items-center gap-3">
                            <div className="hidden sm:flex items-center gap-2 text-sm">
                                <span className="text-slate-200 font-medium">
                                    {user.imie} {user.nazwisko}
                                </span>
                                {roleBadge && (
                                    <span
                                        className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${roleBadge.className}`}
                                    >
                                        {roleBadge.label}
                                    </span>
                                )}
                                {user.kierownikKatedry && (
                                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full border bg-amber-500/20 text-amber-300 border-amber-500/30">
                                        Kierownik {user.katedra ?? "katedry"}
                                    </span>
                                )}
                            </div>

                            <button
                                type="button"
                                onClick={handleLogout}
                                className="px-3 py-1.5 rounded-md text-xs sm:text-sm font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors cursor-pointer"
                            >
                                Wyloguj
                            </button>
                        </div>
                    )}
                </div>
            </header>

            {user && harmonogram && (
                <div className="bg-blue-50 border-b border-blue-200/80 text-blue-950">
                    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white font-semibold">
                                {harmonogram.nazwaEtapu}
                            </span>
                            {(harmonogram.dataOd || harmonogram.dataDo) && (
                                <span className="text-blue-800 font-medium">
                                    {harmonogram.dataOd ?? "…"} – {harmonogram.dataDo ?? "…"}
                                </span>
                            )}
                            {!harmonogram.wymuszajEtapy && (
                                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-medium">
                                    Tryb swobodny (blokady etapów wyłączone)
                                </span>
                            )}
                        </div>
                        {harmonogram.komunikat && (
                            <span className="text-blue-900">{harmonogram.komunikat}</span>
                        )}
                    </div>
                </div>
            )}

            <div className="flex-1">
                <Outlet />
            </div>
        </div>
    );
}