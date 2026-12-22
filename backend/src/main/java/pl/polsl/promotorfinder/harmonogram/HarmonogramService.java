package pl.polsl.promotorfinder.harmonogram;

import org.springframework.stereotype.Service;
import pl.polsl.promotorfinder.auth.Role;
import pl.polsl.promotorfinder.auth.Uzytkownik;

import java.time.LocalDate;
import java.util.Arrays;

@Service
public class HarmonogramService {

    private static final Long SINGLETON_ID = 1L;
    private final HarmonogramRepository harmonogramRepository;

    public HarmonogramService(HarmonogramRepository harmonogramRepository) {
        this.harmonogramRepository = harmonogramRepository;
    }

    public Harmonogram getAktualny() {
        return harmonogramRepository.findById(SINGLETON_ID)
                .orElseGet(() -> {
                    Harmonogram h = new Harmonogram();
                    h.setId(SINGLETON_ID);
                    h.setAktualnyEtap(EtapSystemu.ETAP_1_TEMATY);
                    h.setWymuszajEtapy(true);
                    return harmonogramRepository.save(h);
                });
    }

    public Harmonogram aktualizuj(
            EtapSystemu etap,
            LocalDate dataOd,
            LocalDate dataDo,
            String komunikat,
            Boolean wymuszajEtapy
    ) {
        Harmonogram h = getAktualny();
        if (etap != null) {
            h.setAktualnyEtap(etap);
        }
        h.setDataOd(dataOd);
        h.setDataDo(dataDo);
        h.setKomunikat(komunikat);
        if (wymuszajEtapy != null) {
            h.setWymuszajEtapy(wymuszajEtapy);
        }
        return harmonogramRepository.save(h);
    }

    public boolean czyMoznaEdytowacTematy() {
        Harmonogram h = getAktualny();
        if (!h.isWymuszajEtapy()) return true;
        return h.getAktualnyEtap() == EtapSystemu.ETAP_1_TEMATY
                || h.getAktualnyEtap() == EtapSystemu.ETAP_1_5_RMS1;
    }

    /** Tworzenie grup, zapisy na tematy i prośby studentów – Etap 2. */
    public void wymagajZapisow(Uzytkownik user) {
        wymagaj(user, "Tworzenie grup i zapisy są możliwe wyłącznie w Etapie 2.", EtapSystemu.ETAP_2_ZAPISY);
    }

    /** Akceptacja próśb i kart przez promotora – Etap 3. */
    public void wymagajAkceptacji(Uzytkownik user) {
        wymagaj(user, "Akceptacja i przydział są możliwe wyłącznie w Etapie 3.", EtapSystemu.ETAP_3_PRZYDZIAL);
    }

    /** Karta powstaje po zapisie na temat i może wrócić do poprawy w trakcie akceptacji – Etap 2 i 3. */
    public void wymagajSkladaniaKart(Uzytkownik user) {
        wymagaj(user, "Kartę zgłoszenia można złożyć wyłącznie w Etapie 2 lub Etapie 3.",
                EtapSystemu.ETAP_2_ZAPISY, EtapSystemu.ETAP_3_PRZYDZIAL);
    }

    private void wymagaj(Uzytkownik user, String komunikat, EtapSystemu... dozwolone) {
        if (user != null && user.getRola() == Role.ADMIN) return;
        Harmonogram h = getAktualny();
        if (h.isWymuszajEtapy() && !Arrays.asList(dozwolone).contains(h.getAktualnyEtap())) {
            throw new OperacjaNiedozwolonaException(komunikat);
        }
    }

    public boolean czyMoznaWeryfikowacTematy() {
        Harmonogram h = getAktualny();
        if (!h.isWymuszajEtapy()) return true;
        return h.getAktualnyEtap() == EtapSystemu.ETAP_1_TEMATY
                || h.getAktualnyEtap() == EtapSystemu.ETAP_1_5_RMS1;
    }
}