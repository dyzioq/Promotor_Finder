import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { studentApi, mapBackendGroup } from "../../api/studentApi";
import type {
    StudentApi,
    GroupMember,
    ProjectGroup,
    PromoterRequest,
    ApplicationCardPayload,
} from "../../api/studentApi";

export { mapBackendGroup };
export type {
    StudentApi,
    GroupMember,
    ProjectGroup,
    PromoterRequest,
    ApplicationCardPayload,
};

interface StudentContextType {
    currentStudent: StudentApi | null;
    availableStudents: StudentApi[];
    group: ProjectGroup | null;
    setGroup: (group: ProjectGroup | null) => void;
    loadingGroup: boolean;
    selectedTopicId: number | null;
    selectedZgloszenieId: number | null;
    selectTopic: (topicId: number, promotorId?: number) => Promise<void>;
    cancelTopicSelection: () => Promise<void>;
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
        let isMounted = true;

        async function loadInitialData() {
            try {
                const students = await studentApi.getStudents();
                if (!isMounted) return;

                setAvailableStudents(students);
                if (students.length === 0) {
                    setLoadingGroup(false);
                    return;
                }

                const active = students[0];
                setCurrentStudent(active);

                const [studentGroup, zgloszenia, prosby] = await Promise.all([
                    studentApi.getStudentGroup(active.id).catch(() => null),
                    studentApi.getStudentZgloszenia(active.id).catch(() => []),
                    studentApi.getStudentProsby(active.id).catch(() => []),
                ]);

                if (!isMounted) return;

                setGroup(studentGroup);
                setRequests(prosby);

                if (zgloszenia.length > 0) {
                    const last = zgloszenia[zgloszenia.length - 1];
                    setSelectedTopicId(last.tematId);
                    setSelectedZgloszenieId(last.id);
                }
            } catch (err) {
                console.error("Błąd ładowania danych studenta:", err);
            } finally {
                if (isMounted) setLoadingGroup(false);
            }
        }

        loadInitialData();
        return () => {
            isMounted = false;
        };
    }, []);

    const selectTopic = async (topicId: number, promotorId = 1) => {
        setSelectedTopicId(topicId);
        if (!currentStudent) return;

        // Najwyższa średnia w grupie (Math.max) lub średnia indywidualna
        const effectiveGpa =
            group && group.members.length > 0
                ? Math.max(...group.members.map((m) => m.gpa))
                : currentStudent.srednia;

        try {
            const saved = await studentApi.createZgloszenie({
                tematId: topicId,
                promotorId,
                studentId: currentStudent.id,
                grupaId: group ? group.id : null,
                srednia: effectiveGpa,
            });
            setSelectedZgloszenieId(saved.id);
        } catch (err) {
            console.error("Błąd zapisu zgłoszenia:", err);
        }
    };

    const cancelTopicSelection = async () => {
        const idToDelete = selectedZgloszenieId;
        setSelectedTopicId(null);
        setSelectedZgloszenieId(null);

        if (idToDelete) {
            try {
                await studentApi.deleteZgloszenie(idToDelete);
            } catch (err) {
                console.error("Błąd usuwania zgłoszenia:", err);
            }
        }
    };

    const sendRequest = async (req: Omit<PromoterRequest, "id" | "createdAt">) => {
        if (!currentStudent) return;

        try {
            const newReq = await studentApi.createProsba(
                req,
                currentStudent.id,
                group ? group.id : null
            );
            setRequests((prev) => [newReq, ...prev]);
        } catch (err) {
            console.error("Błąd wysyłania prośby:", err);
        }
    };

    const generateApplicationCardPdf = async (payload: ApplicationCardPayload) => {
        if (!currentStudent) return;

        try {
            const pdfUrl = await studentApi.createKartaAndGetPdfUrl({
                ...payload,
                zgloszenieId: selectedZgloszenieId,
                studentId: currentStudent.id,
            });
            window.open(pdfUrl, "_blank");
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