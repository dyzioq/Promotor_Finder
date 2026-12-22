import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { studentApi, mapBackendGroup } from "../../api/studentApi";
import { harmonogramApi } from "../../api/harmonogramApi";
import { useAuth } from "../auth/AuthContext";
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
    /** Zwraca false, gdy serwer odrzucił zapis (użytkownik widzi powód). */
    selectTopic: (topicId: number) => Promise<boolean>;
    cancelTopicSelection: () => Promise<void>;
    requests: PromoterRequest[];
    sendRequest: (
        req: Omit<PromoterRequest, "id" | "createdAt" | "status" | "promoterReply">
    ) => Promise<boolean>;
    /** Czy trwa Etap 2 (tworzenie grup i zapisy). */
    enrollmentOpen: boolean;
    generateApplicationCardPdf: (payload: ApplicationCardPayload) => Promise<void>;
}

function showError(err: unknown, fallback: string) {
    console.error(fallback, err);
    alert(err instanceof Error ? err.message : fallback);
}

const StudentContext = createContext<StudentContextType | undefined>(undefined);

export function StudentProvider({ children }: { children: ReactNode }) {
    const { user } = useAuth();
    const [currentStudent, setCurrentStudent] = useState<StudentApi | null>(null);
    const [availableStudents, setAvailableStudents] = useState<StudentApi[]>([]);
    const [group, setGroup] = useState<ProjectGroup | null>(null);
    const [loadingGroup, setLoadingGroup] = useState(true);

    const [selectedTopicId, setSelectedTopicId] = useState<number | null>(null);
    const [selectedZgloszenieId, setSelectedZgloszenieId] = useState<number | null>(null);
    const [requests, setRequests] = useState<PromoterRequest[]>([]);
    const [enrollmentOpen, setEnrollmentOpen] = useState(true);

    useEffect(() => {
        harmonogramApi
            .getHarmonogram()
            .then((h) =>
                setEnrollmentOpen(!h.wymuszajEtapy || h.aktualnyEtap === "ETAP_2_ZAPISY")
            )
            .catch(() => {}); // bez harmonogramu decyduje serwer
    }, []);

    useEffect(() => {
        if (!user?.studentId) {
            setCurrentStudent(null);
            setGroup(null);
            setRequests([]);
            setSelectedTopicId(null);
            setSelectedZgloszenieId(null);
            setLoadingGroup(false);
            return;
        }

        let isMounted = true;
        setLoadingGroup(true);

        async function loadInitialData() {
            try {
                const students = await studentApi.getStudents();
                if (!isMounted) return;

                setAvailableStudents(students);

                const loggedStudent =
                    students.find((s) => s.id === user?.studentId) ?? null;
                setCurrentStudent(loggedStudent);

                if (!loggedStudent) {
                    setGroup(null);
                    setRequests([]);
                    setSelectedTopicId(null);
                    setSelectedZgloszenieId(null);
                    return;
                }

                const [studentGroup, zgloszenia, prosby] = await Promise.all([
                    studentApi.getStudentGroup(loggedStudent.id).catch(() => null),
                    studentApi.getStudentZgloszenia(loggedStudent.id).catch(() => []),
                    studentApi.getStudentProsby(loggedStudent.id).catch(() => []),
                ]);

                if (!isMounted) return;

                setGroup(studentGroup);
                setRequests(prosby);

                if (zgloszenia.length > 0) {
                    const last = zgloszenia[zgloszenia.length - 1];
                    setSelectedTopicId(last.tematId);
                    setSelectedZgloszenieId(last.id);
                } else {
                    setSelectedTopicId(null);
                    setSelectedZgloszenieId(null);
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
    }, [user?.studentId]);

    const selectTopic = async (topicId: number) => {
        if (!currentStudent) return false;

        try {
            // Grupę i średnią ustala serwer na podstawie tematu
            const saved = await studentApi.createZgloszenie({
                tematId: topicId,
                studentId: currentStudent.id,
            });
            setSelectedTopicId(topicId);
            setSelectedZgloszenieId(saved.id);
            return true;
        } catch (err) {
            showError(err, "Nie udało się zapisać na temat.");
            return false;
        }
    };

    const cancelTopicSelection = async () => {
        if (selectedZgloszenieId) {
            try {
                await studentApi.deleteZgloszenie(selectedZgloszenieId);
            } catch (err) {
                showError(err, "Nie udało się zrezygnować z tematu.");
                return;
            }
        }
        setSelectedTopicId(null);
        setSelectedZgloszenieId(null);
    };

    const sendRequest = async (
        req: Omit<PromoterRequest, "id" | "createdAt" | "status" | "promoterReply">
    ) => {
        if (!currentStudent) return false;

        try {
            const newReq = await studentApi.createProsba(
                req,
                currentStudent.id,
                group ? group.id : null
            );
            setRequests((prev) => [newReq, ...prev]);
            return true;
        } catch (err) {
            showError(err, "Nie udało się wysłać prośby.");
            return false;
        }
    };

    const generateApplicationCardPdf = async (payload: ApplicationCardPayload) => {
        if (!currentStudent) return;

        try {
            const pdfBlob = await studentApi.createKartaAndDownloadPdf({
                ...payload,
                zgloszenieId: selectedZgloszenieId,
                studentId: currentStudent.id,
            });

            const blobUrl = URL.createObjectURL(pdfBlob);
            window.open(blobUrl, "_blank", "noopener,noreferrer");
            setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
        } catch (err) {
            showError(err, "Nie udało się wygenerować Karty Zgłoszenia.");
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
                enrollmentOpen,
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