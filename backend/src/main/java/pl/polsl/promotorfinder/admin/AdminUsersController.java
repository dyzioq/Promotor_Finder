package pl.polsl.promotorfinder.admin;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import pl.polsl.promotorfinder.auth.Role;
import pl.polsl.promotorfinder.auth.Uzytkownik;
import pl.polsl.promotorfinder.auth.UzytkownikRepository;
import pl.polsl.promotorfinder.promotor.Promotor;
import pl.polsl.promotorfinder.promotor.PromotorRepository;
import pl.polsl.promotorfinder.student.Student;
import pl.polsl.promotorfinder.student.StudentRepository;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/users")
public class AdminUsersController {

    private final PromotorRepository promotorRepository;
    private final StudentRepository studentRepository;
    private final UzytkownikRepository uzytkownikRepository;
    private final PasswordEncoder passwordEncoder;
    private final AdminImportService importService;

    public AdminUsersController(
            PromotorRepository promotorRepository,
            StudentRepository studentRepository,
            UzytkownikRepository uzytkownikRepository,
            PasswordEncoder passwordEncoder,
            AdminImportService importService
    ) {
        this.promotorRepository = promotorRepository;
        this.studentRepository = studentRepository;
        this.uzytkownikRepository = uzytkownikRepository;
        this.passwordEncoder = passwordEncoder;
        this.importService = importService;
    }

    public record DepartmentLimitRequest(String katedra, int inzLimit, int mgrLimit) {}
    public record CreateAdminRequest(String imie, String nazwisko, String email, String haslo) {}
    public record AdminDto(Long id, String imie, String nazwisko, String email, boolean aktywny) {}

    // ===================== PROMOTORZY =====================

    @GetMapping("/promotorzy")
    public List<Promotor> getPromoters() {
        return promotorRepository.findAll();
    }

    @PostMapping("/promotorzy")
    public ResponseEntity<?> createPromoter(@RequestBody Promotor p) {
        if (p.getEmail() == null || p.getEmail().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Adres e-mail jest wymagany."));
        }
        p.setId(null);
        p.setEmail(p.getEmail().trim().toLowerCase());
        if (p.getInzWolne() == 0 && p.getInzWszystkie() > 0) {
            p.setInzWolne(p.getInzWszystkie());
        }
        if (p.getMgrWolne() == 0 && p.getMgrWszystkie() > 0) {
            p.setMgrWolne(p.getMgrWszystkie());
        }
        return ResponseEntity.ok(promotorRepository.save(p));
    }

    @PutMapping("/promotorzy/{id}")
    public ResponseEntity<?> updatePromoter(@PathVariable Long id, @RequestBody Promotor dane) {
        Promotor p = promotorRepository.findById(id).orElse(null);
        if (p == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Nie znaleziono pracownika."));
        }

        int newInzTotal = Math.max(0, dane.getInzWszystkie());
        int newMgrTotal = Math.max(0, dane.getMgrWszystkie());
        int inzDelta = newInzTotal - p.getInzWszystkie();
        int mgrDelta = newMgrTotal - p.getMgrWszystkie();

        p.setTytul(dane.getTytul());
        p.setImie(dane.getImie());
        p.setNazwisko(dane.getNazwisko());
        p.setKatedra(dane.getKatedra());
        p.setDomyslnyKierunek(dane.getDomyslnyKierunek());
        p.setEmail(dane.getEmail() != null ? dane.getEmail().trim().toLowerCase() : p.getEmail());
        p.setPps(dane.isPps());
        p.setKierownikKatedry(dane.isKierownikKatedry());
        p.setInzWszystkie(newInzTotal);
        p.setInzWolne(Math.max(0, Math.min(newInzTotal, p.getInzWolne() + inzDelta)));
        p.setMgrWszystkie(newMgrTotal);
        p.setMgrWolne(Math.max(0, Math.min(newMgrTotal, p.getMgrWolne() + mgrDelta)));

        return ResponseEntity.ok(promotorRepository.save(p));
    }

    @DeleteMapping("/promotorzy/{id}")
    public ResponseEntity<?> deletePromoter(@PathVariable Long id) {
        try {
            promotorRepository.deleteById(id);
            return ResponseEntity.ok(Map.of("message", "Usunięto pracownika."));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Nie można usunąć pracownika, który ma przypisane tematy lub zgłoszenia."));
        }
    }

    @PatchMapping("/promotorzy/limity-katedra")
    public ResponseEntity<?> setDepartmentLimits(@RequestBody DepartmentLimitRequest req) {
        if (req.katedra() == null || req.katedra().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Wybierz katedrę."));
        }
        int inzLimit = Math.max(0, req.inzLimit());
        int mgrLimit = Math.max(0, req.mgrLimit());

        List<Promotor> matching = promotorRepository.findAll().stream()
                .filter(p -> p.getKatedra() != null && p.getKatedra().equalsIgnoreCase(req.katedra()))
                .toList();

        for (Promotor p : matching) {
            int inzDelta = inzLimit - p.getInzWszystkie();
            int mgrDelta = mgrLimit - p.getMgrWszystkie();
            p.setInzWszystkie(inzLimit);
            p.setInzWolne(Math.max(0, Math.min(inzLimit, p.getInzWolne() + inzDelta)));
            p.setMgrWszystkie(mgrLimit);
            p.setMgrWolne(Math.max(0, Math.min(mgrLimit, p.getMgrWolne() + mgrDelta)));
        }
        promotorRepository.saveAll(matching);

        return ResponseEntity.ok(Map.of(
                "updatedCount", matching.size(),
                "message", "Zaktualizowano limity dla " + matching.size() + " pracowników w katedrze " + req.katedra() + "."
        ));
    }

