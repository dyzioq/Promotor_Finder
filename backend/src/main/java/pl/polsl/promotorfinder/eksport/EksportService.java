package pl.polsl.promotorfinder.eksport;

import org.springframework.stereotype.Service;
import pl.polsl.promotorfinder.promotor.*;
import pl.polsl.promotorfinder.student.*;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Buduje zestawienia. Parametr katedra = null oznacza wszystkie katedry. */
@Service
public class EksportService {

    private final PromotorRepository promotorRepository;
    private final TematRepository tematRepository;
    private final StudentRepository studentRepository;
    private final ZgloszenieRepository zgloszenieRepository;
    private final KartaZgloszeniaRepository kartaRepository;
    private final CzlonekGrupyRepository czlonekRepository;

    public EksportService(
            PromotorRepository promotorRepository,
            TematRepository tematRepository,
            StudentRepository studentRepository,
            ZgloszenieRepository zgloszenieRepository,
            KartaZgloszeniaRepository kartaRepository,
            CzlonekGrupyRepository czlonekRepository
    ) {
        this.promotorRepository = promotorRepository;
        this.tematRepository = tematRepository;
        this.studentRepository = studentRepository;
        this.zgloszenieRepository = zgloszenieRepository;
        this.kartaRepository = kartaRepository;
        this.czlonekRepository = czlonekRepository;
    }

    /** Praca studenta lub grupy: zgłoszenie na temat i/lub karta (karta może istnieć bez zgłoszenia). */
    private record Praca(Zgloszenie zgloszenie, KartaZgloszenia karta, Temat temat, Promotor promotor) {

        boolean przydzielona() {
            if (zgloszenie != null && "ODRZUCONE".equals(zgloszenie.getStatus())) return false;
            return (zgloszenie != null && "ZAAKCEPTOWANE".equals(zgloszenie.getStatus()))
                    || (karta != null && "ZATWIERDZONA".equals(karta.getStatus()));
        }

        String tytul() {
            if (karta != null && karta.getTytulPracy() != null) return karta.getTytulPracy();
            return temat != null ? temat.getTytul() : null;
        }

        String stopien() {
            if (temat != null && temat.getStopien() != null) return temat.getStopien();
            if (karta == null || karta.getTypPracy() == null) return null;
            if (RecenzentService.czyMagisterska(karta.getTypPracy())) return "mgr";
            return "LICENCJACKA".equals(karta.getTypPracy()) ? "lic" : "inż";
        }

        String kierunek() {
            if (temat != null && temat.getKierunek() != null) return temat.getKierunek();
            return karta != null ? karta.getKierunek() : null;
        }

        /** Student z grupą może wybrać temat indywidualny – wtedy grupa nie jest autorem pracy. */
        Long grupaId() {
            if (zgloszenie == null || (temat != null && !temat.isGrupowy())) return null;
            return zgloszenie.getGrupaId();
        }
    }

    /** Dane wczytane jednorazowo na potrzeby raportu. */
    private record Dane(
            Map<Long, Promotor> promotorzy,
            Map<Long, Student> studenci,
            Map<Long, List<CzlonekGrupy>> grupy,
            List<Temat> tematy,
            List<Praca> prace
    ) {}

    public Raport przydzieloneTematy(String katedra) {
        Dane dane = wczytaj(katedra);
        List<List<Object>> wiersze = dane.prace().stream()
                .filter(Praca::przydzielona)
                .sorted(wgPromotoraITytulu())
                .map(p -> {
                    Recenzent rec = recenzent(p, dane);
                    return wiersz(
                            p.tytul(),
                            p.stopien(),
                            p.kierunek(),
                            nazwa(p.promotor()),
                            katedra(p.promotor()),
                            autorzy(p, dane),
                            nazwaGrupy(p, dane),
                            rec.nazwa(),
                            statusKarty(p.karta())
                    );
                })
                .toList();
        return new Raport("Przydzielone tematy", List.of(
                "Temat pracy", "Stopień", "Kierunek", "Promotor", "Katedra",
                "Autorzy", "Grupa", "Proponowany recenzent", "Status karty"
        ), wiersze);
    }

