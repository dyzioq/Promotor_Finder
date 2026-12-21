package pl.polsl.promotorfinder.eksport;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pl.polsl.promotorfinder.auth.Role;
import pl.polsl.promotorfinder.auth.Uzytkownik;
import pl.polsl.promotorfinder.promotor.Promotor;
import pl.polsl.promotorfinder.promotor.PromotorRepository;

import java.io.IOException;
import java.util.Map;

@RestController
@RequestMapping("/api/eksport")
public class EksportController {

    private static final MediaType XLSX = MediaType.parseMediaType(
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    private static final MediaType CSV = MediaType.parseMediaType("text/csv;charset=UTF-8");

    private final EksportService eksportService;
    private final RaportWriter raportWriter;
    private final PromotorRepository promotorRepository;

    public EksportController(
            EksportService eksportService,
            RaportWriter raportWriter,
            PromotorRepository promotorRepository
    ) {
        this.eksportService = eksportService;
        this.raportWriter = raportWriter;
        this.promotorRepository = promotorRepository;
    }

    /** Administrator eksportuje dowolną katedrę (lub wszystkie), Kierownik wyłącznie swoją. */
    @GetMapping("/{raport}")
    @Transactional(readOnly = true)
    public ResponseEntity<?> pobierz(
            @PathVariable String raport,
            @RequestParam(defaultValue = "xlsx") String format,
            @RequestParam(required = false) String katedra,
            @AuthenticationPrincipal Uzytkownik user
    ) throws IOException {
        if (user == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        String zakres;
        if (user.getRola() == Role.ADMIN) {
            zakres = katedra == null || katedra.isBlank() ? null : katedra.trim();
        } else {
            zakres = katedraKierownika(user);
            if (zakres == null) {
                return blad(HttpStatus.FORBIDDEN,
                        "Eksport jest dostępny dla Administratora i Kierownika Katedry.");
            }
        }

        boolean csv = "csv".equalsIgnoreCase(format);
        if (!csv && !"xlsx".equalsIgnoreCase(format)) {
            return blad(HttpStatus.BAD_REQUEST, "Obsługiwane formaty: xlsx, csv.");
        }

        Raport dane = switch (raport) {
            case "tematy" -> eksportService.przydzieloneTematy(zakres);
            case "grupy" -> eksportService.skladyGrup(zakres);
            case "recenzenci" -> eksportService.proponowaniRecenzenci(zakres);
            case "limity" -> eksportService.limity(zakres);
            default -> null;
        };
        if (dane == null) {
            return blad(HttpStatus.NOT_FOUND, "Nieznany raport: " + raport);
        }

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=" + raport + (csv ? ".csv" : ".xlsx"))
                .contentType(csv ? CSV : XLSX)
                .body(csv ? raportWriter.doCsv(dane) : raportWriter.doXlsx(dane));
    }

    private String katedraKierownika(Uzytkownik user) {
        if (user.getRola() != Role.PROMOTOR || user.getPromotorId() == null) return null;
        return promotorRepository.findById(user.getPromotorId())
                .filter(Promotor::isKierownikKatedry)
                .map(Promotor::getKatedra)
                .filter(k -> !k.isBlank())
                .orElse(null);
    }

    private ResponseEntity<?> blad(HttpStatus status, String komunikat) {
        return ResponseEntity.status(status).body(Map.of("message", komunikat));
    }
}
