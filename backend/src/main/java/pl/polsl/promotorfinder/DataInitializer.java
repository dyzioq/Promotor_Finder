package pl.polsl.promotorfinder;

import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import pl.polsl.promotorfinder.admin.ExcelService;
import pl.polsl.promotorfinder.auth.Role;
import pl.polsl.promotorfinder.auth.Uzytkownik;
import pl.polsl.promotorfinder.auth.UzytkownikRepository;
import pl.polsl.promotorfinder.promotor.Promotor;
import pl.polsl.promotorfinder.promotor.PromotorRepository;
import pl.polsl.promotorfinder.promotor.Temat;
import pl.polsl.promotorfinder.promotor.TematRepository;
import pl.polsl.promotorfinder.student.Student;
import pl.polsl.promotorfinder.student.StudentRepository;

import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {

    private final PromotorRepository promotorRepository;
    private final StudentRepository studentRepository;
    private final TematRepository tematRepository;
    private final ExcelService excelService;
    private final UzytkownikRepository uzytkownikRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(
            PromotorRepository promotorRepository,
            StudentRepository studentRepository,
            TematRepository tematRepository,
            ExcelService excelService,
            UzytkownikRepository uzytkownikRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.promotorRepository = promotorRepository;
        this.studentRepository = studentRepository;
        this.tematRepository = tematRepository;
        this.excelService = excelService;
        this.uzytkownikRepository = uzytkownikRepository;
        this.passwordEncoder = passwordEncoder;
    }

    private void createDevTestAccounts() {
        // 1. Aktywne konto dla pierwszego promotora z bazy Excel
        promotorRepository.findAll().stream()
                .filter(p -> p.getEmail() != null && !p.getEmail().isBlank())
                .findFirst()
                .ifPresent(p -> {
                    String email = p.getEmail().trim().toLowerCase();
                    if (!uzytkownikRepository.existsByEmail(email)) {
                        uzytkownikRepository.save(new Uzytkownik(
                                email,
                                passwordEncoder.encode("promotor123"),
                                p.getImie(),
                                p.getNazwisko(),
                                Role.PROMOTOR,
                                null,
                                p.getId(),
                                true
                        ));
                        System.out.println("Utworzono konto testowe promotora (" + email + " / promotor123).");
                    }
                });

        // 2. Aktywne konta testowe studentów (różne kierunki i stopnie)
        List<String> devStudentEmails = List.of(
                "marek.zajac@polsl.pl",        // Informatyka, inż
                "anna.kowalczyk@polsl.pl",     // Informatyka, mgr
                "weronika.jankowska@polsl.pl"  // Matematyka, inż
        );

        studentRepository.findAll().stream()
                .filter(s -> s.getEmail() != null && devStudentEmails.contains(s.getEmail().toLowerCase()))
                .forEach(s -> {
                    String email = s.getEmail().trim().toLowerCase();
                    if (!uzytkownikRepository.existsByEmail(email)) {
                        uzytkownikRepository.save(new Uzytkownik(
                                email,
                                passwordEncoder.encode("student123"),
                                s.getImie(),
                                s.getNazwisko(),
                                Role.STUDENT,
                                s.getId(),
                                null,
                                true
                        ));
                        System.out.println("Utworzono konto testowe studenta (" + email + " / student123).");
                    }
                });
    }

    @Override
    public void run(String... args) throws Exception {
        if (promotorRepository.count() == 0) {
            List<Promotor> promotorzy = excelService.wczytajPromotorow();
            promotorzy.forEach(p -> {
                p.setId(null);
                if (p.getDomyslnyKierunek() == null || p.getDomyslnyKierunek().isBlank()) {
                    p.setDomyslnyKierunek(detectDefaultMajor(p.getKatedra()));
                }
            });
            promotorRepository.saveAll(promotorzy);
            System.out.println("Zaimportowano " + promotorzy.size() + " promotorów z Excela do PostgreSQL.");
        } else {
            // Backfill domyślnego kierunku dla już zapisanych promotorów
            List<Promotor> promotorzyToFix = promotorRepository.findAll().stream()
                    .filter(p -> p.getDomyslnyKierunek() == null || p.getDomyslnyKierunek().isBlank())
                    .peek(p -> p.setDomyslnyKierunek(detectDefaultMajor(p.getKatedra())))
                    .toList();
            if (!promotorzyToFix.isEmpty()) {
                promotorRepository.saveAll(promotorzyToFix);
            }
        }

        if (studentRepository.count() == 0) {
            studentRepository.saveAll(List.of(
                    new Student("Paweł", "Nowak", "pawel.nowak@polsl.pl", 4.50, "Informatyka", "inż", "stacjonarne"),
                    new Student("Marek", "Zając", "marek.zajac@polsl.pl", 4.20, "Informatyka", "inż", "stacjonarne"),
                    new Student("Katarzyna", "Wójcik", "k.wojcik@polsl.pl", 4.80, "Informatyka", "inż", "stacjonarne"),
                    new Student("Tomasz", "Lewandowski", "t.lewandowski@polsl.pl", 3.90, "Informatyka", "inż", "niestacjonarne"),
                    new Student("Anna", "Kowalczyk", "anna.kowalczyk@polsl.pl", 4.95, "Informatyka", "mgr", "stacjonarne"),
                    new Student("Michał", "Zieliński", "michal.zielinski@polsl.pl", 4.10, "Informatyka", "mgr", "stacjonarne"),
                    new Student("Julia", "Szymańska", "julia.szymanska@polsl.pl", 4.65, "IDiSI", "inż", "stacjonarne"),
                    new Student("Jakub", "Woźniak", "jakub.wozniak@polsl.pl", 3.75, "IDiSI", "inż", "stacjonarne"),
                    new Student("Natalia", "Dąbrowska", "natalia.dabrowska@polsl.pl", 4.40, "IDiSI", "inż", "stacjonarne"),
                    new Student("Kamil", "Kozłowski", "kamil.kozlowski@polsl.pl", 4.30, "IDiSI", "mgr", "stacjonarne"),
                    new Student("Weronika", "Jankowska", "weronika.jankowska@polsl.pl", 4.85, "Matematyka", "inż", "stacjonarne"),
                    new Student("Dawid", "Mazur", "dawid.mazur@polsl.pl", 3.55, "Matematyka", "inż", "stacjonarne"),
                    new Student("Aleksandra", "Kwiatkowska", "a.kwiatkowska@polsl.pl", 4.70, "Matematyka", "mgr", "stacjonarne"),
                    new Student("Szymon", "Krawczyk", "szymon.krawczyk@polsl.pl", 4.05, "Informatyka", "inż", "niestacjonarne"),
                    new Student("Zuzanna", "Piotrowska", "zuzanna.piotrowska@polsl.pl", 4.60, "IDiSI", "inż", "niestacjonarne"),
                    new Student("Bartosz", "Grabowski", "bartosz.grabowski@polsl.pl", 3.40, "Informatyka", "mgr", "niestacjonarne")
            ));
            System.out.println("Zaimportowano 16 studentów startowych do PostgreSQL.");
        } else {
            // Backfill nowych pól dla istniejących studentów w bazie
            List<Student> studenciToFix = studentRepository.findAll().stream()
                    .filter(s -> s.getKierunek() == null || s.getStopien() == null || s.getForma() == null)
                    .peek(s -> {
                        if (s.getKierunek() == null) s.setKierunek("Informatyka");
                        if (s.getStopien() == null) s.setStopien("inż");
                        if (s.getForma() == null) s.setForma("stacjonarne");
                    })
                    .toList();
            if (!studenciToFix.isEmpty()) {
                studentRepository.saveAll(studenciToFix);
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

    private String detectDefaultMajor(String katedra) {
        if (katedra != null && katedra.toUpperCase().contains("RMS1")) {
            return "Matematyka";
        }
        return "Informatyka";
    }
}