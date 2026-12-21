import { useEffect, useState } from "react";
import { Outlet, NavLink } from "react-router-dom";
import { useAuth } from "../auth/AuthContext"; // dopasuj ścieżkę jeśli inna
import { promotorApi, type PromotorDto } from "../../api/promotorApi";

export default function PromotorLayout() {
    const { user } = useAuth();
    const [promotor, setPromotor] = useState<PromotorDto | null>(null);

    useEffect(() => {
        if (!user?.promotorId) return;
        promotorApi
            .getPromotor(user.promotorId)
            .then(setPromotor)
            .catch(() => setPromotor(null));
    }, [user?.promotorId]);

    const linkClass = ({ isActive }: { isActive: boolean }) =>
        `py-3.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
            isActive
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300"
        }`;

    return (
        <div>
            <div className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-xs">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4">
                    <nav className="flex items-center gap-6 overflow-x-auto">
                        <NavLink to="/promotor" end className={linkClass}>
                            📋 Moje Tematy i Limity
                        </NavLink>
                        <NavLink to="/promotor/requests" className={linkClass}>
                            📩 Prośby Studentów
                        </NavLink>
                        <NavLink to="/promotor/cards" className={linkClass}>
                            📄 Karty Zgłoszeń
                        </NavLink>
                        {user?.kierownikKatedry && (
                            <>
                                <NavLink to="/promotor/verification" className={linkClass}>
                                    Weryfikacja tematów ({user.katedra})
                                </NavLink>
                                <NavLink to="/promotor/exports" className={linkClass}>
                                    📥 Eksporty
                                </NavLink>
                            </>
                        )}
                    </nav>

                    <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        <span>
                            {promotor?.tytul ? `${promotor.tytul} ` : ""}
                            <strong className="text-slate-700">
                                {promotor
                                    ? `${promotor.imie} ${promotor.nazwisko}`
                                    : user
                                      ? `${user.imie} ${user.nazwisko}`
                                      : "Promotor"}
                            </strong>
                        </span>
                    </div>
                </div>
            </div>

            <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
                <Outlet />
            </main>
        </div>
    );
}