    public Raport skladyGrup(String katedra) {
        Dane dane = wczytaj(katedra);

        // Praca grupy: najpierw przydzielona, potem z kartą, na końcu najnowsze zgłoszenie.
        Map<Long, Praca> pracaGrupy = dane.prace().stream()
                .filter(p -> p.grupaId() != null)
                .collect(Collectors.toMap(Praca::grupaId, Function.identity(), EksportService::wazniejszaPraca));

        List<List<Object>> wiersze = new ArrayList<>();
        dane.grupy().values().stream()
                .filter(czlonkowie -> katedra == null
                        || pracaGrupy.containsKey(czlonkowie.get(0).getGrupa().getId()))
                .sorted(Comparator.comparing(c -> tekst(c.get(0).getGrupa().getNazwa()), String.CASE_INSENSITIVE_ORDER))
                .forEach(czlonkowie -> {
                    GrupaProjektowa grupa = czlonkowie.get(0).getGrupa();
                    Praca praca = pracaGrupy.get(grupa.getId());
                    for (CzlonekGrupy c : czlonkowie) {
                        Student s = c.getStudent();
                        wiersze.add(wiersz(
                                grupa.getNazwa(),
                                grupa.isZamknieta() ? "zamknięta" : "otwarta",
                                s.getNazwisko(),
                                s.getImie(),
                                s.getEmail(),
                                c.isCzyLider() ? "lider" : "członek",
                                "confirmed".equals(c.getStatus()) ? "potwierdzony" : "zaproszony",
                                s.getKierunek(),
                                s.getStopien(),
                                s.getForma(),
                                s.getSrednia(),
                                praca != null ? praca.tytul() : null,
                                praca != null ? nazwa(praca.promotor()) : null,
                                praca == null ? "brak zgłoszenia" : praca.przydzielona() ? "przydzielony" : "zgłoszony"
                        ));
                    }
                });
        return new Raport("Składy grup", List.of(
                "Grupa", "Stan grupy", "Nazwisko", "Imię", "E-mail", "Rola", "Członkostwo",
                "Kierunek", "Stopień", "Forma", "Średnia", "Temat", "Promotor", "Status tematu"
        ), wiersze);
    }

    public Raport proponowaniRecenzenci(String katedra) {
        Dane dane = wczytaj(katedra);
        List<List<Object>> wiersze = new ArrayList<>();

        Set<Long> tematyZKarta = new HashSet<>();
        dane.prace().stream()
                .filter(p -> p.karta() != null)
                .sorted(wgPromotoraITytulu())
                .forEach(p -> {
                    if (p.temat() != null) tematyZKarta.add(p.temat().getId());
                    Recenzent rec = recenzent(p, dane);
                    if (rec.nazwa() == null) return;
                    wiersze.add(wiersz(rec.nazwa(), katedra(rec.osoba()), p.tytul(), p.stopien(), p.kierunek(),
                            nazwa(p.promotor()), katedra(p.promotor()), autorzy(p, dane), statusKarty(p.karta())));
                });

        // Propozycje zapisane przy temacie, do którego nie ma jeszcze żadnej karty.
        dane.tematy().stream()
                .filter(t -> t.getRecenzent() != null && !tematyZKarta.contains(t.getId()))
                .forEach(t -> wiersze.add(wiersz(
                        nazwa(t.getRecenzent()), katedra(t.getRecenzent()), t.getTytul(), t.getStopien(),
                        t.getKierunek(), nazwa(t.getPromotor()), katedra(t.getPromotor()), null, "brak karty")));

        return new Raport("Proponowani recenzenci", List.of(
                "Proponowany recenzent", "Katedra recenzenta", "Temat pracy", "Stopień", "Kierunek",
                "Promotor", "Katedra promotora", "Autorzy", "Status karty"
        ), wiersze);
    }

