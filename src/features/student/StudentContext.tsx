import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";

export interface StudentApi {
    id: number;
    imie: string;
    nazwisko: string;
    email: string;
    srednia: number;
}

export interface GroupMember {
    membershipId: number; // ID rekordu w tabeli czlonkowie_grupy
    id: number;           // ID studenta z tabeli studenci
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

interface StudentContextType {
    currentStudent: StudentApi | null;
    availableStudents: StudentApi[];
    group: ProjectGroup | null;
    setGroup: (group: ProjectGroup | null) => void;
    loadingGroup: boolean;
    selectedTopicId: number | null;
    selectTopic: (topicId: number) => void;
    cancelTopicSelection: () => void;
    requests: PromoterRequest[];
    sendRequest: (req: Omit<PromoterRequest, "id" | "createdAt">) => void;
}

const StudentContext = createContext<StudentContextType | undefined>(undefined);

export function StudentProvider({ children }: { children: ReactNode }) {
    const [currentStudent, setCurrentStudent] = useState<StudentApi | null>(null);
    const [availableStudents, setAvailableStudents] = useState<StudentApi[]>([]);
    const [group, setGroup] = useState<ProjectGroup | null>(null);
    const [loadingGroup, setLoadingGroup] = useState(true);

    const [selectedTopicId, setSelectedTopicId] = useState<number | null>(null);
    const [requests, setRequests] = useState<PromoterRequest[]>([]);

    useEffect(() => {
        fetch("http://localhost:8080/api/studenci")
            .then((res) => res.json())
            .then((students: StudentApi[]) => {
                setAvailableStudents(students);
                if (students.length === 0) {
                    setLoadingGroup(false);
                    return;
                }
                const active = students[0];
                setCurrentStudent(active);

                return fetch(`http://localhost:8080/api/grupy/student/${active.id}`)
                    .then((res) => (res.status === 204 || !res.ok ? null : res.json()))
                    .then((data: BackendGrupaResponse | null) => {
                        setGroup(data ? mapBackendGroup(data) : null);
                        setLoadingGroup(false);
                    });
            })
            .catch(() => setLoadingGroup(false));
    }, []);

    const selectTopic = (topicId: number) => {
        setSelectedTopicId(topicId);
    };

    const cancelTopicSelection = () => {
        setSelectedTopicId(null);
    };

    const sendRequest = (req: Omit<PromoterRequest, "id" | "createdAt">) => {
        const newReq: PromoterRequest = {
            ...req,
            id: `REQ-${Date.now()}`,
            createdAt: new Date().toLocaleTimeString(),
        };
        setRequests((prev) => [newReq, ...prev]);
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
                selectTopic,
                cancelTopicSelection,
                requests,
                sendRequest,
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