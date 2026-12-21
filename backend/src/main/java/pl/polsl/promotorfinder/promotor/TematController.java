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
@RequestMapping("/api/tematy")
@CrossOrigin(origins = "*")
public class TematController {

    private final TematRepository tematRepository;
    private final PromotorRepository promotorRepository;
    private final HarmonogramService harmonogramService;
    private final RecenzentService recenzentService;

    public TematController(
            TematRepository tematRepository,
            PromotorRepository promotorRepository,
            HarmonogramService harmonogramService,
            RecenzentService recenzentService
    ) {
        this.tematRepository = tematRepository;
        this.promotorRepository = promotorRepository;
        this.harmonogramService = harmonogramService;
        this.recenzentService = recenzentService;
    }

    @GetMapping
    public List<Temat> getTematy(
            @RequestParam(required = false) String kierunek,
            @RequestParam(required = false) String stopien,
            @AuthenticationPrincipal Uzytkownik user
    ) {
        boolean onlyApproved = (user != null && user.getRola() == Role.STUDENT);

        return tematRepository.findAll().stream()
                .filter(t -> !onlyApproved || t.getStatusWeryfikacji() == StatusTematu.ZATWIERDZONY)
                .filter(t -> kierunek == null || kierunek.isBlank()
                        || (t.getKierunek() != null && t.getKierunek().equalsIgnoreCase(kierunek)))
                .filter(t -> stopien == null || stopien.isBlank()
                        || (t.getStopien() != null && t.getStopien().equalsIgnoreCase(stopien)))
                .toList();
    }

    @GetMapping("/promotor/{promotorId}")
    public List<Temat> getTematyPromotora(
            @PathVariable Long promotorId,
            @RequestParam(required = false) String stopien,
            @RequestParam(required = false) String kierunek
    ) {
        List<Temat> tematy = (stopien != null && !stopien.isBlank())
                ? tematRepository.findByPromotorIdAndStopien(promotorId, stopien)
                : tematRepository.findByPromotorId(promotorId);

        if (kierunek != null && !kierunek.isBlank()) {
            return tematy.stream()
                    .filter(t -> t.getKierunek() != null && t.getKierunek().equalsIgnoreCase(kierunek))
                    .toList();
        }
        return tematy;
    }

    @PostMapping("/promotor/{promotorId}")
    public ResponseEntity<?> dodajTemat(
            @PathVariable Long promotorId,
            @RequestBody Temat temat,
            @AuthenticationPrincipal Uzytkownik user
    ) {
        if (!czyAdmin(user) && !harmonogramService.czyMoznaEdytowacTematy()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Dodawanie tematów jest możliwe wyłącznie w Etapie 1 lub Etapie 1.5."));
        }

        Promotor promotor = promotorRepository.findById(promotorId)
                .orElseThrow(() -> new RuntimeException("Nie znaleziono promotora o ID: " + promotorId));
        temat.setPromotor(promotor);

        if (temat.getKierunek() == null || temat.getKierunek().isBlank()) {
            String fallback = promotor.getDomyslnyKierunek() != null
                    ? promotor.getDomyslnyKierunek()
                    : "Informatyka";
            temat.setKierunek(fallback);
        }

        boolean wymagaWeryfikacjiRms1 = promotor.getKatedra() != null
                && promotor.getKatedra().equalsIgnoreCase("RMS1")
                && !promotor.isKierownikKatedry();
        temat.setStatusWeryfikacji(wymagaWeryfikacjiRms1 ? StatusTematu.OCZEKUJE : StatusTematu.ZATWIERDZONY);
        temat.setKomentarzKierownika(null);

        return ResponseEntity.ok(tematRepository.save(temat));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> usunTemat(
            @PathVariable Long id,
            @AuthenticationPrincipal Uzytkownik user
    ) {
        if (!czyAdmin(user) && !harmonogramService.czyMoznaEdytowacTematy()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Usuwanie tematów jest zablokowane w obecnym etapie."));
        }
        tematRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{id}/zwolnij")
    public Temat zwolnijRezerwacje(@PathVariable Long id) {
        Temat temat = tematRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Nie znaleziono tematu o ID: " + id));
        temat.setZarezerwowany(false);
        temat.setZarezerwowanyDlaEmail(null);
        return tematRepository.save(temat);
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> edytujTemat(
            @PathVariable Long id,
            @RequestBody Temat dane,
            @AuthenticationPrincipal Uzytkownik user
    ) {
        if (!czyAdmin(user) && !harmonogramService.czyMoznaEdytowacTematy()) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of("message", "Edycja tematów jest możliwa wyłącznie w Etapie 1 lub Etapie 1.5."));
        }

        Temat temat = tematRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Nie znaleziono tematu o ID: " + id));

        temat.setTytul(dane.getTytul());
        temat.setOpis(dane.getOpis());
        if (dane.getKierunek() != null && !dane.getKierunek().isBlank()) {
            temat.setKierunek(dane.getKierunek());
        }
        temat.setStopien(dane.getStopien());
        temat.setGrupowy(dane.isGrupowy());
        temat.setMinOsob(dane.getMinOsob());
        temat.setMaxOsob(dane.getMaxOsob());
        temat.setZarezerwowany(dane.isZarezerwowany());
        temat.setZarezerwowanyDlaEmail(dane.isZarezerwowany() ? dane.getZarezerwowanyDlaEmail() : null);

        // Zmiana stopnia (np. inż -> mgr) może unieważnić wcześniejszą propozycję recenzenta
        if (temat.getRecenzent() != null && !recenzentService.spelniaReguly(
                temat.getRecenzent(), temat.getPromotor().getId(), temat.getStopien())) {
            temat.setRecenzent(null);
        }

        if (temat.getStatusWeryfikacji() == StatusTematu.DO_POPRAWY) {
            temat.setStatusWeryfikacji(StatusTematu.OCZEKUJE);
        }

        return ResponseEntity.ok(tematRepository.save(temat));
    }

    private boolean czyAdmin(Uzytkownik user) {
        return user != null && user.getRola() == Role.ADMIN;
    }
}