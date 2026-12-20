package pl.polsl.promotorfinder.auth;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import pl.polsl.promotorfinder.promotor.Promotor;
import pl.polsl.promotorfinder.promotor.PromotorRepository;
import pl.polsl.promotorfinder.student.Student;
import pl.polsl.promotorfinder.student.StudentRepository;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Pattern POLSL_EMAIL_PATTERN =
            Pattern.compile("^[a-zA-Z0-9._%+-]+@(student\\.)?polsl\\.pl$", Pattern.CASE_INSENSITIVE);
    private static final SecureRandom RANDOM = new SecureRandom();

    private final AuthenticationManager authenticationManager;
    private final UzytkownikRepository uzytkownikRepository;
    private final StudentRepository studentRepository;
    private final PromotorRepository promotorRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final EmailVerificationService emailVerificationService;

    @Value("${app.dev-quick-login:true}")
    private boolean devQuickLoginEnabled;

    public AuthController(
            AuthenticationManager authenticationManager,
            UzytkownikRepository uzytkownikRepository,
            StudentRepository studentRepository,
            PromotorRepository promotorRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            EmailVerificationService emailVerificationService
    ) {
        this.authenticationManager = authenticationManager;
        this.uzytkownikRepository = uzytkownikRepository;
        this.studentRepository = studentRepository;
        this.promotorRepository = promotorRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.emailVerificationService = emailVerificationService;
    }

    public record RegisterRequest(String email, String haslo) {}
    public record VerifyRequest(String email, String kod) {}
    public record LoginRequest(String email, String haslo) {}
    public record DevAccountDto(String label, String role, String email, String password) {}

    public record UserProfileDto(
            Long id,
            String email,
            String imie,
            String nazwisko,
            Role rola,
            Long studentId,
            Long promotorId,
            boolean kierownikKatedry,
            String katedra
    ) {}

    public record AuthResponse(String token, UserProfileDto user) {}

    private UserProfileDto toProfileDto(Uzytkownik u) {
        boolean isKk = false;
        String katedra = null;
        if (u.getPromotorId() != null) {
            Promotor p = promotorRepository.findById(u.getPromotorId()).orElse(null);
            if (p != null) {
                isKk = p.isKierownikKatedry();
                katedra = p.getKatedra();
            }
        }
        return new UserProfileDto(
                u.getId(),
                u.getEmail(),
                u.getImie(),
                u.getNazwisko(),
                u.getRola(),
                u.getStudentId(),
                u.getPromotorId(),
                isKk,
                katedra
        );
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody RegisterRequest request) {
        String email = request.email() != null ? request.email().trim().toLowerCase() : "";

        if (!POLSL_EMAIL_PATTERN.matcher(email).matches()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Rejestracja wymaga adresu e-mail w domenie @polsl.pl lub @student.polsl.pl."));
        }

        if (request.haslo() == null || request.haslo().length() < 6) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Hasło musi mieć co najmniej 6 znaków."));
        }

        Optional<Uzytkownik> existingOpt = uzytkownikRepository.findByEmail(email);
        if (existingOpt.isPresent() && existingOpt.get().isAktywny()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Konto dla tego adresu e-mail jest już zarejestrowane i aktywne."));
        }

        Optional<Student> studentOpt = studentRepository.findAll().stream()
                .filter(s -> s.getEmail() != null && s.getEmail().equalsIgnoreCase(email))
                .findFirst();

        Optional<Promotor> promotorOpt = promotorRepository.findAll().stream()
                .filter(p -> p.getEmail() != null && p.getEmail().equalsIgnoreCase(email))
                .findFirst();

        if (studentOpt.isEmpty() && promotorOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Podany adres e-mail nie figuruje na liście studentów ani promotorów w systemie dziekanatu."));
        }

        Uzytkownik user = existingOpt.orElseGet(Uzytkownik::new);
        user.setEmail(email);
        user.setHaslo(passwordEncoder.encode(request.haslo()));
        user.setAktywny(false);

        if (studentOpt.isPresent()) {
            Student s = studentOpt.get();
            user.setImie(s.getImie());
            user.setNazwisko(s.getNazwisko());
            user.setRola(Role.STUDENT);
            user.setStudentId(s.getId());
            user.setPromotorId(null);
        } else {
            Promotor p = promotorOpt.get();
            user.setImie(p.getImie());
            user.setNazwisko(p.getNazwisko());
            user.setRola(Role.PROMOTOR);
            user.setPromotorId(p.getId());
            user.setStudentId(null);
        }

        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        user.setKodWeryfikacyjny(code);
        user.setKodWygasa(LocalDateTime.now().plusMinutes(15));
        uzytkownikRepository.save(user);

        emailVerificationService.sendVerificationCode(email, code);

        return ResponseEntity.ok(Map.of(
                "message", "Kod weryfikacyjny został wysłany na adres " + email + ".",
                "email", email
        ));
    }

    @PostMapping("/verify")
    public ResponseEntity<?> verify(@RequestBody VerifyRequest request) {
        String email = request.email() != null ? request.email().trim().toLowerCase() : "";
        Uzytkownik user = uzytkownikRepository.findByEmail(email).orElse(null);

        if (user == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Nie znaleziono konta dla podanego adresu e-mail."));
        }

        if (user.isAktywny()) {
            String token = jwtService.generateToken(user);
            return ResponseEntity.ok(new AuthResponse(token, toProfileDto(user)));
        }

        if (user.getKodWeryfikacyjny() == null || !user.getKodWeryfikacyjny().equals(request.kod())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Nieprawidłowy kod weryfikacyjny."));
        }

        if (user.getKodWygasa() != null && user.getKodWygasa().isBefore(LocalDateTime.now())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Kod weryfikacyjny wygasł. Wygeneruj nowy kod."));
        }

        user.setAktywny(true);
        user.setKodWeryfikacyjny(null);
        user.setKodWygasa(null);
        uzytkownikRepository.save(user);

        String token = jwtService.generateToken(user);
        return ResponseEntity.ok(new AuthResponse(token, toProfileDto(user)));
    }

    @PostMapping("/resend-code")
    public ResponseEntity<?> resendCode(@RequestBody Map<String, String> body) {
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        Uzytkownik user = uzytkownikRepository.findByEmail(email).orElse(null);

        if (user == null || user.isAktywny()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Nie można ponownie wysłać kodu dla tego adresu."));
        }

        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        user.setKodWeryfikacyjny(code);
        user.setKodWygasa(LocalDateTime.now().plusMinutes(15));
        uzytkownikRepository.save(user);

        emailVerificationService.sendVerificationCode(email, code);
        return ResponseEntity.ok(Map.of("message", "Nowy kod weryfikacyjny został wysłany."));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest request) {
        String email = request.email() != null ? request.email().trim().toLowerCase() : "";

        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(email, request.haslo())
            );
        } catch (DisabledException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of(
                            "message", "Konto nie zostało jeszcze aktywowane kodem z wiadomości e-mail.",
                            "requiresVerification", true
                    ));
        } catch (BadCredentialsException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Nieprawidłowy adres e-mail lub hasło."));
        }

        Uzytkownik user = uzytkownikRepository.findByEmail(email).orElseThrow();
        String token = jwtService.generateToken(user);

        return ResponseEntity.ok(new AuthResponse(token, toProfileDto(user)));
    }

    @GetMapping("/me")
    public ResponseEntity<UserProfileDto> me(@AuthenticationPrincipal Uzytkownik user) {
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok(toProfileDto(user));
    }

    @GetMapping("/dev-accounts")
    public List<DevAccountDto> getDevAccounts() {
        if (!devQuickLoginEnabled) {
            return List.of();
        }

        List<DevAccountDto> accounts = new ArrayList<>();
        accounts.add(new DevAccountDto(
                "Admin Dziekanatu",
                "ADMIN",
                "admin@polsl.pl",
                "admin123"
        ));

        promotorRepository.findAll().stream()
                .filter(p -> p.getEmail() != null && !p.getEmail().isBlank())
                .findFirst()
                .ifPresent(p -> accounts.add(new DevAccountDto(
                        p.getPelnaNazwa() + " (Promotor)",
                        "PROMOTOR",
                        p.getEmail().trim().toLowerCase(),
                        "promotor123"
                )));

        accounts.add(new DevAccountDto(
                "Marek Zając (INF inż.)",
                "STUDENT",
                "marek.zajac@polsl.pl",
                "student123"
        ));
        accounts.add(new DevAccountDto(
                "Anna Kowalczyk (INF mgr)",
                "STUDENT",
                "anna.kowalczyk@polsl.pl",
                "student123"
        ));
        accounts.add(new DevAccountDto(
                "Weronika Jankowska (MAT inż.)",
                "STUDENT",
                "weronika.jankowska@polsl.pl",
                "student123"
        ));

        return accounts;
    }
}