    @PostMapping("/promotorzy/import")
    public ResponseEntity<?> importPromoters(
            @RequestParam("file") MultipartFile file,
            @RequestParam(defaultValue = "3") int defaultInzLimit,
            @RequestParam(defaultValue = "2") int defaultMgrLimit
    ) {
        try {
            return ResponseEntity.ok(importService.importPromoters(file, defaultInzLimit, defaultMgrLimit));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", "Błąd importu: " + e.getMessage()));
        }
    }

    // ===================== STUDENCI =====================

    @GetMapping("/studenci")
    public List<Student> getStudents() {
        return studentRepository.findAll();
    }

    @PostMapping("/studenci")
    public ResponseEntity<?> createStudent(@RequestBody Student s) {
        if (s.getEmail() == null || s.getEmail().isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Adres e-mail jest wymagany."));
        }
        s.setId(null);
        s.setEmail(s.getEmail().trim().toLowerCase());
        return ResponseEntity.ok(studentRepository.save(s));
    }

    @PutMapping("/studenci/{id}")
    public ResponseEntity<?> updateStudent(@PathVariable Long id, @RequestBody Student dane) {
        Student s = studentRepository.findById(id).orElse(null);
        if (s == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Nie znaleziono studenta."));
        }
        s.setImie(dane.getImie());
        s.setNazwisko(dane.getNazwisko());
        s.setEmail(dane.getEmail() != null ? dane.getEmail().trim().toLowerCase() : s.getEmail());
        s.setSrednia(dane.getSrednia());
        s.setKierunek(dane.getKierunek());
        s.setStopien(dane.getStopien());
        s.setForma(dane.getForma());
        return ResponseEntity.ok(studentRepository.save(s));
    }

    @DeleteMapping("/studenci/{id}")
    public ResponseEntity<?> deleteStudent(@PathVariable Long id) {
        try {
            studentRepository.deleteById(id);
            return ResponseEntity.ok(Map.of("message", "Usunięto studenta."));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Nie można usunąć studenta, który ma aktywną grupę lub zgłoszenie."));
        }
    }

    @DeleteMapping("/studenci/lista")
    public ResponseEntity<?> deleteStudentGroupList(
            @RequestParam String kierunek,
            @RequestParam String stopien,
            @RequestParam String forma
    ) {
        List<Student> toDelete = studentRepository.findAll().stream()
                .filter(s -> kierunek.equalsIgnoreCase(s.getKierunek())
                        && stopien.equalsIgnoreCase(s.getStopien())
                        && forma.equalsIgnoreCase(s.getForma()))
                .toList();
        try {
            studentRepository.deleteAll(toDelete);
            return ResponseEntity.ok(Map.of(
                    "deletedCount", toDelete.size(),
                    "message", "Usunięto " + toDelete.size() + " studentów z listy (" + kierunek + ", " + stopien + ", " + forma + ")."
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Nie można usunąć części studentów (mają powiązane grupy lub zgłoszenia)."));
        }
    }

    @PostMapping("/studenci/import")
    public ResponseEntity<?> importStudents(
            @RequestParam("file") MultipartFile file,
            @RequestParam String kierunek,
            @RequestParam String stopien,
            @RequestParam String forma,
            @RequestParam(defaultValue = "false") boolean replaceExisting
    ) {
        try {
            return ResponseEntity.ok(
                    importService.importStudents(file, kierunek, stopien, forma, replaceExisting)
            );
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of("message", "Błąd importu: " + e.getMessage()));
        }
    }

    // ===================== ADMINISTRATORZY =====================

    @GetMapping("/admini")
    public List<AdminDto> getAdmins() {
        return uzytkownikRepository.findAll().stream()
                .filter(u -> u.getRola() == Role.ADMIN)
                .map(u -> new AdminDto(u.getId(), u.getImie(), u.getNazwisko(), u.getEmail(), u.isAktywny()))
                .toList();
    }

    @PostMapping("/admini")
    public ResponseEntity<?> createAdmin(@RequestBody CreateAdminRequest req) {
        String email = req.email() != null ? req.email().trim().toLowerCase() : "";
        if (email.isBlank() || req.haslo() == null || req.haslo().length() < 6) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Wymagany poprawny adres e-mail oraz hasło (min. 6 znaków)."));
        }
        if (uzytkownikRepository.existsByEmail(email)) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Konto o podanym adresie e-mail już istnieje."));
        }

        Uzytkownik saved = uzytkownikRepository.save(new Uzytkownik(
                email,
                passwordEncoder.encode(req.haslo()),
                req.imie() != null ? req.imie().trim() : "Administrator",
                req.nazwisko() != null ? req.nazwisko().trim() : "",
                Role.ADMIN,
                null,
                null,
                true
        ));
        return ResponseEntity.ok(new AdminDto(
                saved.getId(), saved.getImie(), saved.getNazwisko(), saved.getEmail(), saved.isAktywny()
        ));
    }

    @DeleteMapping("/admini/{id}")
    public ResponseEntity<?> deleteAdmin(
            @PathVariable Long id,
            @AuthenticationPrincipal Uzytkownik currentUser
    ) {
        if (currentUser != null && currentUser.getId().equals(id)) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Nie możesz usunąć aktualnie zalogowanego konta administratora."));
        }
        uzytkownikRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("message", "Usunięto konto administratora."));
    }
}