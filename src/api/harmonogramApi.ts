import { apiClient } from "./client";

export type EtapSystemu =
    | "PRZYGOTOWANIE"
    | "ETAP_1_TEMATY"
    | "ETAP_1_5_RMS1"
    | "ETAP_2_ZAPISY"
    | "ETAP_3_PRZYDZIAL"
    | "ZAKONCZONY";

export type StatusTematu = "OCZEKUJE" | "ZATWIERDZONY" | "DO_POPRAWY";

export interface EtapOption {
    kod: EtapSystemu;
    nazwa: string;
}

export interface HarmonogramDto {
    aktualnyEtap: EtapSystemu;
    nazwaEtapu: string;
    dataOd: string | null;
    dataDo: string | null;
    komunikat: string | null;
    wymuszajEtapy: boolean;
    dostepneEtapy: EtapOption[];
}

export interface UpdateHarmonogramRequest {
    aktualnyEtap: EtapSystemu;
    dataOd: string | null;
    dataDo: string | null;
    komunikat: string | null;
    wymuszajEtapy: boolean;
}

export interface TematWeryfikacja {
    id: number;
    tytul: string;
    opis: string;
    kierunek: string;
    stopien: string;
    grupowy: boolean;
    minOsob: number;
    maxOsob: number;
    statusWeryfikacji: StatusTematu;
    komentarzKierownika: string | null;
    recenzent?: { id: number; pelnaNazwa?: string } | null;
    promotor: {
        id: number;
        tytul: string;
        imie: string;
        nazwisko: string;
        katedra: string;
        pps: boolean;
        kierownikKatedry: boolean;
        email: string;
    };
}

export const harmonogramApi = {
    getHarmonogram: () => apiClient.get<HarmonogramDto>("/harmonogram"),

    updateHarmonogram: (data: UpdateHarmonogramRequest) =>
        apiClient.put<HarmonogramDto>("/admin/harmonogram", data),

    getTematyKatedry: (katedra?: string) => {
        const query = katedra ? `?katedra=${encodeURIComponent(katedra)}` : "";
        return apiClient.get<TematWeryfikacja[]>(`/kierownik/tematy${query}`);
    },

    ocenTemat: (id: number, status: StatusTematu, komentarz: string) =>
        apiClient.patch<TematWeryfikacja>(`/kierownik/tematy/${id}/decyzja`, {
            status,
            komentarz,
        }),
};