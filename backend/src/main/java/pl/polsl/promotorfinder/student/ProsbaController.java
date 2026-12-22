package pl.polsl.promotorfinder.student;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import pl.polsl.promotorfinder.auth.Uzytkownik;
import pl.polsl.promotorfinder.harmonogram.HarmonogramService;
import java.util.List;

@RestController
@RequestMapping("/api/prosby")
@CrossOrigin(origins = "*")
public class ProsbaController {

    private final ProsbaRepository prosbaRepository;

    private final HarmonogramService harmonogramService;

    public ProsbaController(ProsbaRepository prosbaRepository, HarmonogramService harmonogramService) {
        this.prosbaRepository = prosbaRepository;
        this.harmonogramService = harmonogramService;
    }

    @PostMapping
    public Prosba wyslijProsbe(@RequestBody Prosba prosba, @AuthenticationPrincipal Uzytkownik user) {
        harmonogramService.wymagajZapisow(user);
        return prosbaRepository.save(prosba);
    }

    @GetMapping("/student/{studentId}")
    public List<Prosba> getProsbyStudenta(@PathVariable Long studentId) {
        return prosbaRepository.findByStudentId(studentId);
    }

    @GetMapping("/promotor/{promotorId}")
    public List<Prosba> getProsbyPromotora(@PathVariable Long promotorId) {
        return prosbaRepository.findByPromotorId(promotorId);
    }

    @PatchMapping("/{id}/status")
public Prosba zmienStatus(
        @PathVariable Long id,
        @RequestBody java.util.Map<String, String> body,
        @AuthenticationPrincipal Uzytkownik user
) {
    harmonogramService.wymagajAkceptacji(user);
    Prosba prosba = prosbaRepository.findById(id)
            .orElseThrow(() -> new RuntimeException("Nie znaleziono prośby o ID: " + id));

    if (body.containsKey("status")) {
        prosba.setStatus(body.get("status"));
    }
    if (body.containsKey("odpowiedzPromotora")) {
        prosba.setOdpowiedzPromotora(body.get("odpowiedzPromotora"));
    }
    return prosbaRepository.save(prosba);
}
}