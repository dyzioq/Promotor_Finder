package pl.polsl.promotorfinder.promotor;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import pl.polsl.promotorfinder.auth.Role;
import pl.polsl.promotorfinder.auth.Uzytkownik;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class RecenzentServiceTest {

    private final PromotorRepository repo = Mockito.mock(PromotorRepository.class);
    private final RecenzentService service = new RecenzentService(repo);

    @BeforeEach
    void dane() {
        List<Promotor> wszyscy = List.of(
                promotor(1L, "dr hab. inż.", "Kowalski", "RMS1", true),
                promotor(2L, "dr inż.", "Nowak", "RMS1", false),
                promotor(3L, "prof. dr hab. inż.", "Łącki", "RMS2", false),
                promotor(4L, "mgr inż.", "Zając", "RMS2", false));
        Mockito.when(repo.findAll()).thenReturn(wszyscy);
        wszyscy.forEach(p -> Mockito.when(repo.findById(p.getId())).thenReturn(Optional.of(p)));
    }

    static Promotor promotor(Long id, String tytul, String nazwisko, String katedra, boolean kierownik) {
        Promotor p = new Promotor();
        p.setId(id);
        p.setTytul(tytul);
        p.setImie("Jan");
        p.setNazwisko(nazwisko);
        p.setKatedra(katedra);
        p.setKierownikKatedry(kierownik);
        return p;
    }

    @Test
    void promotorNieMozeBycRecenzentem() {
        var e = assertThrows(IllegalArgumentException.class, () -> service.zweryfikuj(1L, 1L, "inż"));
        assertTrue(e.getMessage().contains("promotorem"));
    }

    @Test
    void pracaMagisterskaWymagaPracownikaSamodzielnego() {
        assertThrows(IllegalArgumentException.class, () -> service.zweryfikuj(2L, 1L, "mgr"));
        assertThrows(IllegalArgumentException.class, () -> service.zweryfikuj(4L, 1L, "MAGISTERSKA"));
        assertEquals(3L, service.zweryfikuj(3L, 1L, "mgr").getId());
    }

    @Test
    void pracaPierwszegoStopniaDopuszczaDoktora() {
        assertEquals(2L, service.zweryfikuj(2L, 1L, "inż").getId());
        assertEquals(2L, service.zweryfikuj(2L, 1L, "lic").getId());
    }

    @Test
    void nieznanyRecenzentJestOdrzucany() {
        assertThrows(IllegalArgumentException.class, () -> service.zweryfikuj(99L, 1L, "inż"));
        assertThrows(IllegalArgumentException.class, () -> service.zweryfikuj(null, 1L, "inż"));
    }

    @Test
    void listaZawieraTylkoDozwolonychWPolskiejKolejnosci() {
        assertEquals(List.of("Kowalski", "Łącki"),
                service.dostepniRecenzenci(2L, "mgr").stream().map(Promotor::getNazwisko).toList());
        assertEquals(List.of("Łącki", "Nowak", "Zając"),
                service.dostepniRecenzenci(1L, "inż").stream().map(Promotor::getNazwisko).toList());
    }

    @Test
    void uprawnieniaDoWskazaniaRecenzenta() {
        assertTrue(service.czyMozeZarzadzac(user(Role.ADMIN, null), 2L));
        assertTrue(service.czyMozeZarzadzac(user(Role.PROMOTOR, 2L), 2L));
        assertTrue(service.czyMozeZarzadzac(user(Role.PROMOTOR, 1L), 2L), "kierownik RMS1");
        assertFalse(service.czyMozeZarzadzac(user(Role.PROMOTOR, 1L), 3L), "kierownik innej katedry");
        assertFalse(service.czyMozeZarzadzac(user(Role.PROMOTOR, 2L), 1L));
        assertFalse(service.czyMozeZarzadzac(user(Role.STUDENT, null), 2L));
        assertFalse(service.czyMozeZarzadzac(null, 2L));
    }

    private static Uzytkownik user(Role rola, Long promotorId) {
        return new Uzytkownik("a@polsl.pl", "x", "A", "B", rola, null, promotorId, true);
    }
}
