import { apiClient } from "./client";

export type UserRole = "STUDENT" | "PROMOTOR" | "ADMIN";

export interface UserProfile {
    id: number;
    email: string;
    imie: string;
    nazwisko: string;
    rola: UserRole;
    studentId: number | null;
    promotorId: number | null;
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