package pl.polsl.promotorfinder.przydzial;

import org.springframework.web.bind.annotation.*;

/** Dostęp wyłącznie dla Administratora – reguła /api/admin/** w SecurityConfig. */
@RestController
@RequestMapping("/api/admin/przydzial")
public class AdminPrzydzialController {

    private final PrzydzialService przydzialService;

    public AdminPrzydzialController(PrzydzialService przydzialService) {
        this.przydzialService = przydzialService;
    }

    public record PrzydzialRequest(Long tematId, Long studentId) {}

    @GetMapping
    public PrzydzialService.Stan getStan() {
        return przydzialService.stan();
    }

    @PostMapping
    public PrzydzialService.Stan przydziel(@RequestBody PrzydzialRequest req) {
        przydzialService.przydziel(req.tematId(), req.studentId());
        return przydzialService.stan();
    }

    @DeleteMapping("/{zgloszenieId}")
    public PrzydzialService.Stan cofnij(@PathVariable Long zgloszenieId) {
        przydzialService.cofnij(zgloszenieId);
        return przydzialService.stan();
    }
}
