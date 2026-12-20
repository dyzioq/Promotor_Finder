import { apiClient } from "./client";

export type UserRole = "STUDENT" | "PROMOTOR" | "ADMIN";

export interface DevAccount {
    label: string;
    role: UserRole;
    email: string;
    password: string;
}

export interface UserProfile {
    id: number;
    email: string;
    imie: string;
    nazwisko: string;
    rola: UserRole;
    studentId: number | null;
    promotorId: number | null;
    kierownikKatedry?: boolean;
    katedra?: string | null;
}

export interface AuthResponse {
    token: string;
    user: UserProfile;
}

export interface RegisterResponse {
    message: string;
    email: string;
}

export const authApi = {
    getDevAccounts: () => apiClient.get<DevAccount[]>("/auth/dev-accounts"),

    login: (email: string, haslo: string) =>
        apiClient.post<AuthResponse>("/auth/login", { email, haslo }),

    register: (email: string, haslo: string) =>
        apiClient.post<RegisterResponse>("/auth/register", { email, haslo }),

    verify: (email: string, kod: string) =>
        apiClient.post<AuthResponse>("/auth/verify", { email, kod }),

    resendCode: (email: string) =>
        apiClient.post<{ message: string }>("/auth/resend-code", { email }),

    me: () => apiClient.get<UserProfile>("/auth/me"),
};