package pl.polsl.promotorfinder.harmonogram;

import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import pl.polsl.promotorfinder.auth.Role;
import pl.polsl.promotorfinder.auth.Uzytkownik;

import java.util.EnumSet;
import java.util.Optional;
import java.util.Set;
import java.util.function.Consumer;

import static org.junit.jupiter.api.Assertions.*;
import static pl.polsl.promotorfinder.harmonogram.EtapSystemu.*;

class HarmonogramServiceTest {

    private final HarmonogramRepository repo = Mockito.mock(HarmonogramRepository.class);
    private final HarmonogramService service = new HarmonogramService(repo);
    private final Harmonogram h = new Harmonogram();

    private Set<EtapSystemu> dozwolone(Consumer<Uzytkownik> akcja, Role rola) {
        Mockito.when(repo.findById(1L)).thenReturn(Optional.of(h));
        Uzytkownik user = new Uzytkownik("a@polsl.pl", "x", "A", "B", rola, 1L, 1L, true);
        Set<EtapSystemu> wynik = EnumSet.noneOf(EtapSystemu.class);
        for (EtapSystemu e : EtapSystemu.values()) {
            h.setAktualnyEtap(e);
            try {
                akcja.accept(user);
                wynik.add(e);
            } catch (OperacjaNiedozwolonaException ignored) {
                // akcja zablokowana w tym etapie
            }
        }
        return wynik;
    }

    @Test
    void akcjeDzialajaTylkoWSwoichEtapach() {
        assertEquals(EnumSet.of(ETAP_2_ZAPISY), dozwolone(service::wymagajZapisow, Role.STUDENT));
        assertEquals(EnumSet.of(ETAP_3_PRZYDZIAL), dozwolone(service::wymagajAkceptacji, Role.PROMOTOR));
        assertEquals(EnumSet.of(ETAP_2_ZAPISY, ETAP_3_PRZYDZIAL),
                dozwolone(service::wymagajSkladaniaKart, Role.STUDENT));
    }

    @Test
    void adminITrybSwobodnyOmijajaBlokady() {
        assertEquals(EnumSet.allOf(EtapSystemu.class), dozwolone(service::wymagajZapisow, Role.ADMIN));
        h.setWymuszajEtapy(false);
        assertEquals(EnumSet.allOf(EtapSystemu.class), dozwolone(service::wymagajAkceptacji, Role.PROMOTOR));
    }
}
