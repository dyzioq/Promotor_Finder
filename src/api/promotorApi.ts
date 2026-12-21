import { apiClient } from "./client";
import type { StatusTematu } from "./harmonogramApi";

export type StopienTematu = "inż" | "lic" | "mgr";

export interface PromotorDto {
    id: number;
    tytul: string;
    imie: string;
    nazwisko: string;
    katedra?: string;
    email: string;
    inzWolne: number;
    inzWszystkie: number;
    mgrWolne: number;
    mgrWszystkie: number;
    domyslnyKierunek?: string;
    pps?: boolean;
    kierownikKatedry?: boolean;
}

export interface TematDto {
    id: number;
    tytul: string;
    opis: string;
    stopien: StopienTematu;
    grupowy: boolean;
    minOsob: number;
    maxOsob: number;
    zarezerwowany: boolean;
    zarezerwowanyDlaEmail?: string | null;
    liczbaChetnych: number;
    kierunek?: string;
    statusWeryfikacji?: StatusTematu;
    komentarzKierownika?: string | null;
    recenzent?: { id: number; pelnaNazwa?: string } | null;
}

export type TematPayload = Omit<TematDto, "id" | "liczbaChetnych" | "recenzent"> & {
    liczbaChetnych?: number;
};
export interface ProsbaDto {
    id: number;
    promotorId: number;
    studentId: number;
    grupaId?: number | null;
    typ: string;
    wiadomosc: string;
    status: "OCZEKUJACA" | "ZAAKCEPTOWANA" | "ODRZUCONA";
    odpowiedzPromotora?: string | null;
    dataUtworzenia: string;
}

export interface KartaZgloszeniaDto {
    id: number;
    zgloszenieId?: number | null;
    studentId: number;
    promotorId: number;
    tytulPracy: string;
    typPracy: string;
    kierunek: string;
    promotorNazwa: string;
    autorzy: string;
    zakresPracy: string;
    status: string; // ROBOCZA, ZLOZONA, DO_POPRAWY, ZATWIERDZONA
    recenzentId?: number | null;
    recenzent?: string | null;
    uwagiPromotora?: string | null;
    dataUtworzenia: string;
}

export const promotorApi = {
    getPromotor: (id: number) =>
        apiClient.get<PromotorDto>(`/promotorzy/${id}`),

    updateLimits: (id: number, inzWszystkie: number, mgrWszystkie: number) =>
        apiClient.patch<PromotorDto>(`/promotorzy/${id}/limity`, {
            inzWszystkie,
            mgrWszystkie,
        }),

    getTopics: (promotorId: number) =>
        apiClient.get<TematDto[]>(`/tematy/promotor/${promotorId}`),

    addTopic: (promotorId: number, payload: TematPayload) =>
        apiClient.post<TematDto>(`/tematy/promotor/${promotorId}`, payload),

    updateTopic: (topicId: number, payload: TematPayload) =>
        apiClient.put<TematDto>(`/tematy/${topicId}`, payload),

    deleteTopic: (topicId: number) =>
        apiClient.delete<void>(`/tematy/${topicId}`),

    releaseReservation: (topicId: number) =>
        apiClient.patch<TematDto>(`/tematy/${topicId}/zwolnij`),

    getAllPromotors: () =>
        apiClient.get<PromotorDto[]>("/promotorzy"),

    getRequests: (promotorId: number) =>
        apiClient.get<ProsbaDto[]>(`/prosby/promotor/${promotorId}`),

    updateRequestStatus: (
        requestId: number,
        status: "OCZEKUJACA" | "ZAAKCEPTOWANA" | "ODRZUCONA",
        odpowiedzPromotora: string | null
    ) =>
        apiClient.patch<ProsbaDto>(`/prosby/${requestId}/status`, {
            status,
            odpowiedzPromotora,
        }),

    getCards: (promotorId: number) =>
        apiClient.get<KartaZgloszeniaDto[]>(`/karty/promotor/${promotorId}`),

    updateCardDecision: (
        cardId: number,
        payload: { status: string; uwagiPromotora?: string | null }
    ) => apiClient.patch<KartaZgloszeniaDto>(`/karty/${cardId}/decyzja`, payload),

    getCardPdfBlob: (cardId: number) =>
        apiClient.getBlob(`/karty/${cardId}/pdf`),
};