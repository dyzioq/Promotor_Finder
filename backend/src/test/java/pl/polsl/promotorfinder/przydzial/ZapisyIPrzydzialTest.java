package pl.polsl.promotorfinder.przydzial;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import pl.polsl.promotorfinder.harmonogram.OperacjaNiedozwolonaException;
import pl.polsl.promotorfinder.promotor.*;
import pl.polsl.promotorfinder.student.*;

import java.util.*;
import java.util.function.Predicate;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;

class ZapisyIPrzydzialTest {

    private final TematRepository tematy = Mockito.mock(TematRepository.class);
    private final PromotorRepository promotorzy = Mockito.mock(PromotorRepository.class);
    private final StudentRepository studenci = Mockito.mock(StudentRepository.class);
    private final CzlonekGrupyRepository czlonkowie = Mockito.mock(CzlonekGrupyRepository.class);
    private final ZgloszenieRepository zgloszenia = Mockito.mock(ZgloszenieRepository.class);

    private final ZgloszenieService zapisy = new ZgloszenieService(zgloszenia, tematy, studenci, czlonkowie);
    private final PrzydzialService przydzial =
            new PrzydzialService(tematy, promotorzy, studenci, czlonkowie, zgloszenia);

    private final Map<Long, Zgloszenie> baza = new TreeMap<>();
    private final Promotor promotor = new Promotor();
    private final GrupaProjektowa grupa = new GrupaProjektowa();
    private final List<CzlonekGrupy> sklad = new ArrayList<>();
    private final Temat grupowy = temat(10L, "inż", true);
    private final Temat solo = temat(11L, "lic", false);
    private final Temat mgr = temat(12L, "mgr", false);

    @BeforeEach
    void dane() {
        promotor.setId(1L);
        promotor.setImie("Jan");
        promotor.setNazwisko("Kowalski");
        promotor.setInzWszystkie(2);
        promotor.setInzWolne(2);
        promotor.setMgrWszystkie(1);

        List<Student> s = List.of(student(100L, "Anna", 4.5), student(101L, "Bartek", 4.0),
                student(102L, "Celina", 4.52), student(103L, "Darek", 5.0));
        grupa.setId(50L);
        grupa.setNazwa("Alpha");
        grupa.setZamknieta(true);
        for (int i = 0; i < 3; i++) sklad.add(czlonek((long) i, s.get(i), i == 0));

        Mockito.when(promotorzy.findAll()).thenReturn(List.of(promotor));
        Mockito.when(studenci.findAll()).thenReturn(s);
        s.forEach(x -> Mockito.when(studenci.findById(x.getId())).thenReturn(Optional.of(x)));
        List<Temat> t = List.of(grupowy, solo, mgr);
        Mockito.when(tematy.findAll()).thenReturn(t);
        t.forEach(x -> Mockito.when(tematy.findById(x.getId())).thenReturn(Optional.of(x)));
        Mockito.when(czlonkowie.findAll()).thenReturn(sklad);
        Mockito.when(czlonkowie.findByGrupaId(50L)).thenReturn(sklad);
        Mockito.when(czlonkowie.findByStudentId(anyLong())).thenAnswer(i -> sklad.stream()
                .filter(c -> c.getStudent().getId().equals(i.getArgument(0))).findFirst());

        Mockito.when(zgloszenia.save(any())).thenAnswer(i -> {
            Zgloszenie z = i.getArgument(0);
            if (z.getId() == null) z.setId(baza.size() + 1000L);
            baza.put(z.getId(), z);
            return z;
        });
        Mockito.doAnswer(i -> {
            Iterable<Zgloszenie> it = i.getArgument(0);
            it.forEach(z -> baza.remove(z.getId()));
            return null;
        }).when(zgloszenia).deleteAll(any());
        Mockito.when(zgloszenia.findAll()).thenAnswer(i -> znajdz(z -> true));
        Mockito.when(zgloszenia.findById(anyLong()))
                .thenAnswer(i -> Optional.ofNullable(baza.get(i.<Long>getArgument(0))));
        Mockito.when(zgloszenia.findByTematIdOrderBySredniaDesc(anyLong()))
                .thenAnswer(i -> znajdz(z -> i.getArgument(0).equals(z.getTematId())));
        Mockito.when(zgloszenia.findByStudentId(anyLong()))
                .thenAnswer(i -> znajdz(z -> i.getArgument(0).equals(z.getStudentId())));
        Mockito.when(zgloszenia.findByGrupaId(anyLong()))
                .thenAnswer(i -> znajdz(z -> i.getArgument(0).equals(z.getGrupaId())));
    }

    // ---------- zapisy ----------

    @Test
    void sredniaGrupyJestArytmetyczna() {
        assertEquals(4.34, zapisy.zapisz(10L, 100L).getSrednia()); // (4.5 + 4.0 + 4.52) / 3
    }

    @Test
    void naTematIndywidualnyLiczySieWlasnaSredniaBezGrupy() {
        Zgloszenie z = zapisy.zapisz(11L, 100L);
        assertEquals(4.5, z.getSrednia());
        assertNull(z.getGrupaId());
    }

