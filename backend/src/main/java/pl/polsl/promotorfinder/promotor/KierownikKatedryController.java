package pl.polsl.promotorfinder.promotor;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import pl.polsl.promotorfinder.auth.Role;
import pl.polsl.promotorfinder.auth.Uzytkownik;
import pl.polsl.promotorfinder.harmonogram.HarmonogramService;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/kierownik")
public class KierownikKatedryController {

    private final TematRepository tematRepository;
    private final PromotorRepository promotorRepository;
    private final HarmonogramService harmonogramService;

    public KierownikKatedryController(
            TematRepository tematRepository,
            PromotorRepository promotorRepository,
            HarmonogramService harmonogramService
    ) {
        this.tematRepository = tematRepository;
        this.promotorRepository = promotorRepository;
        this.harmonogramService = harmonogramService;
    }

    public record DecyzjaRequest(StatusTematu status, String komentarz) {}

    @GetMapping("/tematy")
    public ResponseEntity<?> getTematyKatedry(
            @RequestParam(required = false) String katedra,
            @AuthenticationPrincipal Uzytkownik user
    ) {
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String targetKatedra;
        if (user.getRola() == Role.ADMIN) {
            targetKatedra = katedra;
        } else {
            Promotor kk = resolveKierownik(user);
            if (kk == null) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN)
                        .body(Map.of("message", "Dostęp wyłącznie dla Kierownika Katedry."));
            }
            targetKatedra = kk.getKatedra();
        }

        List<Temat> tematy = tematRepository.findAll().stream()
                .filter(t -> targetKatedra == null || targetKatedra.isBlank()
                        || (t.getPromotor() != null
                        && t.getPromotor().getKatedra() != null
                        && t.getPromotor().getKatedra().equalsIgnoreCase(targetKatedra)))
                .toList();

        return ResponseEntity.ok(tematy);
    }

    @PatchMapping("/tematy/{id}/decyzja")
    public ResponseEntity<?> ocenTemat(
            @PathVariable Long id,
            @RequestBody DecyzjaRequest req,
            @AuthenticationPrincipal Uzytkownik user
    ) {
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        boolean isAdmin = user.getRola() == Role.ADMIN;
        Promotor kk = isAdmin ? null : resolveKierownik(user);
        if (!isAdmin && kk == null) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Brak uprawnień Kierownika Katedry."));
        }

        if (!isAdmin && !harmonogramService.czyMoznaWeryfikowacTematy()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Weryfikacja tematów jest możliwa wyłącznie w Etapie 1 lub Etapie 1.5."));
        }

        if (req.status() == null) {
            return ResponseEntity.badRequest().body(Map.of("message", "Wymagany status decyzji."));
        }

        Temat temat = tematRepository.findById(id).orElse(null);
        if (temat == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "Nie znaleziono tematu."));
        }

        if (!isAdmin && (temat.getPromotor() == null
                || temat.getPromotor().getKatedra() == null
                || !temat.getPromotor().getKatedra().equalsIgnoreCase(kk.getKatedra()))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Możesz weryfikować wyłącznie tematy ze swojej katedry."));
        }

        if (req.status() == StatusTematu.DO_POPRAWY
                && (req.komentarz() == null || req.komentarz().isBlank())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Odesłanie tematu do poprawy wymaga podania komentarza."));
        }

        temat.setStatusWeryfikacji(req.status());
        temat.setKomentarzKierownika(
                req.status() == StatusTematu.ZATWIERDZONY ? null : req.komentarz().trim()
        );

        return ResponseEntity.ok(tematRepository.save(temat));
    }

    private Promotor resolveKierownik(Uzytkownik user) {
        if (user.getRola() != Role.PROMOTOR || user.getPromotorId() == null) {
            return null;
        }
        return promotorRepository.findById(user.getPromotorId())
                .filter(Promotor::isKierownikKatedry)
                .orElse(null);
    }
}