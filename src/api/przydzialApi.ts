import { apiClient } from "./client";
import type { StopienTematu } from "./promotorApi";

export interface KandydatPrzydzialu {
    zgloszenieId: number;
    studentId: number;
    grupa: boolean;
    nazwa: string;
    czlonkowie: { id: number; nazwa: string; srednia: number }[];
    srednia: number;
    data: string | null;
    status: "OCZEKUJACE" | "ZAAKCEPTOWANE" | "ODRZUCONE";
}

export interface TematPrzydzialu {
    id: number;
    tytul: string;
    promotorId: number;
    promotor: string;
    stopien: StopienTematu;
    kierunek: string;
    grupowy: boolean;
    minOsob: number;
    maxOsob: number;
    przydzieloneZgloszenieId: number | null;
    kandydaci: KandydatPrzydzialu[];
}

export interface NieprzydzielonyStudent {
    id: number;
    nazwa: string;
    email: string;
    kierunek: string;
    stopien: string;
    forma: string;
    srednia: number;
    grupa: string | null;
    liczbaOsob: number;
}

export interface MiejscaPromotora {
    promotorId: number;
    promotor: string;
    katedra: string | null;
    inzWolne: number;
    inzWszystkie: number;
    mgrWolne: number;
    mgrWszystkie: number;
}

export interface StanPrzydzialu {
    tematy: TematPrzydzialu[];
    nieprzydzieleni: NieprzydzielonyStudent[];
    miejsca: MiejscaPromotora[];
}

export const przydzialApi = {
    getStan: () => apiClient.get<StanPrzydzialu>("/admin/przydzial"),

    przydziel: (tematId: number, studentId: number) =>
        apiClient.post<StanPrzydzialu>("/admin/przydzial", { tematId, studentId }),

    cofnij: (zgloszenieId: number) =>
        apiClient.delete<StanPrzydzialu>(`/admin/przydzial/${zgloszenieId}`),
};
