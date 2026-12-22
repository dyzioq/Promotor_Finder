import { apiClient, ApiError } from "./client";
import type { StopienTematu } from "./promotorApi";

export interface StudentApi {
    id: number;
    imie: string;
    nazwisko: string;
    email: string;
    srednia: number;
    kierunek: string;
    stopien: StopienTematu;
    forma: string;
}

export interface GroupMember {
    membershipId: number;
    id: number;
    name: string;
    email: string;
    gpa: number;
    isLeader: boolean;
    status: "confirmed" | "pending";
}

export interface ProjectGroup {
    id: number;
    name: string;
    inviteCode: string;
    isLocked: boolean;
    members: GroupMember[];
}

export interface PromoterRequest {
    id: string;
    promoterId: number;
    topicId?: number;
    type: "increase_group_limit" | "new_topic_slot" | "solo_permission";
    message: string;
    status: "OCZEKUJACA" | "ZAAKCEPTOWANA" | "ODRZUCONA";
    promoterReply?: string | null;
    createdAt: string;
}

export interface ApplicationCardPayload {
    promotorId: number;
    tytulPracy: string;
    typPracy: string;
    kierunek: string;
    promotorNazwa: string;
    autorzy: string;
    zakresPracy: string;
}

export interface BackendGrupaResponse {
    grupa: {
        id: number;
        nazwa: string;
        kodZaproszenia: string;
        zamknieta: boolean;
    };
    czlonkowie: {
        id: number;
        student: StudentApi;
        czyLider: boolean;
        status: "confirmed" | "pending";
    }[];
}

interface BackendProsba {
    id: number;
    promotorId: number;
    studentId: number;
    grupaId?: number | null;
    typ: string;
    wiadomosc: string;
    status: "OCZEKUJACA" | "ZAAKCEPTOWANA" | "ODRZUCONA";
    odpowiedzPromotora?: string | null;
    dataUtworzenia?: string;
}

interface BackendZgloszenie {
    id: number;
    tematId: number;
    promotorId: number;
    studentId: number;
    grupaId?: number | null;
    srednia: number;
    status: string;
}

export interface Promotor {
    id: number;
    tytul: string;
    imie: string;
    nazwisko: string;
    katedra: string;
    domyslnyKierunek?: string;
    pps?: boolean;
    email: string;
    inzWolne: number;
    inzWszystkie: number;
    mgrWolne: number;
    mgrWszystkie: number;
}

export interface Temat {
    id: number;
    tytul: string;
    opis: string;
    kierunek?: string;
    stopien: StopienTematu;
    grupowy: boolean;
    minOsob: number;
    maxOsob: number;
    zarezerwowany: boolean;
    zarezerwowanyDlaEmail?: string | null;
    liczbaChetnych: number;
}

export interface RankingEntry {
    id: number;
    studentId: number;
    grupaId?: number | null;
    srednia: number;
    status: string;
}

export function mapBackendGroup(data: BackendGrupaResponse): ProjectGroup {
    return {
        id: data.grupa.id,
        name: data.grupa.nazwa,
        inviteCode: data.grupa.kodZaproszenia,
        isLocked: data.grupa.zamknieta,
        members: data.czlonkowie.map((c) => ({
            membershipId: c.id,
            id: c.student.id,
            name: `${c.student.imie} ${c.student.nazwisko}`,
            email: c.student.email,
            gpa: c.student.srednia,
            isLeader: c.czyLider,
            status: c.status,
        })),
    };
}

function mapProsbaTypeFromBackend(typ: string): PromoterRequest["type"] {
    if (typ === "ZWIEKSZENIE_LIMITU") return "increase_group_limit";
    if (typ === "SOLO_PERMISSION") return "solo_permission";
    return "new_topic_slot";
}

function mapProsbaTypeToBackend(type: PromoterRequest["type"]): string {
    if (type === "increase_group_limit") return "ZWIEKSZENIE_LIMITU";
    if (type === "solo_permission") return "SOLO_PERMISSION";
    return "DODATKOWY_SLOT";
}

