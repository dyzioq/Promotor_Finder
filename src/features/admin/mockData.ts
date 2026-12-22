export type StageStatus = "completed" | "active" | "upcoming";

export interface RecruitmentStage {
    id: number;
    code: string;
    name: string;
    description: string;
    startDate: string;
    endDate: string;
    status: StageStatus;
}

export interface AdminPromoterLimit {
    id: number;
    degree: string;
    name: string;
    department: string;
    email: string;
    limitInz: number;
    limitMgr: number;
    usedInz: number;
    usedMgr: number;
}

export interface AdminStudentRecord {
    id: number;
    indexNumber: string;
    name: string;
    email: string;
    degreeType: "inż" | "mgr";
    studyField: string;
    gpa: number;
    hasTopic: boolean;
}

export const INITIAL_STAGES: RecruitmentStage[] = [
    {
        id: 1,
        code: "STAGE_1_TOPICS",
        name: "Etap 1: Zgłaszanie tematów przez promotorów",
        description:
            "Promotorzy dodają tematy prac inżynierskich i magisterskich w ramach przydzielonych limitów oraz wprowadzają ewentualne rezerwacje.",
        startDate: "2026-10-01",
        endDate: "2026-10-20",
        status: "completed",
    },
    {
        id: 2,
        code: "STAGE_2_GROUPS_AND_SELECTION",
        name: "Etap 2: Tworzenie grup i wybór tematów",
        description:
            "Studenci zakładają i zatwierdzają grupy projektowe, wybierają tematy u promotorów oraz wysyłają prośby o zmiany limitów.",
        startDate: "2026-10-21",
        endDate: "2026-11-30",
        status: "active",
    },
    {
        id: 3,
        code: "STAGE_3_ALLOCATION",
        name: "Etap 3: Rozstrzygnięcie konkursu średnich i tura dodatkowa",
        description:
            "Automatyczne przydzielenie spornych tematów na podstawie najwyższej średniej ocen (indywidualnej lub max w grupie) oraz uwolnienie miejsc dla pozostałych.",
        startDate: "2026-12-01",
        endDate: "2026-12-10",
        status: "upcoming",
    },
    {
        id: 4,
        code: "STAGE_4_CARDS",
        name: "Etap 4: Wypełnianie i zatwierdzanie kart zgłoszeń",
        description:
            "Studenci uzupełniają karty zgłoszeń prac dyplomowych, promotorzy przypisują recenzentów i zatwierdzają dokumenty do eksportu PDF.",
        startDate: "2026-12-11",
        endDate: "2026-12-22",
        status: "upcoming",
    },
];

export const INITIAL_PROMOTER_LIMITS: AdminPromoterLimit[] = [
    {
        id: 1,
        degree: "dr hab. inż.",
        name: "Jan Kowalski",
        department: "Katedra Informatyki (RAu1)",
        email: "jan.kowalski@polsl.pl",
        limitInz: 4,
        limitMgr: 3,
        usedInz: 2,
        usedMgr: 1,
    },
    {
        id: 2,
        degree: "dr inż.",
        name: "Anna Nowak",
        department: "Katedra Matematyki (RAu2)",
        email: "anna.nowak@polsl.pl",
        limitInz: 3,
        limitMgr: 2,
        usedInz: 1,
        usedMgr: 0,
    },
    {
        id: 3,
        degree: "prof. dr hab. inż.",
        name: "Piotr Wiśniewski",
        department: "Katedra Informatyki (RAu1)",
        email: "piotr.wisniewski@polsl.pl",
        limitInz: 2,
        limitMgr: 4,
        usedInz: 0,
        usedMgr: 2,
    },
];

export const INITIAL_STUDENTS: AdminStudentRecord[] = [
    {
        id: 1001,
        indexNumber: "304512",
        name: "Paweł Nowak",
        email: "pawel.nowak@polsl.pl",
        degreeType: "inż",
        studyField: "Informatyka",
        gpa: 4.5,
        hasTopic: true,
    },
    {
        id: 1002,
        indexNumber: "304589",
        name: "Marek Zając",
        email: "marek.zajac@polsl.pl",
        degreeType: "inż",
        studyField: "Informatyka",
        gpa: 4.2,
        hasTopic: true,
    },
    {
        id: 1003,
        indexNumber: "298114",
        name: "Katarzyna Wójcik",
        email: "k.wojcik@polsl.pl",
        degreeType: "mgr",
        studyField: "Informatyka",
        gpa: 4.8,
        hasTopic: false,
    },
    {
        id: 1004,
        indexNumber: "305021",
        name: "Tomasz Lewandowski",
        email: "t.lewandowski@polsl.pl",
        degreeType: "inż",
        studyField: "IDiSI",
        gpa: 3.9,
        hasTopic: false,
    },
];
