import { apiClient } from "./client";
import type { KartaZgloszeniaDto, TematDto } from "./promotorApi";

export interface RecenzentDto {
    id: number;
    pelnaNazwa: string;
    katedra: string | null;
    samodzielny: boolean;
}

// Na liście tematów wiele pól wyboru pyta o to samo – współdzielimy odpowiedź przez minutę.
const CACHE_MS = 60_000;
const cache = new Map<string, { at: number; request: Promise<RecenzentDto[]> }>();

export const recenzentApi = {
    /** Zwraca tylko osoby spełniające reguły (nie promotor; dla mgr pracownik samodzielny). */
    getDostepni: (promotorId: number, stopien: string) => {
        const params = new URLSearchParams({ promotorId: String(promotorId), stopien });
        const key = params.toString();
        const cached = cache.get(key);
        if (cached && Date.now() - cached.at < CACHE_MS) return cached.request;

        const request = apiClient.get<RecenzentDto[]>(`/recenzenci?${key}`);
        cache.set(key, { at: Date.now(), request });
        request.catch(() => cache.delete(key));
        return request;
    },

    ustawDlaTematu: (tematId: number, recenzentId: number | null) =>
        apiClient.patch<TematDto>(`/tematy/${tematId}/recenzent`, { recenzentId }),

    ustawDlaKarty: (kartaId: number, recenzentId: number | null) =>
        apiClient.patch<KartaZgloszeniaDto>(`/karty/${kartaId}/recenzent`, { recenzentId }),
};