    public Raport limity(String katedra) {
        List<List<Object>> wiersze = promotorRepository.findAll().stream()
                .filter(p -> wKatedrze(p, katedra))
                .sorted(Comparator.comparing((Promotor p) -> tekst(p.getKatedra()))
                        .thenComparing(p -> tekst(p.getNazwisko())))
                .map(p -> wiersz(
                        nazwa(p),
                        p.getKatedra(),
                        p.getInzWszystkie(),
                        Math.max(0, p.getInzWszystkie() - p.getInzWolne()),
                        p.getInzWolne(),
                        p.getMgrWszystkie(),
                        Math.max(0, p.getMgrWszystkie() - p.getMgrWolne()),
                        p.getMgrWolne()
                ))
                .toList();
        return new Raport("Limity", List.of(
                "Promotor", "Katedra",
                "I st. limit", "I st. wykorzystane", "I st. wolne",
                "II st. limit", "II st. wykorzystane", "II st. wolne"
        ), wiersze);
    }

    private Dane wczytaj(String katedra) {
        Map<Long, Promotor> promotorzy = promotorRepository.findAll().stream()
                .collect(Collectors.toMap(Promotor::getId, Function.identity()));
        Map<Long, Student> studenci = studentRepository.findAll().stream()
                .collect(Collectors.toMap(Student::getId, Function.identity()));
        List<Temat> tematy = tematRepository.findAll();
        Map<Long, Temat> tematyWgId = tematy.stream()
                .collect(Collectors.toMap(Temat::getId, Function.identity()));
        Map<Long, List<CzlonekGrupy>> grupy = czlonekRepository.findAll().stream()
                .sorted(Comparator.comparing(CzlonekGrupy::isCzyLider).reversed()
                        .thenComparing(CzlonekGrupy::getId))
                .collect(Collectors.groupingBy(c -> c.getGrupa().getId(), LinkedHashMap::new, Collectors.toList()));

        // Student może wygenerować kartę wielokrotnie: liczy się zatwierdzona, a potem najnowsza.
        Map<Long, KartaZgloszenia> kartyZgloszen = new HashMap<>();
        List<KartaZgloszenia> kartyBezZgloszenia = new ArrayList<>();
        for (KartaZgloszenia k : kartaRepository.findAll()) {
            if (k.getZgloszenieId() == null) kartyBezZgloszenia.add(k);
            else kartyZgloszen.merge(k.getZgloszenieId(), k, EksportService::wazniejszaKarta);
        }

        // Członkowie grupy (lub ten sam student) mogą zgłosić się na jeden temat kilka razy – to wciąż jedna praca.
        Map<String, Praca> praceWgAutora = new LinkedHashMap<>();
        for (Zgloszenie z : zgloszenieRepository.findAll()) {
            Temat temat = z.getTematId() != null ? tematyWgId.get(z.getTematId()) : null;
            Promotor promotor = temat != null ? temat.getPromotor() : promotorzy.get(z.getPromotorId());
            Praca praca = new Praca(z, kartyZgloszen.remove(z.getId()), temat, promotor);
            String autor = praca.grupaId() != null ? "g" + praca.grupaId() : "s" + z.getStudentId();
            praceWgAutora.merge(z.getTematId() + "/" + autor, praca, EksportService::wazniejszaPraca);
        }
        List<Praca> prace = new ArrayList<>(praceWgAutora.values());
        // Pozostałe karty wskazują na zgłoszenie, którego już nie ma, albo nigdy go nie miały.
        kartyBezZgloszenia.addAll(kartyZgloszen.values());
        for (KartaZgloszenia k : kartyBezZgloszenia) {
            prace.add(new Praca(null, k, null, promotorzy.get(k.getPromotorId())));
        }

        return new Dane(
                promotorzy,
                studenci,
                grupy,
                tematy.stream().filter(t -> wKatedrze(t.getPromotor(), katedra)).toList(),
                prace.stream().filter(p -> wKatedrze(p.promotor(), katedra)).toList()
        );
    }

