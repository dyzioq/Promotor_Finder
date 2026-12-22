import type { StopienTematu } from "../../api/promotorApi";

interface StopienInfo {
    przelacznik: string;
    krotko: string;
    naStudiach: string;
    karta: string;
    typPracy: string;
    pierwszyStopien: boolean;
}

export const STOPNIE: StopienTematu[] = ["inż", "lic", "mgr"];

export const STOPIEN_INFO: Record<StopienTematu, StopienInfo> = {
    "inż": {
        przelacznik: "Inżynierskie (I st.)",
        krotko: "inż.",
        naStudiach: "inżynierskich",
        karta: "I (Inżynierska)",
        typPracy: "INZYNIERSKA",
        pierwszyStopien: true,
    },
    lic: {
        przelacznik: "Licencjackie (I st.)",
        krotko: "lic.",
        naStudiach: "licencjackich",
        karta: "I (Licencjacka)",
        typPracy: "LICENCJACKA",
        pierwszyStopien: true,
    },
    mgr: {
        przelacznik: "Magisterskie (II st.)",
        krotko: "mgr",
        naStudiach: "magisterskich",
        karta: "II (Magisterska)",
        typPracy: "MAGISTERSKA",
        pierwszyStopien: false,
    },
};

export function toStopien(value: string | null | undefined): StopienTematu | null {
    return STOPNIE.find((s) => s === value) ?? null;
}
