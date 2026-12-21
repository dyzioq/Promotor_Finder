package pl.polsl.promotorfinder.eksport;

import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import pl.polsl.promotorfinder.promotor.*;
import pl.polsl.promotorfinder.student.*;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class EksportTest {

    private final PromotorRepository promotorzy = Mockito.mock(PromotorRepository.class);
    private final TematRepository tematy = Mockito.mock(TematRepository.class);
    private final StudentRepository studenci = Mockito.mock(StudentRepository.class);
    private final ZgloszenieRepository zgloszenia = Mockito.mock(ZgloszenieRepository.class);
    private final KartaZgloszeniaRepository karty = Mockito.mock(KartaZgloszeniaRepository.class);
    private final CzlonekGrupyRepository czlonkowie = Mockito.mock(CzlonekGrupyRepository.class);

    private final EksportService service =
            new EksportService(promotorzy, tematy, studenci, zgloszenia, karty, czlonkowie);
    private final RaportWriter writer = new RaportWriter();

    @BeforeEach
    void dane() {
        Promotor kowalski = promotor(1L, "dr hab.", "Kowalski", "RMS1", true);
        kowalski.setInzWszystkie(5);
        kowalski.setInzWolne(2);
        Promotor nowak = promotor(2L, "dr inż.", "Nowak", "RMS2", false);
        Mockito.when(promotorzy.findAll()).thenReturn(List.of(kowalski, nowak));

        Temat grupowy = temat(10L, "System grupowy", "inż", true, kowalski);
        Temat solo = temat(11L, "Analiza", "mgr", false, nowak);
        solo.setRecenzent(kowalski);
        Temat wolny = temat(12L, "Bez chętnych", "inż", false, kowalski);
        wolny.setRecenzent(nowak);
        Mockito.when(tematy.findAll()).thenReturn(List.of(grupowy, solo, wolny));

        Student anna = student(100L, "Anna");
        Student bartek = student(101L, "Bartek");
        Student celina = student(102L, "Celina");
        Mockito.when(studenci.findAll()).thenReturn(List.of(anna, bartek, celina));

        GrupaProjektowa g = new GrupaProjektowa();
        g.setId(50L);
        g.setNazwa("=Zespół; A");
        Mockito.when(czlonkowie.findAll()).thenReturn(List.of(
                czlonek(1L, g, bartek, false, "confirmed"),
                czlonek(2L, g, anna, true, "confirmed"),
                czlonek(3L, g, celina, false, "pending")));

        Mockito.when(zgloszenia.findAll()).thenReturn(List.of(
                zgloszenie(20L, 10L, 1L, 100L, 50L),
                zgloszenie(21L, 10L, 1L, 101L, 50L),   // drugi członek tej samej grupy
                zgloszenie(22L, 11L, 2L, 100L, 50L))); // temat indywidualny osoby z grupą

        KartaZgloszenia zatwierdzona = karta(30L, 20L, 1L, "ZATWIERDZONA");
        zatwierdzona.setRecenzentId(2L);
        zatwierdzona.setRecenzent("stara nazwa");
        Mockito.when(karty.findAll()).thenReturn(List.of(
                zatwierdzona,
                karta(31L, 20L, 1L, "ROBOCZA"),      // nowszy duplikat nie wypiera zatwierdzonej
                karta(32L, 22L, 2L, "ROBOCZA")));
    }

    @Test
    void przydzieloneTematyBezDuplikatowIZPelnymiNazwiskami() {
        List<List<Object>> w = service.przydzieloneTematy(null).wiersze();
        assertEquals(1, w.size());
        assertEquals(Arrays.asList("Tytuł karty 30", "inż", "Informatyka", "dr hab. Jan Kowalski, prof. PŚ", "RMS1",
                "Anna Test, Bartek Test", "=Zespół; A", "dr inż. Jan Nowak", "zatwierdzona"), w.get(0));
        assertTrue(service.przydzieloneTematy("RMS2").wiersze().isEmpty());
    }

    @Test
    void skladyGrupZLideremNaPoczatku() {
        List<List<Object>> w = service.skladyGrup("rms1").wiersze();
        assertEquals(List.of("Anna", "Bartek", "Celina"), w.stream().map(r -> r.get(3)).toList());
        assertEquals("lider", w.get(0).get(5));
        assertEquals("zaproszony", w.get(2).get(6));
        assertEquals("przydzielony", w.get(0).get(13));
        assertTrue(service.skladyGrup("RMS2").wiersze().isEmpty());
    }

    @Test
    void recenzenciZKartITematow() {
        List<List<Object>> w = service.proponowaniRecenzenci(null).wiersze();
        assertEquals(3, w.size());
        assertEquals(List.of("zatwierdzona", "do weryfikacji", "brak karty"), w.stream().map(r -> r.get(8)).toList());
        assertEquals("Anna Test", w.get(1).get(7));
    }

    @Test
    void limityWykorzystaneIWolne() {
        assertEquals(List.of(5, 3, 2), service.limity("RMS1").wiersze().get(0).subList(2, 5));
    }

    @Test
    void csvDlaPolskiegoExcelaINeutralizacjaFormul() {
        String csv = new String(writer.doCsv(service.skladyGrup(null)), StandardCharsets.UTF_8);
        assertTrue(csv.startsWith("\uFEFFGrupa;"));
        assertTrue(csv.contains("\"'=Zespół; A\";otwarta;Test;Anna;"));
        assertTrue(csv.contains(";4,50;"));
    }

    @Test
    void xlsxDaSieOtworzycIZachowujeTypy() throws Exception {
        for (Raport r : List.of(service.przydzieloneTematy(null), service.skladyGrup(null),
                service.proponowaniRecenzenci(null), service.limity(null), service.przydzieloneTematy("brak"))) {
            try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(writer.doXlsx(r)))) {
                Sheet s = wb.getSheetAt(0);
                assertEquals(r.nazwa(), s.getSheetName());
                assertEquals(r.wiersze().size(), s.getLastRowNum());
            }
        }
        try (XSSFWorkbook wb = new XSSFWorkbook(new ByteArrayInputStream(writer.doXlsx(service.skladyGrup(null))))) {
            assertEquals("=Zespół; A", wb.getSheetAt(0).getRow(1).getCell(0).getStringCellValue());
            assertEquals(4.5, wb.getSheetAt(0).getRow(1).getCell(10).getNumericCellValue());
        }
    }

    private static Promotor promotor(Long id, String tytul, String nazwisko, String katedra, boolean pps) {
        Promotor p = new Promotor();
        p.setId(id);
        p.setTytul(tytul);
        p.setImie("Jan");
        p.setNazwisko(nazwisko);
        p.setKatedra(katedra);
        p.setPps(pps);
        return p;
    }

    private static Temat temat(Long id, String tytul, String stopien, boolean grupowy, Promotor p) {
        Temat t = new Temat();
        t.setId(id);
        t.setTytul(tytul);
        t.setStopien(stopien);
        t.setGrupowy(grupowy);
        t.setPromotor(p);
        return t;
    }

    private static Student student(Long id, String imie) {
        Student s = new Student(imie, "Test", imie.toLowerCase() + "@polsl.pl", 4.5);
        s.setId(id);
        return s;
    }

    private static CzlonekGrupy czlonek(Long id, GrupaProjektowa g, Student s, boolean lider, String status) {
        CzlonekGrupy c = new CzlonekGrupy();
        c.setId(id);
        c.setGrupa(g);
        c.setStudent(s);
        c.setCzyLider(lider);
        c.setStatus(status);
        return c;
    }

    private static Zgloszenie zgloszenie(Long id, Long temat, Long promotor, Long student, Long grupa) {
        Zgloszenie z = new Zgloszenie();
        z.setId(id);
        z.setTematId(temat);
        z.setPromotorId(promotor);
        z.setStudentId(student);
        z.setGrupaId(grupa);
        return z;
    }

    private static KartaZgloszenia karta(Long id, Long zgloszenie, Long promotor, String status) {
        KartaZgloszenia k = new KartaZgloszenia();
        k.setId(id);
        k.setZgloszenieId(zgloszenie);
        k.setPromotorId(promotor);
        k.setTytulPracy("Tytuł karty " + id);
        k.setStatus(status);
        return k;
    }
}
