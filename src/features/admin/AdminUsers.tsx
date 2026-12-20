import { useCallback, useEffect, useRef, useState } from "react";
import { adminApi, formatPromoterName } from "../../api/adminApi";
import type { AdminAccount, PromotorAdmin, StudentAdmin } from "../../api/adminApi";
import { ApiError } from "../../api/client";

type Tab = "promoters" | "students" | "admins" | "import";

const MAJORS = ["Informatyka", "IDiSI", "Matematyka"];
const DEGREES = ["inż", "lic", "mgr"];
const FORMS = ["stacjonarne", "niestacjonarne"];

const emptyPromoterForm = (): Omit<PromotorAdmin, "id" | "samodzielny" | "pelnaNazwa"> => ({
    tytul: "dr inż.",
    imie: "",
    nazwisko: "",
    katedra: "RMS1",
    domyslnyKierunek: "Informatyka",
    pps: false,
    kierownikKatedry: false,
    email: "",
    inzWolne: 3,
    inzWszystkie: 3,
    mgrWolne: 2,
    mgrWszystkie: 2,
});

const emptyStudentForm = (): Omit<StudentAdmin, "id"> => ({
    imie: "",
    nazwisko: "",
    email: "",
    srednia: 4.0,
    kierunek: "Informatyka",
    stopien: "inż",
    forma: "stacjonarne",
});

function detectStudentMetaFromFilename(filename: string) {
    const lower = filename.toLowerCase();
    let kierunek = "Informatyka";
    if (lower.includes("idisi")) kierunek = "IDiSI";
    else if (lower.includes("mat")) kierunek = "Matematyka";

    let stopien = "inż";
    if (lower.includes("mgr")) stopien = "mgr";
    else if (lower.includes("lic")) stopien = "lic";

    let forma = "stacjonarne";
    if (lower.includes("_ns") || lower.includes("niestac")) forma = "niestacjonarne";

    return { kierunek, stopien, forma };
}

