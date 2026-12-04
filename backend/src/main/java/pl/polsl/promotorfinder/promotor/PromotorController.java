package pl.polsl.promotorfinder.promotor;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import java.util.List;

@RestController
@CrossOrigin(origins = "*")
public class PromotorController {

    private final PromotorRepository promotorRepository;

    public PromotorController(PromotorRepository promotorRepository) {
        this.promotorRepository = promotorRepository;
    }
    @GetMapping("/api/promotorzy/{id}")
    public Promotor getPromotorById(@PathVariable Long id) {
        return promotorRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Nie znaleziono promotora o ID: " + id));
    }

    @GetMapping("/api/promotorzy")
    public List<Promotor> getPromotorzy() {
        return promotorRepository.findAll();
    }

    @PatchMapping("/api/promotorzy/{id}/limity")
public Promotor aktualizujLimity(@PathVariable Long id, @RequestBody java.util.Map<String, Integer> body) {
    Promotor promotor = promotorRepository.findById(id)
            .orElseThrow(() -> new RuntimeException("Nie znaleziono promotora o ID: " + id));

    if (body.containsKey("inzWszystkie")) {
        int nowyLimitInz = Math.max(0, body.get("inzWszystkie"));
        int roznica = nowyLimitInz - promotor.getInzWszystkie();
        promotor.setInzWszystkie(nowyLimitInz);
        promotor.setInzWolne(Math.max(0, promotor.getInzWolne() + roznica));
    }
    if (body.containsKey("mgrWszystkie")) {
        int nowyLimitMgr = Math.max(0, body.get("mgrWszystkie"));
        int roznica = nowyLimitMgr - promotor.getMgrWszystkie();
        promotor.setMgrWszystkie(nowyLimitMgr);
        promotor.setMgrWolne(Math.max(0, promotor.getMgrWolne() + roznica));
    }

    return promotorRepository.save(promotor);
}
}