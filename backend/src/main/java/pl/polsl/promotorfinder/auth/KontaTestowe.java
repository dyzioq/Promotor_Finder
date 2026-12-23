package pl.polsl.promotorfinder.auth;

import pl.polsl.promotorfinder.promotor.Promotor;
import pl.polsl.promotorfinder.promotor.PromotorRepository;
import pl.polsl.promotorfinder.student.Student;
import pl.polsl.promotorfinder.student.StudentRepository;

import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * Konta do szybkiego logowania (DEV): pierwszy promotor oraz pierwszy student z kilku list,
 * wczytanych z plików CSV w katalogu data/.
 */
public final class KontaTestowe {

    public static final String HASLO_PROMOTORA = "promotor123";
    public static final String HASLO_STUDENTA = "student123";

    /** Kierunek, stopień i etykieta dla przycisku szybkiego logowania. */
    private record Studia(String kierunek, String stopien, String etykieta) {}

    private static final List<Studia> STUDIA = List.of(
            new Studia("Informatyka", "inż", "INF inż."),
            new Studia("Informatyka", "mgr", "INF mgr"),
            new Studia("Matematyka", "lic", "MAT lic.")
    );

    public record KontoStudenta(Student student, String etykieta) {}

    private KontaTestowe() {}

    public static Optional<Promotor> promotor(PromotorRepository repo) {
        return repo.findAll().stream()
                .filter(p -> p.getEmail() != null && !p.getEmail().isBlank())
                .min(Comparator.comparing(Promotor::getId));
    }

    public static List<KontoStudenta> studenci(StudentRepository repo) {
        List<Student> wszyscy = repo.findAll();
        return STUDIA.stream()
                .map(st -> wszyscy.stream()
                        .filter(s -> s.getEmail() != null
                                && st.kierunek().equalsIgnoreCase(Objects.toString(s.getKierunek(), ""))
                                && st.stopien().equalsIgnoreCase(Objects.toString(s.getStopien(), "")))
                        .min(Comparator.comparing(Student::getId))
                        .map(s -> new KontoStudenta(s, st.etykieta()))
                        .orElse(null))
                .filter(Objects::nonNull)
                .toList();
    }
}
