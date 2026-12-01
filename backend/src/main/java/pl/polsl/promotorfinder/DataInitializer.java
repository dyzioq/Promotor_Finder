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
import pl.polsl.promotorfinder.student.Student;
import pl.polsl.promotorfinder.student.StudentRepository;

import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {

    private final PromotorRepository promotorRepository;
    private final StudentRepository studentRepository;
    private final ExcelService excelService;
    private final UzytkownikRepository uzytkownikRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(
            PromotorRepository promotorRepository,
            StudentRepository studentRepository,
            ExcelService excelService,
            UzytkownikRepository uzytkownikRepository,
            PasswordEncoder passwordEncoder
    ) {
        this.promotorRepository = promotorRepository;
        this.studentRepository = studentRepository;
        this.excelService = excelService;
        this.uzytkownikRepository = uzytkownikRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) throws Exception {
        if (promotorRepository.count() == 0) {
            List<Promotor> promotorzy = excelService.wczytajPromotorow();
            promotorzy.forEach(p -> p.setId(null));
            promotorRepository.saveAll(promotorzy);
            System.out.println("Zaimportowano " + promotorzy.size() + " promotorów z Excela do PostgreSQL.");
        }

        if (studentRepository.count() == 0) {
            studentRepository.saveAll(List.of(
                    new Student("Paweł", "Nowak", "pawel.nowak@polsl.pl", 4.50),
                    new Student("Marek", "Zając", "marek.zajac@polsl.pl", 4.20),
                    new Student("Katarzyna", "Wójcik", "k.wojcik@polsl.pl", 4.80),
                    new Student("Tomasz", "Lewandowski", "t.lewandowski@polsl.pl", 3.90),
                    new Student("Anna", "Kowalczyk", "anna.kowalczyk@polsl.pl", 4.95),
                    new Student("Michał", "Zieliński", "michal.zielinski@polsl.pl", 4.10),
                    new Student("Julia", "Szymańska", "julia.szymanska@polsl.pl", 4.65),
                    new Student("Jakub", "Woźniak", "jakub.wozniak@polsl.pl", 3.75),
                    new Student("Natalia", "Dąbrowska", "natalia.dabrowska@polsl.pl", 4.40),
                    new Student("Kamil", "Kozłowski", "kamil.kozlowski@polsl.pl", 4.30),
                    new Student("Weronika", "Jankowska", "weronika.jankowska@polsl.pl", 4.85),
                    new Student("Dawid", "Mazur", "dawid.mazur@polsl.pl", 3.55),
                    new Student("Aleksandra", "Kwiatkowska", "a.kwiatkowska@polsl.pl", 4.70),
                    new Student("Szymon", "Krawczyk", "szymon.krawczyk@polsl.pl", 4.05),
                    new Student("Zuzanna", "Piotrowska", "zuzanna.piotrowska@polsl.pl", 4.60),
                    new Student("Bartosz", "Grabowski", "bartosz.grabowski@polsl.pl", 3.40)
            ));
            System.out.println("Zaimportowano 16 studentów startowych do PostgreSQL.");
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
    }
}