    private static Praca wazniejszaPraca(Praca a, Praca b) {
        if (a.przydzielona() != b.przydzielona()) return a.przydzielona() ? a : b;
        if ((a.karta() != null) != (b.karta() != null)) return a.karta() != null ? a : b;
        return a.zgloszenie().getId() >= b.zgloszenie().getId() ? a : b;
    }

    private static KartaZgloszenia wazniejszaKarta(KartaZgloszenia a, KartaZgloszenia b) {
        boolean aZatw = "ZATWIERDZONA".equals(a.getStatus());
        boolean bZatw = "ZATWIERDZONA".equals(b.getStatus());
        if (aZatw != bZatw) return aZatw ? a : b;
        return a.getId() >= b.getId() ? a : b;
    }

    private record Recenzent(String nazwa, Promotor osoba) {}

    /** Karta ma pierwszeństwo przed tematem; starsze karty mają tylko nazwisko zapisane tekstem. */
    private static Recenzent recenzent(Praca p, Dane dane) {
        KartaZgloszenia karta = p.karta();
        if (karta != null) {
            Promotor osoba = karta.getRecenzentId() != null ? dane.promotorzy().get(karta.getRecenzentId()) : null;
            if (osoba != null) return new Recenzent(nazwa(osoba), osoba);
            if (karta.getRecenzent() != null && !karta.getRecenzent().isBlank()) {
                return new Recenzent(karta.getRecenzent(), null);
            }
        }
        Promotor zTematu = p.temat() != null ? p.temat().getRecenzent() : null;
        return new Recenzent(nazwa(zTematu), zTematu);
    }

    private static String autorzy(Praca p, Dane dane) {
        List<CzlonekGrupy> czlonkowie = p.grupaId() != null ? dane.grupy().get(p.grupaId()) : null;
        if (czlonkowie != null) {
            return czlonkowie.stream()
                    .filter(c -> "confirmed".equals(c.getStatus()))
                    .map(c -> imieNazwisko(c.getStudent()))
                    .collect(Collectors.joining(", "));
        }
        if (p.karta() != null && p.karta().getAutorzy() != null) return p.karta().getAutorzy();
        Long studentId = p.zgloszenie() != null ? p.zgloszenie().getStudentId() : p.karta().getStudentId();
        Student s = studentId != null ? dane.studenci().get(studentId) : null;
        return s != null ? imieNazwisko(s) : null;
    }

    private static String nazwaGrupy(Praca p, Dane dane) {
        List<CzlonekGrupy> czlonkowie = p.grupaId() != null ? dane.grupy().get(p.grupaId()) : null;
        return czlonkowie != null ? czlonkowie.get(0).getGrupa().getNazwa() : null;
    }

    private static String statusKarty(KartaZgloszenia karta) {
        if (karta == null || karta.getStatus() == null) return "brak karty";
        return switch (karta.getStatus()) {
            case "ZATWIERDZONA" -> "zatwierdzona";
            case "DO_POPRAWY" -> "do poprawy";
            case "ROBOCZA", "ZLOZONA" -> "do weryfikacji";
            default -> karta.getStatus();
        };
    }

    private static Comparator<Praca> wgPromotoraITytulu() {
        return Comparator.comparing((Praca p) -> p.promotor() != null ? tekst(p.promotor().getNazwisko()) : "")
                .thenComparing(p -> tekst(p.tytul()));
    }

    private static boolean wKatedrze(Promotor p, String katedra) {
        return katedra == null
                || (p != null && p.getKatedra() != null && p.getKatedra().equalsIgnoreCase(katedra));
    }

    private static String nazwa(Promotor p) {
        return p != null ? p.getPelnaNazwa() : null;
    }

    private static String katedra(Promotor p) {
        return p != null ? p.getKatedra() : null;
    }

    private static String imieNazwisko(Student s) {
        return tekst(s.getImie()) + " " + tekst(s.getNazwisko());
    }

    private static String tekst(String s) {
        return s != null ? s : "";
    }

    private static List<Object> wiersz(Object... komorki) {
        return Arrays.asList(komorki); // w przeciwieństwie do List.of dopuszcza null
    }
}
