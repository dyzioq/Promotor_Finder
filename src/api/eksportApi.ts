import { apiClient } from "./client";

export type RaportId = "tematy" | "grupy" | "recenzenci" | "limity";
export type FormatEksportu = "xlsx" | "csv";

export const eksportApi = {
    pobierz: (raport: RaportId, format: FormatEksportu, katedra?: string) => {
        const params = new URLSearchParams({ format });
        if (katedra) params.set("katedra", katedra);
        return apiClient.getBlob(`/eksport/${raport}?${params.toString()}`);
    },
};
