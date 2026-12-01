import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { authApi } from "../../api/authApi";
import type { UserProfile, UserRole } from "../../api/authApi";
import { getAuthToken, setAuthToken } from "../../api/client";

interface AuthContextType {
    user: UserProfile | null;
    loading: boolean;
    isAuthenticated: boolean;
    login: (email: string, haslo: string) => Promise<UserProfile>;
    register: (email: string, haslo: string) => Promise<{ message: string; email: string }>;
    verify: (email: string, kod: string) => Promise<UserProfile>;
    resendCode: (email: string) => Promise<string>;
    logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function getHomePathForRole(role: UserRole): string {
    switch (role) {
        case "ADMIN":
            return "/admin";
        case "PROMOTOR":
            return "/promotor";
        case "STUDENT":
        default:
            return "/student";
    }
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const token = getAuthToken();
        if (!token) {
            setLoading(false);
            return;
        }

        authApi
            .me()
            .then((profile) => {
                setUser(profile);
            })
            .catch(() => {
                setAuthToken(null);
                setUser(null);
            })
            .finally(() => {
                setLoading(false);
            });
    }, []);

    const login = useCallback(async (email: string, haslo: string) => {
        const res = await authApi.login(email, haslo);
        setAuthToken(res.token);
        setUser(res.user);
        return res.user;
    }, []);

    const register = useCallback(async (email: string, haslo: string) => {
        return authApi.register(email, haslo);
    }, []);

    const verify = useCallback(async (email: string, kod: string) => {
        const res = await authApi.verify(email, kod);
        setAuthToken(res.token);
        setUser(res.user);
        return res.user;
    }, []);

    const resendCode = useCallback(async (email: string) => {
        const res = await authApi.resendCode(email);
        return res.message;
    }, []);

    const logout = useCallback(() => {
        setAuthToken(null);
        setUser(null);
    }, []);

    return (
        <AuthContext.Provider
            value={{
                user,
                loading,
                isAuthenticated: Boolean(user),
                login,
                register,
                verify,
                resendCode,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) {
        throw new Error("useAuth musi być używane wewnątrz AuthProvider");
    }
    return ctx;
}