package pl.polsl.promotorfinder;

import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import pl.polsl.promotorfinder.admin.AdminImportService;
import pl.polsl.promotorfinder.auth.KontaTestowe;
import pl.polsl.promotorfinder.auth.Role;
import pl.polsl.promotorfinder.auth.Uzytkownik;
import pl.polsl.promotorfinder.auth.UzytkownikRepository;
import pl.polsl.promotorfinder.promotor.PromotorRepository;
import pl.polsl.promotorfinder.promotor.Temat;
import pl.polsl.promotorfinder.promotor.TematRepository;
import pl.polsl.promotorfinder.student.Student;
import pl.polsl.promotorfinder.student.StudentRepository;

import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;

@Component
public class DataInitializer implements CommandLineRunner {

    /**
     * Dane startowe: pracownicy.csv oraz listy studentów, np. mat_lic.csv (kierunek i stopień z nazwy pliku).
     * Limity prac i domyślny kierunek promotora ustala admin, więc import ich nie wypełnia.
     */
    private static final Path KATALOG_DANYCH = Path.of("data");
    private static final String PLIK_PRACOWNIKOW = "pracownicy.csv";

    private final PromotorRepository promotorRepository;
    private final StudentRepository studentRepository;
    private final TematRepository tematRepository;
    private final AdminImportService importService;
    private final UzytkownikRepository uzytkownikRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(
            PromotorRepository promotorRepository,
            StudentRepository studentRepository,
            TematRepository tematRepository,
            AdminImportService importService,
            UzytkownikRepository uzytkownikRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.promotorRepository = promotorRepository;
        this.studentRepository = studentRepository;
        this.tematRepository = tematRepository;
        this.importService = importService;
        this.uzytkownikRepository = uzytkownikRepository;
        this.passwordEncoder = passwordEncoder;
    }

    private void createDevTestAccounts() {
        // 1. Aktywne konto dla pierwszego promotora z pracownicy.csv
        KontaTestowe.promotor(promotorRepository).ifPresent(p -> {
            String email = p.getEmail().trim().toLowerCase();
            if (!uzytkownikRepository.existsByEmail(email)) {
                uzytkownikRepository.save(new Uzytkownik(
                        email,
                        passwordEncoder.encode(KontaTestowe.HASLO_PROMOTORA),
                        p.getImie(),
                        p.getNazwisko(),
                        Role.PROMOTOR,
                        null,
                        p.getId(),
                        true
                ));
                System.out.println("Utworzono konto testowe promotora (" + email + " / "
                        + KontaTestowe.HASLO_PROMOTORA + ").");
            }
        });

        // 2. Aktywne konta testowe studentów (różne kierunki i stopnie)
        KontaTestowe.studenci(studentRepository).forEach(k -> {
            Student s = k.student();
            String email = s.getEmail().trim().toLowerCase();
            if (!uzytkownikRepository.existsByEmail(email)) {
                uzytkownikRepository.save(new Uzytkownik(
                        email,
                        passwordEncoder.encode(KontaTestowe.HASLO_STUDENTA),
                        s.getImie(),
                        s.getNazwisko(),
                        Role.STUDENT,
                        s.getId(),
                        null,
                        true
                ));
                System.out.println("Utworzono konto testowe studenta (" + email + " / "
                        + KontaTestowe.HASLO_STUDENTA + ").");
            }
        });
    }

    @Override
    public void run(String... args) throws Exception {
        if (promotorRepository.count() == 0) {
            Path plik = KATALOG_DANYCH.resolve(PLIK_PRACOWNIKOW);
            try (InputStream in = Files.newInputStream(plik)) {
                var wynik = importService.importPromoters(
                        PLIK_PRACOWNIKOW, in, 0, 0);
                System.out.println(PLIK_PRACOWNIKOW + ": " + wynik.message());
            }
        }

        if (studentRepository.count() == 0) {
            List<Path> listy;
            try (Stream<Path> pliki = Files.list(KATALOG_DANYCH)) {
                listy = pliki
                        .filter(p -> p.getFileName().toString().toLowerCase().endsWith(".csv"))
                        .filter(p -> !p.getFileName().toString().equalsIgnoreCase(PLIK_PRACOWNIKOW))
                        .sorted()
                        .toList();
            }
            for (Path plik : listy) {
                String nazwa = plik.getFileName().toString();
                AdminImportService.MetaStudiow meta = AdminImportService.metaZNazwyPliku(nazwa);
                try (InputStream in = Files.newInputStream(plik)) {
                    var wynik = importService.importStudents(
                            nazwa, in, meta.kierunek(), meta.stopien(), meta.forma(), false);
                    System.out.println(nazwa + ": " + wynik.message());
                }
            }
        }

        // Backfill kierunku dla istniejących tematów
        List<Temat> tematyToFix = tematRepository.findAll().stream()
                .filter(t -> t.getKierunek() == null || t.getKierunek().isBlank())
                .peek(t -> {
                    String fallback = (t.getPromotor() != null && t.getPromotor().getDomyslnyKierunek() != null)
                            ? t.getPromotor().getDomyslnyKierunek()
                            : "Informatyka";
                    t.setKierunek(fallback);
                })
                .toList();
        if (!tematyToFix.isEmpty()) {
            tematRepository.saveAll(tematyToFix);
        }

        if (!uzytkownikRepository.existsByEmail("admin@polsl.pl")) {
            uzytkownikRepository.save(new Uzytkownik(
                    "admin@polsl.pl",
                    passwordEncoder.encode("admin123"),
                    "Administrator",
                    "Dziekanatu",
                    Role.ADMIN,
                    null,
                    null,
                    true
            ));
            System.out.println("Utworzono domyślne konto administratora (admin@polsl.pl / admin123).");
        }
        createDevTestAccounts();
    }
}