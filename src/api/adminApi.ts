import { apiClient } from "./client";

export interface PromotorAdmin {
    id: number;
    tytul: string;
    imie: string;
    nazwisko: string;
    katedra: string;
    domyslnyKierunek: string;
    pps: boolean;
    kierownikKatedry: boolean;
    samodzielny?: boolean;
    pelnaNazwa?: string;
    email: string;
    inzWolne: number;
    inzWszystkie: number;
    mgrWolne: number;
    mgrWszystkie: number;
}

export function formatPromoterName(p: {
    tytul?: string | null;
    imie?: string | null;
    nazwisko?: string | null;
    pps?: boolean;
}): string {
    const base = [p.tytul, p.imie, p.nazwisko]
        .filter((part): part is string => Boolean(part && part.trim()))
        .map((part) => part.trim())
        .join(" ");
    return p.pps ? `${base}, prof. PŚ` : base;
}

export interface StudentAdmin {
    id: number;
    imie: string;
    nazwisko: string;
    email: string;
    srednia: number;
    kierunek: string;
    stopien: string; // "inż" | "lic" | "mgr"
    forma: string;   // "stacjonarne" | "niestacjonarne"
}

export interface AdminAccount {
    id: number;
    imie: string;
    nazwisko: string;
    email: string;
    aktywny: boolean;
}

export interface ImportResult {
    added: number;
    updated: number;
    skipped: number;
    message: string;
}

export const adminApi = {
    // Promotorzy
    getPromoters: () => apiClient.get<PromotorAdmin[]>("/admin/users/promotorzy"),

    createPromoter: (data: Omit<PromotorAdmin, "id" | "samodzielny">) =>
        apiClient.post<PromotorAdmin>("/admin/users/promotorzy", data),

    updatePromoter: (id: number, data: Omit<PromotorAdmin, "id" | "samodzielny">) =>
        apiClient.put<PromotorAdmin>(`/admin/users/promotorzy/${id}`, data),

    deletePromoter: (id: number) =>
        apiClient.delete<{ message: string }>(`/admin/users/promotorzy/${id}`),

    setDepartmentLimits: (katedra: string, inzLimit: number, mgrLimit: number) =>
        apiClient.patch<{ updatedCount: number; message: string }>(
            "/admin/users/promotorzy/limity-katedra",
            { katedra, inzLimit, mgrLimit }
        ),

    importPromoters: (file: File, defaultInzLimit: number, defaultMgrLimit: number) => {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("defaultInzLimit", String(defaultInzLimit));
        formData.append("defaultMgrLimit", String(defaultMgrLimit));
        return apiClient.postFormData<ImportResult>("/admin/users/promotorzy/import", formData);
    },

    // Studenci
    getStudents: () => apiClient.get<StudentAdmin[]>("/admin/users/studenci"),

    createStudent: (data: Omit<StudentAdmin, "id">) =>
        apiClient.post<StudentAdmin>("/admin/users/studenci", data),

    updateStudent: (id: number, data: Omit<StudentAdmin, "id">) =>
        apiClient.put<StudentAdmin>(`/admin/users/studenci/${id}`, data),

    deleteStudent: (id: number) =>
        apiClient.delete<{ message: string }>(`/admin/users/studenci/${id}`),

    deleteStudentList: (kierunek: string, stopien: string, forma: string) => {
        const params = new URLSearchParams({ kierunek, stopien, forma });
        return apiClient.delete<{ deletedCount: number; message: string }>(
            `/admin/users/studenci/lista?${params.toString()}`
        );
    },

    importStudents: (
        file: File,
        kierunek: string,
        stopien: string,
        forma: string,
        replaceExisting: boolean
    ) => {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("kierunek", kierunek);
        formData.append("stopien", stopien);
        formData.append("forma", forma);
        formData.append("replaceExisting", String(replaceExisting));
        return apiClient.postFormData<ImportResult>("/admin/users/studenci/import", formData);
    },

    // Administratorzy
    getAdmins: () => apiClient.get<AdminAccount[]>("/admin/users/admini"),

    createAdmin: (data: { imie: string; nazwisko: string; email: string; haslo: string }) =>
        apiClient.post<AdminAccount>("/admin/users/admini", data),

    deleteAdmin: (id: number) =>
        apiClient.delete<{ message: string }>(`/admin/users/admini/${id}`),
};