export const studentApi = {
    getStudents: () => apiClient.get<StudentApi[]>("/studenci"),
    getPromoters: () => apiClient.get<Promotor[]>("/promotorzy"),

    getStudentGroup: async (studentId: number): Promise<ProjectGroup | null> => {
        try {
            const data = await apiClient.get<BackendGrupaResponse | null>(
                `/grupy/student/${studentId}`
            );
            return data ? mapBackendGroup(data) : null;
        } catch (err) {
            if (err instanceof ApiError && err.status === 404) {
                return null;
            }
            throw err;
        }
    },

    getStudentZgloszenia: (studentId: number) =>
        apiClient.get<BackendZgloszenie[]>(`/zgloszenia/student/${studentId}`),

    createZgloszenie: (payload: {
        tematId: number;
        studentId: number;
    }) => apiClient.post<BackendZgloszenie>("/zgloszenia", payload),

    deleteZgloszenie: (zgloszenieId: number) =>
        apiClient.delete<void>(`/zgloszenia/${zgloszenieId}`),

   getStudentProsby: async (studentId: number): Promise<PromoterRequest[]> => {
        const list = await apiClient.get<BackendProsba[]>(`/prosby/student/${studentId}`);
        return list.map((p) => ({
            id: String(p.id),
            promoterId: p.promotorId,
            type: mapProsbaTypeFromBackend(p.typ),
            message: p.wiadomosc,
            status: p.status ?? "OCZEKUJACA",
            promoterReply: p.odpowiedzPromotora ?? null,
            createdAt: p.dataUtworzenia
                ? new Date(p.dataUtworzenia).toLocaleTimeString()
                : "",
        }));
    },

    // 2. Dodaj wewnątrz obiektu `export const studentApi = { ... }`:
    getPromoterById: async (promoterId: number): Promise<Promotor | null> => {
        try {
            return await apiClient.get<Promotor>(`/promotorzy/${promoterId}`);
        } catch (err) {
            if (err instanceof ApiError && err.status === 404) {
                return null;
            }
            throw err;
        }
    },

    getTopicsByPromoter: (
        promoterId: number,
        degree?: StopienTematu,
        kierunek?: string
    ) => {
        const params = new URLSearchParams();
        if (degree) {
            params.set("stopien", degree);
        }
        if (kierunek) {
            params.set("kierunek", kierunek);
        }
        return apiClient.get<Temat[]>(
            `/tematy/promotor/${promoterId}?${params.toString()}`
        );
    },

    getTopicRanking: (topicId: number) =>
        apiClient.get<RankingEntry[]>(`/zgloszenia/temat/${topicId}`),

    createProsba: async (
        req: Omit<PromoterRequest, "id" | "createdAt" | "status" | "promoterReply">,
        studentId: number,
        grupaId: number | null
    ): Promise<PromoterRequest> => {
        const saved = await apiClient.post<BackendProsba>("/prosby", {
            promotorId: req.promoterId,
            studentId,
            grupaId,
            typ: mapProsbaTypeToBackend(req.type),
            wiadomosc: req.message,
        });

        return {
            ...req,
            id: String(saved.id),
            status: saved.status ?? "OCZEKUJACA",
            promoterReply: saved.odpowiedzPromotora ?? null,
            createdAt: saved.dataUtworzenia
                ? new Date(saved.dataUtworzenia).toLocaleTimeString()
                : new Date().toLocaleTimeString(),
        };
    },

    createKartaAndDownloadPdf: async (
        payload: ApplicationCardPayload & {
            zgloszenieId: number | null;
            studentId: number;
        }
    ): Promise<Blob> => {
        const saved = await apiClient.post<{ id: number }>("/karty", payload);
        return apiClient.getBlob(`/karty/${saved.id}/pdf`);
    },

    downloadApplicationCardPdf: (cardId: number) =>
        apiClient.getBlob(`/karty/${cardId}/pdf`),

    createGroup: async (nazwa: string, liderId: number): Promise<ProjectGroup> => {
        const data = await apiClient.post<BackendGrupaResponse>("/grupy", {
            nazwa,
            liderId,
        });
        return mapBackendGroup(data);
    },

    joinGroup: async (kodZaproszenia: string, studentId: number): Promise<ProjectGroup> => {
        const data = await apiClient.post<BackendGrupaResponse>("/grupy/dolacz", {
            kodZaproszenia,
            studentId,
        });
        return mapBackendGroup(data);
    },

    inviteToGroup: async (groupId: number, studentId: number): Promise<ProjectGroup> => {
        const data = await apiClient.post<BackendGrupaResponse>(`/grupy/${groupId}/zapros`, {
            studentId,
        });
        return mapBackendGroup(data);
    },

    removeGroupMember: (membershipId: number) =>
        apiClient.delete<void>(`/grupy/czlonek/${membershipId}`),

    toggleGroupMemberStatus: async (membershipId: number): Promise<ProjectGroup> => {
        const data = await apiClient.patch<BackendGrupaResponse>(
            `/grupy/czlonek/${membershipId}/status`
        );
        return mapBackendGroup(data);
    },

    toggleGroupLock: async (groupId: number): Promise<ProjectGroup> => {
        const data = await apiClient.patch<BackendGrupaResponse>(`/grupy/${groupId}/zamknij`);
        return mapBackendGroup(data);
    },

    deleteGroup: (groupId: number) =>
        apiClient.delete<void>(`/grupy/${groupId}`),

    getApplicationCardData: async (
        studentId: number,
        selectedTopicId: number
    ): Promise<{ promoter: Promotor | null; topic: Temat | null }> => {
        const zgloszenia = await studentApi.getStudentZgloszenia(studentId);
        const matching = [...zgloszenia]
            .reverse()
            .find((z) => z.tematId === selectedTopicId);

        const promotorId = matching?.promotorId ?? 1;

        const [promoter, topics] = await Promise.all([
            studentApi.getPromoterById(promotorId),
            studentApi.getTopicsByPromoter(promotorId).catch(() => [] as Temat[]),
        ]);

        const topic = topics.find((t) => t.id === selectedTopicId) ?? null;

        return { promoter, topic };
    },

    getSelectedTopicTitle: async (
        studentId: number,
        selectedTopicId: number
    ): Promise<string> => {
        const zgloszenia = await studentApi.getStudentZgloszenia(studentId);
        const matching = [...zgloszenia]
            .reverse()
            .find((z) => z.tematId === selectedTopicId);

        const promotorId = matching?.promotorId ?? 1;

        const topics = await studentApi
            .getTopicsByPromoter(promotorId)
            .catch(() => [] as Temat[]);

        const found = topics.find((t) => t.id === selectedTopicId);
        return found ? found.tytul : `Temat #${selectedTopicId}`;
    },
};