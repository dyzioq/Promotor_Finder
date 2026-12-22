package pl.polsl.promotorfinder.student;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.polsl.promotorfinder.harmonogram.OperacjaNiedozwolonaException;
import pl.polsl.promotorfinder.promotor.StatusTematu;
import pl.polsl.promotorfinder.promotor.Temat;
import pl.polsl.promotorfinder.promotor.TematRepository;

import java.util.ArrayList;
import java.util.List;

/** Reguły zapisu na temat: rezerwacja, skład i liczebność grupy, średnia, jedno zgłoszenie naraz. */
@Service
public class ZgloszenieService {

    public static final String OCZEKUJACE = "OCZEKUJACE";
    public static final String ZAAKCEPTOWANE = "ZAAKCEPTOWANE";
    public static final String ODRZUCONE = "ODRZUCONE";

    private final ZgloszenieRepository zgloszenieRepository;
    private final TematRepository tematRepository;
    private final StudentRepository studentRepository;
    private final CzlonekGrupyRepository czlonekRepository;

    public ZgloszenieService(
            ZgloszenieRepository zgloszenieRepository,
            TematRepository tematRepository,
            StudentRepository studentRepository,
            CzlonekGrupyRepository czlonekRepository
    ) {
        this.zgloszenieRepository = zgloszenieRepository;
        this.tematRepository = tematRepository;
        this.studentRepository = studentRepository;
        this.czlonekRepository = czlonekRepository;
    }

    /** Zapisuje studenta (lub jego grupę) na temat, zastępując wcześniejszy, nierozpatrzony wybór. */
    @Transactional
    public Zgloszenie zapisz(Long tematId, Long studentId) {
        Temat temat = tematId == null ? null : tematRepository.findById(tematId).orElse(null);
        if (temat == null || temat.getStatusWeryfikacji() != StatusTematu.ZATWIERDZONY) {
            throw blad("Ten temat nie jest dostępny do zapisów.");
        }
        Student student = studentId == null ? null : studentRepository.findById(studentId).orElse(null);
        if (student == null) {
            throw blad("Nie znaleziono studenta.");
        }
        if (temat.isZarezerwowany() && !zarezerwowanyDla(temat, student)) {
            throw blad("Temat jest zarezerwowany dla innego studenta/grupy.");
        }
        if (zgloszenieRepository.findByTematIdOrderBySredniaDesc(tematId).stream()
                .anyMatch(z -> ZAAKCEPTOWANE.equals(z.getStatus()))) {
            throw blad("Ten temat został już przydzielony.");
        }

        CzlonekGrupy czlonkostwo = czlonekRepository.findByStudentId(studentId).orElse(null);
        List<CzlonekGrupy> grupa = czlonkostwo == null
                ? List.of()
                : czlonekRepository.findByGrupaId(czlonkostwo.getGrupa().getId());

        List<Zgloszenie> poprzednie = new ArrayList<>(zgloszenieRepository.findByStudentId(studentId));
        Long grupaId = null;
        List<Student> autorzy = List.of(student);

        if (temat.isGrupowy()) {
            sprawdzGrupe(temat, czlonkostwo, grupa);
            grupaId = czlonkostwo.getGrupa().getId();
            autorzy = grupa.stream().map(CzlonekGrupy::getStudent).toList();
            for (Student s : autorzy) {
                if (!s.getId().equals(studentId)) {
                    poprzednie.addAll(zgloszenieRepository.findByStudentId(s.getId()));
                }
            }
        } else if (czlonkostwo != null && zgloszenieRepository
                .findByGrupaId(czlonkostwo.getGrupa().getId()).stream()
                .anyMatch(z -> !studentId.equals(z.getStudentId()) && !ODRZUCONE.equals(z.getStatus()))) {
            throw blad("Twoja grupa jest już zapisana na temat. Najpierw lider musi z niego zrezygnować.");
        }

        if (poprzednie.stream().anyMatch(z -> ZAAKCEPTOWANE.equals(z.getStatus()))) {
            throw blad("Student lub członek grupy ma już przydzielony temat.");
        }
        zgloszenieRepository.deleteAll(poprzednie.stream()
                .filter(z -> OCZEKUJACE.equals(z.getStatus()))
                .toList());

        Zgloszenie z = new Zgloszenie();
        z.setTematId(tematId);
        z.setPromotorId(temat.getPromotor().getId());
        z.setStudentId(studentId);
        z.setGrupaId(grupaId);
        z.setSrednia(srednia(autorzy));
        return zgloszenieRepository.save(z);
    }

    /** Średnia arytmetyczna średnich ocen, zaokrąglona do 2 miejsc. */
    public static double srednia(List<Student> studenci) {
        double srednia = studenci.stream().mapToDouble(Student::getSrednia).average().orElse(0);
        return Math.round(srednia * 100) / 100.0;
    }

    private static void sprawdzGrupe(Temat temat, CzlonekGrupy czlonkostwo, List<CzlonekGrupy> grupa) {
        if (czlonkostwo == null) {
            throw blad("Ten temat wymaga utworzenia grupy projektowej.");
        }
        if (!czlonkostwo.isCzyLider()) {
            throw blad("Tylko lider może zapisać grupę na temat.");
        }
        if (!czlonkostwo.getGrupa().isZamknieta()
                || grupa.stream().anyMatch(c -> !"confirmed".equals(c.getStatus()))) {
            throw blad("Najpierw wszyscy członkowie muszą potwierdzić udział, a lider zamknąć skład grupy.");
        }
        boolean zaMalo = temat.getMinOsob() > 0 && grupa.size() < temat.getMinOsob();
        boolean zaDuzo = temat.getMaxOsob() > 0 && grupa.size() > temat.getMaxOsob();
        if (zaMalo || zaDuzo) {
            throw blad("Liczba osób w grupie (" + grupa.size() + ") nie mieści się w limicie tematu ("
                    + temat.getMinOsob() + "–" + temat.getMaxOsob() + ").");
        }
    }

    private static boolean zarezerwowanyDla(Temat temat, Student student) {
        return temat.getZarezerwowanyDlaEmail() != null && student.getEmail() != null
                && temat.getZarezerwowanyDlaEmail().trim().equalsIgnoreCase(student.getEmail().trim());
    }

    private static OperacjaNiedozwolonaException blad(String komunikat) {
        return new OperacjaNiedozwolonaException(komunikat);
    }
}
