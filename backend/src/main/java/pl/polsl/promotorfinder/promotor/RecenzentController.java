package pl.polsl.promotorfinder.promotor;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import pl.polsl.promotorfinder.auth.Uzytkownik;

import java.util.List;
import java.util.Map;

@RestController
public class RecenzentController {

    private final RecenzentService recenzentService;
    private final TematRepository tematRepository;

    public RecenzentController(RecenzentService recenzentService, TematRepository tematRepository) {
        this.recenzentService = recenzentService;
        this.tematRepository = tematRepository;
    }

    public record RecenzentDto(Long id, String pelnaNazwa, String katedra, boolean samodzielny) {}
    public record RecenzentRequest(Long recenzentId) {}

    @GetMapping("/api/recenzenci")
    public List<RecenzentDto> getDostepniRecenzenci(
            @RequestParam Long promotorId,
            @RequestParam String stopien
    ) {
        return recenzentService.dostepniRecenzenci(promotorId, stopien).stream()
                .map(p -> new RecenzentDto(p.getId(), p.getPelnaNazwa(), p.getKatedra(), p.isSamodzielny()))
                .toList();
    }

    /** Zapisuje propozycję recenzenta przy zatwierdzonym temacie; recenzentId = null usuwa propozycję. */
    @PatchMapping("/api/tematy/{id}/recenzent")
    public ResponseEntity<?> ustawRecenzentaTematu(
            @PathVariable Long id,
            @RequestBody RecenzentRequest req,
            @AuthenticationPrincipal Uzytkownik user
    ) {
        Temat temat = tematRepository.findById(id).orElse(null);
        if (temat == null) {
            return blad(HttpStatus.NOT_FOUND, "Nie znaleziono tematu.");
        }
        Long promotorId = temat.getPromotor() != null ? temat.getPromotor().getId() : null;
        if (!recenzentService.czyMozeZarzadzac(user, promotorId)) {
            return blad(HttpStatus.FORBIDDEN,
                    "Recenzenta może wskazać promotor tematu, Kierownik Katedry lub Administrator.");
        }

        if (req.recenzentId() == null) {
            temat.setRecenzent(null);
            return ResponseEntity.ok(tematRepository.save(temat));
        }
        if (temat.getStatusWeryfikacji() != StatusTematu.ZATWIERDZONY) {
            return blad(HttpStatus.CONFLICT, "Recenzenta można wskazać dopiero przy zatwierdzonym temacie.");
        }
        try {
            temat.setRecenzent(recenzentService.zweryfikuj(req.recenzentId(), promotorId, temat.getStopien()));
        } catch (IllegalArgumentException e) {
            return blad(HttpStatus.BAD_REQUEST, e.getMessage());
        }
        return ResponseEntity.ok(tematRepository.save(temat));
    }

    private ResponseEntity<?> blad(HttpStatus status, String komunikat) {
        return ResponseEntity.status(status).body(Map.of("message", komunikat));
    }
}