export default function AdminUsers() {
    const [tab, setTab] = useState<Tab>("promoters");
    const [loading, setLoading] = useState(true);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    const [promoters, setPromoters] = useState<PromotorAdmin[]>([]);
    const [students, setStudents] = useState<StudentAdmin[]>([]);
    const [admins, setAdmins] = useState<AdminAccount[]>([]);

    // Filtry promotorów i limity katedry
    const [promoterSearch, setPromoterSearch] = useState("");
    const [promoterDeptFilter, setPromoterDeptFilter] = useState("all");
    const [deptLimitTarget, setDeptLimitTarget] = useState("RMS1");
    const [deptInzLimit, setDeptInzLimit] = useState(3);
    const [deptMgrLimit, setDeptMgrLimit] = useState(2);

    // Formularz promotora (dodawanie / edycja)
    const [editingPromoterId, setEditingPromoterId] = useState<number | null>(null);
    const [showPromoterForm, setShowPromoterForm] = useState(false);
    const [promoterForm, setPromoterForm] = useState(emptyPromoterForm);

    // Filtry studentów
    const [studentSearch, setStudentSearch] = useState("");
    const [studentMajorFilter, setStudentMajorFilter] = useState("all");
    const [studentDegreeFilter, setStudentDegreeFilter] = useState("all");
    const [studentFormFilter, setStudentFormFilter] = useState("all");

    // Formularz studenta (dodawanie / edycja)
    const [editingStudentId, setEditingStudentId] = useState<number | null>(null);
    const [showStudentForm, setShowStudentForm] = useState(false);
    const [studentForm, setStudentForm] = useState(emptyStudentForm);

    // Formularz nowego admina
    const [adminForm, setAdminForm] = useState({ imie: "", nazwisko: "", email: "", haslo: "" });

    // Import plików
    const [promoterFile, setPromoterFile] = useState<File | null>(null);
    const [importDefaultInz, setImportDefaultInz] = useState(3);
    const [importDefaultMgr, setImportDefaultMgr] = useState(2);

    const [studentFile, setStudentFile] = useState<File | null>(null);
    const [importMajor, setImportMajor] = useState("Informatyka");
    const [importDegree, setImportDegree] = useState("inż");
    const [importForma, setImportForma] = useState("stacjonarne");
    const [importReplace, setImportReplace] = useState(false);
    const [importing, setImporting] = useState(false);

    const studentFormRef = useRef<HTMLFormElement>(null);
    const promoterFormRef = useRef<HTMLFormElement>(null);

    useEffect(() => {
        if (showStudentForm) {
            studentFormRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "center",
            });
        }
    }, [showStudentForm, editingStudentId]);

    useEffect(() => {
        if (showPromoterForm) {
            promoterFormRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "center",
            });
        }
    }, [showPromoterForm, editingPromoterId]);

    const notify = (type: "success" | "error", text: string) => {
        setFeedback({ type, text });
    };

    const loadAll = useCallback(async () => {
        setLoading(true);
        try {
            const [p, s, a] = await Promise.all([
                adminApi.getPromoters(),
                adminApi.getStudents(),
                adminApi.getAdmins(),
            ]);
            setPromoters(p);
            setStudents(s);
            setAdmins(a);
        } catch (err) {
            notify("error", err instanceof ApiError ? err.message : "Błąd pobierania danych.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadAll();
    }, [loadAll]);

    const departments = Array.from(
        new Set(["RMS1", "RMS2", "RMS3", ...promoters.map((p) => p.katedra).filter(Boolean)])
    );

    // ===================== AKCJE PROMOTORZY =====================

    const handleSavePromoter = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (editingPromoterId) {
                await adminApi.updatePromoter(editingPromoterId, promoterForm);
                notify("success", "Zaktualizowano dane pracownika i limity.");
            } else {
                await adminApi.createPromoter(promoterForm);
                notify("success", "Dodano nowego pracownika.");
            }
            setShowPromoterForm(false);
            setEditingPromoterId(null);
            setPromoterForm(emptyPromoterForm());
            await loadAll();
        } catch (err) {
            notify("error", err instanceof ApiError ? err.message : "Nie udało się zapisać pracownika.");
        }
    };

    const handleEditPromoter = (p: PromotorAdmin) => {
        setEditingPromoterId(p.id);
        setPromoterForm({
            tytul: p.tytul || "",
            imie: p.imie || "",
            nazwisko: p.nazwisko || "",
            katedra: p.katedra || "RMS1",
            domyslnyKierunek: p.domyslnyKierunek || "Informatyka",
            pps: Boolean(p.pps),
            kierownikKatedry: Boolean(p.kierownikKatedry),
            email: p.email || "",
            inzWolne: p.inzWolne,
            inzWszystkie: p.inzWszystkie,
            mgrWolne: p.mgrWolne,
            mgrWszystkie: p.mgrWszystkie,
        });
        setShowPromoterForm(true);
    };

    const handleDeletePromoter = async (p: PromotorAdmin) => {
        if (!confirm(`Usunąć pracownika ${p.imie} ${p.nazwisko}?`)) return;
        try {
            const res = await adminApi.deletePromoter(p.id);
            notify("success", res.message);
            await loadAll();
        } catch (err) {
            notify("error", err instanceof ApiError ? err.message : "Błąd usuwania pracownika.");
        }
    };

    const handleDepartmentLimits = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await adminApi.setDepartmentLimits(deptLimitTarget, deptInzLimit, deptMgrLimit);
            notify("success", res.message);
            await loadAll();
        } catch (err) {
            notify("error", err instanceof ApiError ? err.message : "Błąd aktualizacji limitów.");
        }
    };

    // ===================== AKCJE STUDENCI =====================

    const handleSaveStudent = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (editingStudentId) {
                await adminApi.updateStudent(editingStudentId, studentForm);
                notify("success", "Zaktualizowano dane studenta.");
            } else {
                await adminApi.createStudent(studentForm);
                notify("success", "Dodano nowego studenta.");
            }
            setShowStudentForm(false);
            setEditingStudentId(null);
            setStudentForm(emptyStudentForm());
            await loadAll();
        } catch (err) {
            notify("error", err instanceof ApiError ? err.message : "Nie udało się zapisać studenta.");
        }
    };

    const handleEditStudent = (s: StudentAdmin) => {
        setEditingStudentId(s.id);
        setStudentForm({
            imie: s.imie,
            nazwisko: s.nazwisko,
            email: s.email,
            srednia: s.srednia,
            kierunek: s.kierunek || "Informatyka",
            stopien: s.stopien || "inż",
            forma: s.forma || "stacjonarne",
        });
        setShowStudentForm(true);
    };

    const handleDeleteStudent = async (s: StudentAdmin) => {
        if (!confirm(`Usunąć studenta ${s.imie} ${s.nazwisko}?`)) return;
        try {
            const res = await adminApi.deleteStudent(s.id);
            notify("success", res.message);
            await loadAll();
        } catch (err) {
            notify("error", err instanceof ApiError ? err.message : "Błąd usuwania studenta.");
        }
    };

    const handleDeleteFilteredList = async () => {
        if (
            studentMajorFilter === "all" ||
            studentDegreeFilter === "all" ||
            studentFormFilter === "all"
        ) {
            notify("error", "Wybierz konkretny kierunek, stopień i formę, aby usunąć całą listę.");
            return;
        }
        if (
            !confirm(
                `Czy na pewno chcesz usunąć WSZYSTKICH studentów z listy: ${studentMajorFilter} / ${studentDegreeFilter} / ${studentFormFilter}?`
            )
        ) {
            return;
        }
        try {
            const res = await adminApi.deleteStudentList(
                studentMajorFilter,
                studentDegreeFilter,
                studentFormFilter
            );
            notify("success", res.message);
            await loadAll();
        } catch (err) {
            notify("error", err instanceof ApiError ? err.message : "Błąd usuwania listy.");
        }
    };

    // ===================== AKCJE ADMINI =====================

    const handleCreateAdmin = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await adminApi.createAdmin(adminForm);
            setAdminForm({ imie: "", nazwisko: "", email: "", haslo: "" });
            notify("success", "Dodano nowe konto administratora.");
            await loadAll();
        } catch (err) {
            notify("error", err instanceof ApiError ? err.message : "Nie udało się dodać admina.");
        }
    };

    const handleDeleteAdmin = async (a: AdminAccount) => {
        if (!confirm(`Usunąć konto administratora ${a.email}?`)) return;
        try {
            const res = await adminApi.deleteAdmin(a.id);
            notify("success", res.message);
            await loadAll();
        } catch (err) {
            notify("error", err instanceof ApiError ? err.message : "Nie udało się usunąć admina.");
        }
    };

    // ===================== AKCJE IMPORT =====================

    const handleImportPromoters = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!promoterFile) return;
        setImporting(true);
        try {
            const res = await adminApi.importPromoters(
                promoterFile,
                importDefaultInz,
                importDefaultMgr
            );
            notify("success", res.message);
            setPromoterFile(null);
            await loadAll();
        } catch (err) {
            notify("error", err instanceof ApiError ? err.message : "Błąd importu pracowników.");
        } finally {
            setImporting(false);
        }
    };

    const handleImportStudents = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!studentFile) return;
        setImporting(true);
        try {
            const res = await adminApi.importStudents(
                studentFile,
                importMajor,
                importDegree,
                importForma,
                importReplace
            );
            notify("success", res.message);
            setStudentFile(null);
            await loadAll();
        } catch (err) {
            notify("error", err instanceof ApiError ? err.message : "Błąd importu studentów.");
        } finally {
            setImporting(false);
        }
    };

    const filteredPromoters = promoters.filter((p) => {
        const q = promoterSearch.toLowerCase();
        const matchesQuery =
            `${p.tytul} ${p.imie} ${p.nazwisko} ${p.email}`.toLowerCase().includes(q);
        const matchesDept = promoterDeptFilter === "all" || p.katedra === promoterDeptFilter;
        return matchesQuery && matchesDept;
    });

    const filteredStudents = students.filter((s) => {
        const q = studentSearch.toLowerCase();
        const matchesQuery = `${s.imie} ${s.nazwisko} ${s.email}`.toLowerCase().includes(q);
        const matchesMajor = studentMajorFilter === "all" || s.kierunek === studentMajorFilter;
        const matchesDegree = studentDegreeFilter === "all" || s.stopien === studentDegreeFilter;
        const matchesForma = studentFormFilter === "all" || s.forma === studentFormFilter;
        return matchesQuery && matchesMajor && matchesDegree && matchesForma;
    });

    const inputClass =
        "w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500";

    if (loading) {
        return (
            <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                Ładowanie danych użytkowników...
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-slate-900">Użytkownicy, limity i pliki danych</h1>
                <p className="text-sm text-slate-500 mt-1">
                    Zarządzanie bazą pracowników, studentów, administratorów oraz import list CSV / Excel.
                </p>
            </div>

            {feedback && (
                <div
                    className={`p-3.5 rounded-xl border text-sm flex items-center justify-between gap-3 ${
                        feedback.type === "success"
                            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                            : "bg-rose-50 border-rose-200 text-rose-800"
                    }`}
                >
                    <span>{feedback.text}</span>
                    <button
                        type="button"
                        onClick={() => setFeedback(null)}
                        className="text-xs font-semibold underline cursor-pointer"
                    >
                        Zamknij
                    </button>
                </div>
            )}

            {/* Zakładki */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
                {[
                    { id: "promoters", label: `Pracownicy i limity (${promoters.length})` },
                    { id: "students", label: `Studenci (${students.length})` },
                    { id: "admins", label: `Administratorzy (${admins.length})` },
                    { id: "import", label: "📥 Import CSV / Excel" },
                ].map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        onClick={() => setTab(item.id as Tab)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                            tab === item.id
                                ? "bg-blue-600 text-white"
                                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            {/* ===================== ZAKŁADKA: PROMOTORZY ===================== */}
            {tab === "promoters" && (
                <div className="space-y-5">
                    {/* Masowe limity na katedrę */}
                    <form
                        onSubmit={handleDepartmentLimits}
                        className="bg-blue-50/60 border border-blue-200 rounded-xl p-4 flex flex-wrap items-end gap-3"
                    >
                        <div className="min-w-[140px]">
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Limity dla katedry
                            </label>
                            <select
                                value={deptLimitTarget}
                                onChange={(e) => setDeptLimitTarget(e.target.value)}
                                className={inputClass}
                            >
                                {departments.map((d) => (
                                    <option key={d} value={d}>
                                        {d}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="w-28">
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Min. inż. / lic.
                            </label>
                            <input
                                type="number"
                                min={0}
                                value={deptInzLimit}
                                onChange={(e) => setDeptInzLimit(Number(e.target.value))}
                                className={inputClass}
                            />
                        </div>
                        <div className="w-28">
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Min. mgr
                            </label>
                            <input
                                type="number"
                                min={0}
                                value={deptMgrLimit}
                                onChange={(e) => setDeptMgrLimit(Number(e.target.value))}
                                className={inputClass}
                            />
                        </div>
                        <button
                            type="submit"
                            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
                        >
                            Ustaw limity w katedrze
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setEditingPromoterId(null);
                                setPromoterForm(emptyPromoterForm());
                                setShowPromoterForm((v) => !v);
                            }}
                            className="ml-auto px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium cursor-pointer"
                        >
                            + Dodaj pracownika
                        </button>
                    </form>

                    {/* Formularz dodawania/edycji pracownika */}
                    {showPromoterForm && (
                        <form
                            ref={promoterFormRef}
                            onSubmit={handleSavePromoter}
                            className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs"
                        >
                            <h3 className="text-base font-bold text-slate-900">
                                {editingPromoterId ? "Edytuj pracownika i indywidualne limity" : "Nowy pracownik"}
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        Stopień / tytuł
                                    </label>
                                    <input
                                        required
                                        value={promoterForm.tytul}
                                        onChange={(e) =>
                                            setPromoterForm({ ...promoterForm, tytul: e.target.value })
                                        }
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        Imię
                                    </label>
                                    <input
                                        required
                                        value={promoterForm.imie}
                                        onChange={(e) =>
                                            setPromoterForm({ ...promoterForm, imie: e.target.value })
                                        }
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        Nazwisko
                                    </label>
                                    <input
                                        required
                                        value={promoterForm.nazwisko}
                                        onChange={(e) =>
                                            setPromoterForm({ ...promoterForm, nazwisko: e.target.value })
                                        }
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        E-mail (@polsl.pl)
                                    </label>
                                    <input
                                        type="email"
                                        required
                                        value={promoterForm.email}
                                        onChange={(e) =>
                                            setPromoterForm({ ...promoterForm, email: e.target.value })
                                        }
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        Katedra
                                    </label>
                                    <input
                                        required
                                        value={promoterForm.katedra}
                                        onChange={(e) =>
                                            setPromoterForm({ ...promoterForm, katedra: e.target.value })
                                        }
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        Domyślny kierunek
                                    </label>
                                    <select
                                        value={promoterForm.domyslnyKierunek}
                                        onChange={(e) =>
                                            setPromoterForm({
                                                ...promoterForm,
                                                domyslnyKierunek: e.target.value,
                                            })
                                        }
                                        className={inputClass}
                                    >
                                        {MAJORS.map((m) => (
                                            <option key={m} value={m}>
                                                {m}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        Limit I st. (może być 0)
                                    </label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={promoterForm.inzWszystkie}
                                        onChange={(e) =>
                                            setPromoterForm({
                                                ...promoterForm,
                                                inzWszystkie: Number(e.target.value),
                                            })
                                        }
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                                        Limit II st. (może być 0)
                                    </label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={promoterForm.mgrWszystkie}
                                        onChange={(e) =>
                                            setPromoterForm({
                                                ...promoterForm,
                                                mgrWszystkie: Number(e.target.value),
                                            })
                                        }
                                        className={inputClass}
                                    />
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-6 text-sm">
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={promoterForm.kierownikKatedry}
                                        onChange={(e) =>
                                            setPromoterForm({
                                                ...promoterForm,
                                                kierownikKatedry: e.target.checked,
                                            })
                                        }
                                    />
                                    <span>Kierownik katedry (kk)</span>
                                </label>
                                <label className="inline-flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={promoterForm.pps}
                                        onChange={(e) =>
                                            setPromoterForm({ ...promoterForm, pps: e.target.checked })
                                        }
                                    />
                                    <span>prof. PŚ (pps)</span>
                                </label>
                            </div>

                            <div className="flex gap-2">
                                <button
                                    type="submit"
                                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
                                >
                                    Zapisz
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowPromoterForm(false)}
                                    className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm cursor-pointer"
                                >
                                    Anuluj
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Filtry tabeli promotorów */}
                    <div className="flex flex-col sm:flex-row gap-3">
                        <input
                            placeholder="Szukaj pracownika po nazwisku, tytule lub e-mailu..."
                            value={promoterSearch}
                            onChange={(e) => setPromoterSearch(e.target.value)}
                            className={`${inputClass} flex-1`}
                        />
                        <select
                            value={promoterDeptFilter}
                            onChange={(e) => setPromoterDeptFilter(e.target.value)}
                            className={`${inputClass} sm:w-52`}
                        >
                            <option value="all">Wszystkie katedry</option>
                            {departments.map((d) => (
                                <option key={d} value={d}>
                                    {d}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Tabela promotorów */}
                    <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-xs">
                        <table className="w-full text-left border-collapse text-sm">
                            <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
                                <th className="px-4 py-3">Pracownik</th>
                                <th className="px-4 py-3">Katedra / Kierunek</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Limity (I st. / II st.)</th>
                                <th className="px-4 py-3 text-right">Akcje</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                            {filteredPromoters.map((p) => (
                                <tr key={p.id} className="hover:bg-slate-50/70">
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-slate-900">
                                            {formatPromoterName(p)}
                                        </div>
                                        <div className="text-xs text-slate-500">{p.email}</div>
                                    </td>
                                    <td className="px-4 py-3 text-xs">
                                        <span className="font-semibold text-slate-800">{p.katedra}</span>
                                        <div className="text-slate-500">{p.domyslnyKierunek}</div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex flex-wrap gap-1 text-[11px]">
                                            {p.kierownikKatedry && (
                                                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-semibold">
                                                        Kierownik katedry
                                                    </span>
                                            )}
                                            {p.samodzielny && (
                                                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium">
                                                        Samodzielny
                                                    </span>
                                            )}
                                            {p.pps && (
                                                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium">
                                                        prof. PŚ
                                                    </span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-xs font-mono">
                                        I st.: <strong>{p.inzWszystkie}</strong> (wolne: {p.inzWolne})
                                        <br />
                                        II st.: <strong>{p.mgrWszystkie}</strong> (wolne: {p.mgrWolne})
                                    </td>
                                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                                        <button
                                            type="button"
                                            onClick={() => handleEditPromoter(p)}
                                            className="px-2.5 py-1 rounded border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                                        >
                                            Edytuj
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeletePromoter(p)}
                                            className="px-2.5 py-1 rounded border border-rose-200 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                                        >
                                            Usuń
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ===================== ZAKŁADKA: STUDENCI ===================== */}
            {tab === "students" && (
                <div className="space-y-5">
                    <div className="flex flex-wrap items-center gap-3">
                        <input
                            placeholder="Szukaj studenta po nazwisku lub e-mailu..."
                            value={studentSearch}
                            onChange={(e) => setStudentSearch(e.target.value)}
                            className={`${inputClass} flex-1 min-w-[220px]`}
                        />
                        <select
                            value={studentMajorFilter}
                            onChange={(e) => setStudentMajorFilter(e.target.value)}
                            className={`${inputClass} w-40`}
                        >
                            <option value="all">Kierunek: wszystkie</option>
                            {MAJORS.map((m) => (
                                <option key={m} value={m}>
                                    {m}
                                </option>
                            ))}
                        </select>
                        <select
                            value={studentDegreeFilter}
                            onChange={(e) => setStudentDegreeFilter(e.target.value)}
                            className={`${inputClass} w-36`}
                        >
                            <option value="all">Stopień: wszystkie</option>
                            {DEGREES.map((d) => (
                                <option key={d} value={d}>
                                    {d}
                                </option>
                            ))}
                        </select>
                        <select
                            value={studentFormFilter}
                            onChange={(e) => setStudentFormFilter(e.target.value)}
                            className={`${inputClass} w-44`}
                        >
                            <option value="all">Forma: wszystkie</option>
                            {FORMS.map((f) => (
                                <option key={f} value={f}>
                                    {f}
                                </option>
                            ))}
                        </select>
                        <button
                            type="button"
                            onClick={() => {
                                setEditingStudentId(null);
                                setStudentForm(emptyStudentForm());
                                setShowStudentForm((v) => !v);
                            }}
                            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium cursor-pointer"
                        >
                            + Dodaj studenta
                        </button>
                        {studentMajorFilter !== "all" &&
                            studentDegreeFilter !== "all" &&
                            studentFormFilter !== "all" && (
                                <button
                                    type="button"
                                    onClick={handleDeleteFilteredList}
                                    className="px-3.5 py-2 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                                >
                                    🗑️ Usuń całą listę ({filteredStudents.length})
                                </button>
                            )}
                    </div>

                    {showStudentForm && (
                        <form
                            ref={studentFormRef}
                            onSubmit={handleSaveStudent}
                            className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 shadow-xs"
                        >
                            <h3 className="text-base font-bold text-slate-900">
                                {editingStudentId ? "Edytuj studenta" : "Nowy student"}
                            </h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                <input
                                    required
                                    placeholder="Imię"
                                    value={studentForm.imie}
                                    onChange={(e) => setStudentForm({ ...studentForm, imie: e.target.value })}
                                    className={inputClass}
                                />
                                <input
                                    required
                                    placeholder="Nazwisko"
                                    value={studentForm.nazwisko}
                                    onChange={(e) =>
                                        setStudentForm({ ...studentForm, nazwisko: e.target.value })
                                    }
                                    className={inputClass}
                                />
                                <input
                                    type="email"
                                    required
                                    placeholder="E-mail (@student.polsl.pl)"
                                    value={studentForm.email}
                                    onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                                    className={inputClass}
                                />
                                <input
                                    type="number"
                                    step="0.01"
                                    min={2}
                                    max={5}
                                    required
                                    placeholder="Średnia"
                                    value={studentForm.srednia}
                                    onChange={(e) =>
                                        setStudentForm({ ...studentForm, srednia: Number(e.target.value) })
                                    }
                                    className={inputClass}
                                />
                                <select
                                    value={studentForm.kierunek}
                                    onChange={(e) =>
                                        setStudentForm({ ...studentForm, kierunek: e.target.value })
                                    }
                                    className={inputClass}
                                >
                                    {MAJORS.map((m) => (
                                        <option key={m} value={m}>
                                            {m}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={studentForm.stopien}
                                    onChange={(e) =>
                                        setStudentForm({ ...studentForm, stopien: e.target.value })
                                    }
                                    className={inputClass}
                                >
                                    {DEGREES.map((d) => (
                                        <option key={d} value={d}>
                                            {d}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={studentForm.forma}
                                    onChange={(e) => setStudentForm({ ...studentForm, forma: e.target.value })}
                                    className={inputClass}
                                >
                                    {FORMS.map((f) => (
                                        <option key={f} value={f}>
                                            {f}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    type="submit"
                                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium cursor-pointer"
                                >
                                    Zapisz
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setShowStudentForm(false)}
                                    className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm cursor-pointer"
                                >
                                    Anuluj
                                </button>
                            </div>
                        </form>
                    )}

                    <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-xs">
                        <table className="w-full text-left border-collapse text-sm">
                            <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
                                <th className="px-4 py-3">Student</th>
                                <th className="px-4 py-3">Kierunek / Stopień / Forma</th>
                                <th className="px-4 py-3">Średnia</th>
                                <th className="px-4 py-3 text-right">Akcje</th>
                            </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                            {filteredStudents.map((s) => (
                                <tr key={s.id} className="hover:bg-slate-50/70">
                                    <td className="px-4 py-3">
                                        <div className="font-semibold text-slate-900">
                                            {s.imie} {s.nazwisko}
                                        </div>
                                        <div className="text-xs text-slate-500">{s.email}</div>
                                    </td>
                                    <td className="px-4 py-3 text-xs text-slate-700">
                                        <span className="font-semibold">{s.kierunek}</span> · {s.stopien} ·{" "}
                                        {s.forma}
                                    </td>
                                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                                        {s.srednia.toFixed(2)}
                                    </td>
                                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                                        <button
                                            type="button"
                                            onClick={() => handleEditStudent(s)}
                                            className="px-2.5 py-1 rounded border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                                        >
                                            Edytuj
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteStudent(s)}
                                            className="px-2.5 py-1 rounded border border-rose-200 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                                        >
                                            Usuń
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            </tbody>
                        </table>
                        {filteredStudents.length === 0 && (
                            <p className="p-8 text-center text-sm text-slate-500">
                                Brak studentów spełniających wybrane kryteria.
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* ===================== ZAKŁADKA: ADMINISTRATORZY ===================== */}
            {tab === "admins" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <form
                        onSubmit={handleCreateAdmin}
                        className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs h-fit"
                    >
                        <h3 className="text-base font-bold text-slate-900">Dodaj konto administratora</h3>
                        <div className="grid grid-cols-2 gap-3">
                            <input
                                required
                                placeholder="Imię"
                                value={adminForm.imie}
                                onChange={(e) => setAdminForm({ ...adminForm, imie: e.target.value })}
                                className={inputClass}
                            />
                            <input
                                required
                                placeholder="Nazwisko"
                                value={adminForm.nazwisko}
                                onChange={(e) => setAdminForm({ ...adminForm, nazwisko: e.target.value })}
                                className={inputClass}
                            />
                        </div>
                        <input
                            type="email"
                            required
                            placeholder="E-mail (@polsl.pl)"
                            value={adminForm.email}
                            onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                            className={inputClass}
                        />
                        <input
                            type="password"
                            required
                            minLength={6}
                            placeholder="Hasło (min. 6 znaków)"
                            value={adminForm.haslo}
                            onChange={(e) => setAdminForm({ ...adminForm, haslo: e.target.value })}
                            className={inputClass}
                        />
                        <button
                            type="submit"
                            className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer"
                        >
                            Utwórz konto admina
                        </button>
                    </form>

                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs h-fit">
                        <div className="px-5 py-3.5 border-b border-slate-200 font-bold text-sm text-slate-900">
                            Aktywni administratorzy
                        </div>
                        <ul className="divide-y divide-slate-100">
                            {admins.map((a) => (
                                <li
                                    key={a.id}
                                    className="px-5 py-3.5 flex items-center justify-between gap-3 text-sm"
                                >
                                    <div>
                                        <div className="font-semibold text-slate-900">
                                            {a.imie} {a.nazwisko}
                                        </div>
                                        <div className="text-xs text-slate-500">{a.email}</div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => handleDeleteAdmin(a)}
                                        className="px-2.5 py-1 rounded border border-rose-200 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    >
                                        Usuń
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            )}

            {/* ===================== ZAKŁADKA: IMPORT CSV / EXCEL ===================== */}
            {tab === "import" && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Import pracowników */}
                    <form
                        onSubmit={handleImportPromoters}
                        className="bg-white rounded-xl border border-slate-200 p-6 space-y-4 shadow-xs"
                    >
                        <div>
                            <h3 className="text-base font-bold text-slate-900">
                                Import pracowników (pracownicy.csv / .xlsx)
                            </h3>
                            <p className="text-xs text-slate-500 mt-1">
                                Wymagane kolumny: <code>stopień;imię;nazwisko;pps;katedra;kk;mail</code>.
                                Istniejący pracownicy zostaną zaktualizowani po adresie e-mail.
                            </p>
                        </div>

                        <input
                            type="file"
                            accept=".csv,.xlsx,.xls"
                            required
                            onChange={(e) => setPromoterFile(e.target.files?.[0] ?? null)}
                            className="block w-full text-sm text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-semibold hover:file:bg-blue-100"
                        />

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                    Domyślny limit I st.
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    value={importDefaultInz}
                                    onChange={(e) => setImportDefaultInz(Number(e.target.value))}
                                    className={inputClass}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                    Domyślny limit II st.
                                </label>
                                <input
                                    type="number"
                                    min={0}
                                    value={importDefaultMgr}
                                    onChange={(e) => setImportDefaultMgr(Number(e.target.value))}
                                    className={inputClass}
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={importing || !promoterFile}
                            className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-sm font-semibold cursor-pointer"
                        >
                            {importing ? "Importowanie..." : "Importuj pracowników"}
                        </button>
                    </form>

                    {/* Import studentów */}
                    <form
                        onSubmit={handleImportStudents}
                        className="bg-white rounded-xl border border-slate-200 p-6 space-y-4 shadow-xs"
                    >
                        <div>
                            <h3 className="text-base font-bold text-slate-900">
                                Import studentów (.csv / .xlsx)
                            </h3>
                            <p className="text-xs text-slate-500 mt-1">
                                Wymagane kolumny: <code>imię;nazwisko;mail;średnia</code>. Kierunek, stopień i
                                forma podpowiadają się automatycznie z nazwy pliku (np. <code>mat_lic.csv</code>).
                            </p>
                        </div>

                        <input
                            type="file"
                            accept=".csv,.xlsx,.xls"
                            required
                            onChange={(e) => {
                                const f = e.target.files?.[0] ?? null;
                                setStudentFile(f);
                                if (f) {
                                    const detected = detectStudentMetaFromFilename(f.name);
                                    setImportMajor(detected.kierunek);
                                    setImportDegree(detected.stopien);
                                    setImportForma(detected.forma);
                                }
                            }}
                            className="block w-full text-sm text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-700 file:font-semibold hover:file:bg-emerald-100"
                        />

                        <div className="grid grid-cols-3 gap-2.5">
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                    Kierunek
                                </label>
                                <select
                                    value={importMajor}
                                    onChange={(e) => setImportMajor(e.target.value)}
                                    className={inputClass}
                                >
                                    {MAJORS.map((m) => (
                                        <option key={m} value={m}>
                                            {m}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                    Stopień
                                </label>
                                <select
                                    value={importDegree}
                                    onChange={(e) => setImportDegree(e.target.value)}
                                    className={inputClass}
                                >
                                    {DEGREES.map((d) => (
                                        <option key={d} value={d}>
                                            {d}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 mb-1">
                                    Forma
                                </label>
                                <select
                                    value={importForma}
                                    onChange={(e) => setImportForma(e.target.value)}
                                    className={inputClass}
                                >
                                    {FORMS.map((f) => (
                                        <option key={f} value={f}>
                                            {f}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={importReplace}
                                onChange={(e) => setImportReplace(e.target.checked)}
                            />
                            <span>
                                Zastąp istniejącą listę dla ({importMajor} / {importDegree} / {importForma})
                            </span>
                        </label>

                        <button
                            type="submit"
                            disabled={importing || !studentFile}
                            className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-sm font-semibold cursor-pointer"
                        >
                            {importing ? "Importowanie..." : "Importuj studentów"}
                        </button>
                    </form>
                </div>
            )}
        </div>
    );
}