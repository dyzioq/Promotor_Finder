package pl.polsl.promotorfinder.harmonogram;

import org.springframework.stereotype.Service;

import java.time.LocalDate;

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

    public boolean czyMoznaWeryfikowacTematy() {
        Harmonogram h = getAktualny();
        if (!h.isWymuszajEtapy()) return true;
        return h.getAktualnyEtap() == EtapSystemu.ETAP_1_TEMATY
                || h.getAktualnyEtap() == EtapSystemu.ETAP_1_5_RMS1;
    }
}