    @Test
    void limityOsobSkladILider() {
        grupowy.setMinOsob(4);
        blad("limicie", () -> zapisy.zapisz(10L, 100L));
        grupowy.setMinOsob(2);
        grupowy.setMaxOsob(2);
        blad("limicie", () -> zapisy.zapisz(10L, 100L));
        grupowy.setMaxOsob(3);
        blad("lider", () -> zapisy.zapisz(10L, 101L));
        blad("utworzenia grupy", () -> zapisy.zapisz(10L, 103L));
        grupa.setZamknieta(false);
        blad("zamknąć", () -> zapisy.zapisz(10L, 100L));
        grupa.setZamknieta(true);
        assertNotNull(zapisy.zapisz(10L, 100L));
    }

    @Test
    void tematZarezerwowanyTylkoDlaWskazanejOsoby() {
        solo.setZarezerwowany(true);
        solo.setZarezerwowanyDlaEmail(" Darek@polsl.pl");
        blad("zarezerwowany", () -> zapisy.zapisz(11L, 100L));
        assertNotNull(zapisy.zapisz(11L, 103L));
    }

    @Test
    void nowyWyborZastepujePoprzedni() {
        zapisy.zapisz(11L, 101L);
        zapisy.zapisz(10L, 100L); // lider zapisuje grupę – znika też wybór Bartka
        assertEquals(1, baza.size());
        blad("lider musi", () -> zapisy.zapisz(11L, 101L));
        zapisy.zapisz(11L, 100L);
        assertEquals(List.of(11L), baza.values().stream().map(Zgloszenie::getTematId).toList());
    }

    // ---------- przydział ----------

    @Test
    void przydzialZajmujeMiejsceIOdrzucaPozostalych() {
        Zgloszenie wygrany = zapisy.zapisz(11L, 103L);
        Zgloszenie przegrany = zapisy.zapisz(11L, 101L);
        przydzial.przydziel(11L, 103L);

        assertEquals("ZAAKCEPTOWANE", wygrany.getStatus());
        assertEquals("ODRZUCONE", przegrany.getStatus());
        assertEquals(1, promotor.getInzWolne()); // lic zajmuje limit I stopnia
        assertFalse(nieprzydzieleni().contains(103L));

        przydzial.przydziel(11L, 103L); // powtórzenie niczego nie zmienia
        assertEquals(1, promotor.getInzWolne());
        blad("już przydzielony", () -> zapisy.zapisz(11L, 102L));

        przydzial.cofnij(wygrany.getId());
        assertEquals(2, promotor.getInzWolne());
        assertEquals("OCZEKUJACE", przegrany.getStatus());
        assertTrue(nieprzydzieleni().contains(103L));
    }

    @Test
    void zmianaPrzydzialuNieZajmujeDrugiegoMiejsca() {
        przydzial.przydziel(11L, 103L);
        przydzial.przydziel(11L, 101L);
        assertEquals(1, promotor.getInzWolne());
        assertTrue(nieprzydzieleni().contains(103L));
        assertFalse(nieprzydzieleni().contains(101L));
    }

    @Test
    void tematGrupowyObejmujeCalaGrupe() {
        przydzial.przydziel(10L, 101L); // bez wcześniejszego zgłoszenia
        assertEquals(List.of(103L), nieprzydzieleni());
        blad("ma już przydzielony", () -> przydzial.przydziel(11L, 102L));
    }

    @Test
    void brakMiejscBlokujePrzydzial() {
        blad("nie ma wolnych miejsc", () -> przydzial.przydziel(12L, 103L));
    }

    @Test
    void stanLiczySredniaZAktualnegoSkladu() {
        zapisy.zapisz(10L, 100L);
        var temat = przydzial.stan().tematy().get(0);
        assertNull(temat.przydzieloneZgloszenieId());
        assertEquals("Alpha", temat.kandydaci().get(0).nazwa());
        assertEquals(4.34, temat.kandydaci().get(0).srednia());
        assertEquals(3, temat.kandydaci().get(0).czlonkowie().size());
    }

    private List<Long> nieprzydzieleni() {
        return przydzial.stan().nieprzydzieleni().stream().map(PrzydzialService.StudentDto::id).toList();
    }

    private static void blad(String fragment, org.junit.jupiter.api.function.Executable akcja) {
        String komunikat = assertThrows(OperacjaNiedozwolonaException.class, akcja).getMessage();
        assertTrue(komunikat.contains(fragment), komunikat);
    }

    private List<Zgloszenie> znajdz(Predicate<Zgloszenie> warunek) {
        return baza.values().stream().filter(warunek).toList();
    }

    private Temat temat(Long id, String stopien, boolean grupowy) {
        Temat t = new Temat();
        t.setId(id);
        t.setTytul("Temat " + id);
        t.setStopien(stopien);
        t.setGrupowy(grupowy);
        t.setMinOsob(grupowy ? 2 : 1);
        t.setMaxOsob(grupowy ? 4 : 1);
        t.setPromotor(promotor);
        return t;
    }

    private static Student student(Long id, String imie, double srednia) {
        Student s = new Student(imie, "Test", imie.toLowerCase() + "@polsl.pl", srednia);
        s.setId(id);
        return s;
    }

    private CzlonekGrupy czlonek(Long id, Student s, boolean lider) {
        CzlonekGrupy c = new CzlonekGrupy();
        c.setId(id);
        c.setGrupa(grupa);
        c.setStudent(s);
        c.setCzyLider(lider);
        c.setStatus("confirmed");
        return c;
    }
}
