package pl.polsl.promotorfinder.student;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import pl.polsl.promotorfinder.auth.Role;
import pl.polsl.promotorfinder.auth.Uzytkownik;
import pl.polsl.promotorfinder.harmonogram.HarmonogramService;
import pl.polsl.promotorfinder.harmonogram.OperacjaNiedozwolonaException;
import java.util.List;

@RestController
@RequestMapping("/api/zgloszenia")
@CrossOrigin(origins = "*")
public class ZgloszenieController {

    private final ZgloszenieRepository zgloszenieRepository;
    private final ZgloszenieService zgloszenieService;
    private final HarmonogramService harmonogramService;

    public ZgloszenieController(
            ZgloszenieRepository zgloszenieRepository,
            ZgloszenieService zgloszenieService,
            HarmonogramService harmonogramService
    ) {
        this.zgloszenieRepository = zgloszenieRepository;
        this.zgloszenieService = zgloszenieService;
        this.harmonogramService = harmonogramService;
    }

    public record NoweZgloszenieRequest(Long tematId, Long studentId) {}

    @PostMapping
    public Zgloszenie utworzZgloszenie(
            @RequestBody NoweZgloszenieRequest req,
            @AuthenticationPrincipal Uzytkownik user
    ) {
        harmonogramService.wymagajZapisow(user);
        return zgloszenieService.zapisz(req.tematId(), studentId(user, req.studentId()));
    }

    /** Rezygnacja z wybranego tematu, dopóki nie został przydzielony. */
    @DeleteMapping("/{id}")
    public void zrezygnuj(@PathVariable Long id, @AuthenticationPrincipal Uzytkownik user) {
        harmonogramService.wymagajZapisow(user);
        Zgloszenie zgloszenie = zgloszenieRepository.findById(id).orElse(null);
        if (zgloszenie == null) return;
        if (!zgloszenie.getStudentId().equals(studentId(user, zgloszenie.getStudentId()))
                || ZgloszenieService.ZAAKCEPTOWANE.equals(zgloszenie.getStatus())) {
            throw new OperacjaNiedozwolonaException("Nie można zrezygnować z tego zgłoszenia.");
        }
        // Starsze dane mogą zawierać kilka oczekujących zgłoszeń tego samego studenta
        zgloszenieRepository.deleteAll(zgloszenieRepository.findByStudentId(zgloszenie.getStudentId()).stream()
                .filter(z -> ZgloszenieService.OCZEKUJACE.equals(z.getStatus()))
                .toList());
    }

    /** Student działa tylko we własnym imieniu, bo od tożsamości zależy rezerwacja tematu. */
    private static Long studentId(Uzytkownik user, Long podany) {
        return user != null && user.getRola() == Role.ADMIN ? podany : user != null ? user.getStudentId() : null;
    }

    @GetMapping("/temat/{tematId}")
    public List<Zgloszenie> getRankingTematu(@PathVariable Long tematId) {
        return zgloszenieRepository.findByTematIdOrderBySredniaDesc(tematId);
    }

    @GetMapping("/student/{studentId}")
    public List<Zgloszenie> getZgloszeniaStudenta(@PathVariable Long studentId) {
        return zgloszenieRepository.findByStudentId(studentId);
    }

    @GetMapping("/promotor/{promotorId}")
    public List<Zgloszenie> getZgloszeniaPromotora(@PathVariable Long promotorId) {
        return zgloszenieRepository.findByPromotorId(promotorId);
    }
}