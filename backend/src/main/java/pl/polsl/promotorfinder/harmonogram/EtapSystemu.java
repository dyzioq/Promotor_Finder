package pl.polsl.promotorfinder.harmonogram;

public enum EtapSystemu {
    PRZYGOTOWANIE("Przygotowanie systemu"),
    ETAP_1_TEMATY("Etap 1: Zgłaszanie tematów przez promotorów"),
    ETAP_1_5_RMS1("Etap 1.5: Weryfikacja tematów (Kierownik Katedry / RMS1)"),
    ETAP_2_ZAPISY("Etap 2: Zapisy studentów i tworzenie grup"),
    ETAP_3_PRZYDZIAL("Etap 3: Akceptacja zgłoszeń i przydział"),
    ZAKONCZONY("Proces zakończony");

    private final String nazwa;

    EtapSystemu(String nazwa) {
        this.nazwa = nazwa;
    }

    public String getNazwa() {
        return nazwa;
    }
}