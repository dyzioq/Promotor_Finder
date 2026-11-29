import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";

const API_BASE = "http://localhost:8080/api";

export interface StudentApi {
    id: number;
    imie: string;
    nazwisko: string;
    email: string;
    srednia: number;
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

interface BackendGrupaResponse {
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
    status: string;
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

interface StudentContextType {
    currentStudent: StudentApi | null;
    availableStudents: StudentApi[];
    group: ProjectGroup | null;
    setGroup: (group: ProjectGroup | null) => void;
    loadingGroup: boolean;
    selectedTopicId: number | null;
    selectedZgloszenieId: number | null;
    selectTopic: (topicId: number, promoterId?: number) => Promise<void>;
    cancelTopicSelection: () => void;
    requests: PromoterRequest[];
    sendRequest: (req: Omit<PromoterRequest, "id" | "createdAt">) => Promise<void>;
    generateApplicationCardPdf: (payload: ApplicationCardPayload) => Promise<void>;
}

const StudentContext = createContext<StudentContextType | undefined>(undefined);

export function StudentProvider({ children }: { children: ReactNode }) {
    const [currentStudent, setCurrentStudent] = useState<StudentApi | null>(null);
    const [availableStudents, setAvailableStudents] = useState<StudentApi[]>([]);
    const [group, setGroup] = useState<ProjectGroup | null>(null);
    const [loadingGroup, setLoadingGroup] = useState(true);

    const [selectedTopicId, setSelectedTopicId] = useState<number | null>(null);
    const [selectedZgloszenieId, setSelectedZgloszenieId] = useState<number | null>(null);
    const [requests, setRequests] = useState<PromoterRequest[]>([]);

    useEffect(() => {
        fetch(`${API_BASE}/studenci`)
            .then((res) => res.json())
            .then(async (students: StudentApi[]) => {
                setAvailableStudents(students);
                if (students.length === 0) {
                    setLoadingGroup(false);
                    return;
                }
                const active = students[0];
                setCurrentStudent(active);

                // 1. Pobierz grupę studenta
                const groupPromise = fetch(`${API_BASE}/grupy/student/${active.id}`)
                    .then((res) => (res.status === 204 || !res.ok ? null : res.json()))
                    .then((data: BackendGrupaResponse | null) => {
                        setGroup(data ? mapBackendGroup(data) : null);
                    });

                // 2. Pobierz zapisane zgłoszenia studenta
                const zgloszeniaPromise = fetch(`${API_BASE}/zgloszenia/student/${active.id}`)
                    .then((res) => (res.ok ? res.json() : []))
                    .then((list: BackendZgloszenie[]) => {
                        if (list.length > 0) {
                            const last = list[list.length - 1];
                            setSelectedTopicId(last.tematId);
                            setSelectedZgloszenieId(last.id);
                        }
                    });

                // 3. Pobierz zapisane prośby studenta
                const prosbyPromise = fetch(`${API_BASE}/prosby/student/${active.id}`)
                    .then((res) => (res.ok ? res.json() : []))
                    .then((list: BackendProsba[]) => {
                        setRequests(
                            list.map((p) => ({
                                id: String(p.id),
                                promoterId: p.promotorId,
                                type: mapProsbaTypeFromBackend(p.typ),
                                message: p.wiadomosc,
                                createdAt: p.dataUtworzenia
                                    ? new Date(p.dataUtworzenia).toLocaleTimeString()
                                    : "",
                            }))
                        );
                    });

                await Promise.all([groupPromise, zgloszeniaPromise, prosbyPromise]);
                setLoadingGroup(false);
            })
            .catch(() => setLoadingGroup(false));
    }, []);

    const selectTopic = async (topicId: number, promoterId = 1) => {
        setSelectedTopicId(topicId);
        if (!currentStudent) return;

        // Oblicz średnią grupy (jeśli student jest w grupie) lub indywidualną
        const avgGpa =
            group && group.members.length > 0
                ? Number(
                      (
                          group.members.reduce((sum, m) => sum + m.gpa, 0) /
                          group.members.length
                      ).toFixed(2)
                  )
                : currentStudent.srednia;

        try {
            const res = await fetch(`${API_BASE}/zgloszenia`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    tematId: topicId,
                    promoterId,
                    studentId: currentStudent.id,
                    grupaId: group ? group.id : null,
                    srednia: avgGpa,
                }),
            });
            if (res.ok) {
                const saved: BackendZgloszenie = await res.json();
                setSelectedZgloszenieId(saved.id);
            }
        } catch (err) {
            console.error("Błąd zapisu zgłoszenia:", err);
        }
    };

    const cancelTopicSelection = () => {
        setSelectedTopicId(null);
        setSelectedZgloszenieId(null);
    };

    const sendRequest = async (req: Omit<PromoterRequest, "id" | "createdAt">) => {
        if (!currentStudent) return;

        try {
            const res = await fetch(`${API_BASE}/prosby`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    promotorId: req.promoterId,
                    studentId: currentStudent.id,
                    grupaId: group ? group.id : null,
                    typ: mapProsbaTypeToBackend(req.type),
                    wiadomosc: req.message,
                }),
            });

            if (res.ok) {
                const saved: BackendProsba = await res.json();
                const newReq: PromoterRequest = {
                    ...req,
                    id: String(saved.id),
                    createdAt: saved.dataUtworzenia
                        ? new Date(saved.dataUtworzenia).toLocaleTimeString()
                        : new Date().toLocaleTimeString(),
                };
                setRequests((prev) => [newReq, ...prev]);
            }
        } catch (err) {
            console.error("Błąd wysyłania prośby:", err);
        }
    };

    const generateApplicationCardPdf = async (payload: ApplicationCardPayload) => {
        if (!currentStudent) return;

        try {
            const res = await fetch(`${API_BASE}/karty`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...payload,
                    zgloszenieId: selectedZgloszenieId,
                    studentId: currentStudent.id,
                }),
            });

            if (res.ok) {
                const saved = await res.json();
                window.open(`${API_BASE}/karty/${saved.id}/pdf`, "_blank");
            }
        } catch (err) {
            console.error("Błąd generowania Karty Zgłoszenia:", err);
        }
    };

    return (
        <StudentContext.Provider
            value={{
                currentStudent,
                availableStudents,
                group,
                setGroup,
                loadingGroup,
                selectedTopicId,
                selectedZgloszenieId,
                selectTopic,
                cancelTopicSelection,
                requests,
                sendRequest,
                generateApplicationCardPdf,
            }}
        >
            {children}
        </StudentContext.Provider>
    );
}

export function useStudent() {
    const context = useContext(StudentContext);
    if (!context) {
        throw new Error("useStudent musi być użyty wewnątrz StudentProvider");
    }
    return context;
}