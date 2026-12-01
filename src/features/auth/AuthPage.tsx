import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { ApiError } from "../../api/client";
import { getHomePathForRole, useAuth } from "./AuthContext";

type AuthMode = "login" | "register" | "verify";

const POLSL_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@(student\.)?polsl\.pl$/i;

export default function AuthPage() {
    const navigate = useNavigate();
    const { user, loading, login, register, verify, resendCode } = useAuth();

    const [mode, setMode] = useState<AuthMode>("login");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [code, setCode] = useState("");

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [info, setInfo] = useState<string | null>(null);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <p className="text-sm text-slate-500">Ładowanie...</p>
            </div>
        );
    }

    if (user) {
        return <Navigate to={getHomePathForRole(user.rola)} replace />;
    }

    const switchMode = (nextMode: AuthMode) => {
        setMode(nextMode);
        setError(null);
        setInfo(null);
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setInfo(null);
        setSubmitting(true);

        try {
            const loggedUser = await login(email.trim(), password);
            navigate(getHomePathForRole(loggedUser.rola), { replace: true });
        } catch (err) {
            if (err instanceof ApiError) {
                if (err.data?.requiresVerification) {
                    setMode("verify");
                    setInfo("Twoje konto oczekuje na aktywację. Wpisz 6-cyfrowy kod wysłany na e-mail.");
                } else {
                    setError(err.message);
                }
            } else {
                setError("Nie udało się połączyć z serwerem.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    const handleRegister = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setInfo(null);

        const trimmedEmail = email.trim().toLowerCase();
        if (!POLSL_EMAIL_REGEX.test(trimmedEmail)) {
            setError("Użyj uczelnianego adresu e-mail w domenie @polsl.pl lub @student.polsl.pl.");
            return;
        }

        if (password.length < 6) {
            setError("Hasło musi mieć co najmniej 6 znaków.");
            return;
        }

        if (password !== confirmPassword) {
            setError("Hasła nie są identyczne.");
            return;
        }

        setSubmitting(true);
        try {
            const res = await register(trimmedEmail, password);
            setEmail(res.email);
            setMode("verify");
            setInfo(
                `${res.message} (W trybie lokalnym kod znajdziesz również w konsoli backendu Spring Boot).`
            );
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Błąd rejestracji.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleVerify = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setInfo(null);
        setSubmitting(true);

        try {
            const verifiedUser = await verify(email.trim(), code.trim());
            navigate(getHomePathForRole(verifiedUser.rola), { replace: true });
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Nie udało się zweryfikować kodu.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleResendCode = async () => {
        setError(null);
        setInfo(null);
        setSubmitting(true);

        try {
            const message = await resendCode(email.trim());
            setInfo(message);
        } catch (err) {
            setError(err instanceof ApiError ? err.message : "Nie udało się ponownie wysłać kodu.");
        } finally {
            setSubmitting(false);
        }
    };

    const inputClass =
        "w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white";

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
                <div className="text-center space-y-1">
                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-600 text-white text-xl font-bold mb-2">
                        PF
                    </div>
                    <h1 className="text-2xl font-bold text-slate-900">Promotor Finder</h1>
                    <p className="text-sm text-slate-500">
                        System wyboru prac dyplomowych – Politechnika Śląska
                    </p>
                </div>

                {mode !== "verify" && (
                    <div className="grid grid-cols-2 p-1 rounded-lg bg-slate-100 text-sm font-medium">
                        <button
                            type="button"
                            onClick={() => switchMode("login")}
                            className={`py-2 rounded-md transition-colors cursor-pointer ${
                                mode === "login"
                                    ? "bg-white text-slate-900 shadow-xs"
                                    : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            Logowanie
                        </button>
                        <button
                            type="button"
                            onClick={() => switchMode("register")}
                            className={`py-2 rounded-md transition-colors cursor-pointer ${
                                mode === "register"
                                    ? "bg-white text-slate-900 shadow-xs"
                                    : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            Rejestracja
                        </button>
                    </div>
                )}

                {error && (
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs leading-relaxed">
                        {error}
                    </div>
                )}

                {info && (
                    <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs leading-relaxed">
                        {info}
                    </div>
                )}

                {mode === "login" && (
                    <form onSubmit={handleLogin} className="space-y-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Adres e-mail (@polsl.pl)
                            </label>
                            <input
                                type="email"
                                required
                                placeholder="imie.nazwisko@polsl.pl"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Hasło
                            </label>
                            <input
                                type="password"
                                required
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className={inputClass}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-sm font-semibold transition-colors cursor-pointer"
                        >
                            {submitting ? "Logowanie..." : "Zaloguj się"}
                        </button>

                        <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
                            <p className="font-semibold text-slate-600">Dane testowe:</p>
                            <p>Admin: <span className="font-mono">admin@polsl.pl</span> / <span className="font-mono">admin123</span></p>
                            <p>Student (do rejestracji): <span className="font-mono">pawel.nowak@polsl.pl</span></p>
                        </div>
                    </form>
                )}

                {mode === "register" && (
                    <form onSubmit={handleRegister} className="space-y-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Uczelniany e-mail (@polsl.pl lub @student.polsl.pl)
                            </label>
                            <input
                                type="email"
                                required
                                placeholder="pawel.nowak@polsl.pl"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Hasło (min. 6 znaków)
                            </label>
                            <input
                                type="password"
                                required
                                minLength={6}
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Powtórz hasło
                            </label>
                            <input
                                type="password"
                                required
                                minLength={6}
                                placeholder="••••••••"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                className={inputClass}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-sm font-semibold transition-colors cursor-pointer"
                        >
                            {submitting ? "Wysyłanie kodu..." : "Zarejestruj i wyślij kod e-mail"}
                        </button>
                    </form>
                )}

                {mode === "verify" && (
                    <form onSubmit={handleVerify} className="space-y-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                Adres e-mail
                            </label>
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className={inputClass}
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                6-cyfrowy kod weryfikacyjny
                            </label>
                            <input
                                type="text"
                                required
                                maxLength={6}
                                placeholder="123456"
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                className={`${inputClass} text-center font-mono text-lg tracking-widest`}
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-sm font-semibold transition-colors cursor-pointer"
                        >
                            {submitting ? "Weryfikacja..." : "Potwierdź kod i zaloguj"}
                        </button>

                        <div className="flex items-center justify-between text-xs pt-1">
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={handleResendCode}
                                className="text-blue-600 hover:underline font-medium cursor-pointer"
                            >
                                Wyślij kod ponownie
                            </button>
                            <button
                                type="button"
                                onClick={() => switchMode("login")}
                                className="text-slate-500 hover:text-slate-800 cursor-pointer"
                            >
                                ← Wróć do logowania
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}