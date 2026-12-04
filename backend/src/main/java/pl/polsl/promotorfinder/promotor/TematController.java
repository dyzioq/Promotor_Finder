package pl.polsl.promotorfinder.promotor;

import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/tematy")
@CrossOrigin(origins = "*")
public class TematController {

    private final TematRepository tematRepository;
    private final PromotorRepository promotorRepository;

    public TematController(TematRepository tematRepository, PromotorRepository promotorRepository) {
        this.tematRepository = tematRepository;
        this.promotorRepository = promotorRepository;
    }

    @GetMapping("/promotor/{promotorId}")
    public List<Temat> getTematyPromotora(
            @PathVariable Long promotorId,
            @RequestParam(required = false) String stopien) {
        if (stopien != null && !stopien.isEmpty()) {
            return tematRepository.findByPromotorIdAndStopien(promotorId, stopien);
        }
        return tematRepository.findByPromotorId(promotorId);
    }

    @PostMapping("/promotor/{promotorId}")
    public Temat dodajTemat(@PathVariable Long promotorId, @RequestBody Temat temat) {
        Promotor promotor = promotorRepository.findById(promotorId)
                .orElseThrow(() -> new RuntimeException("Nie znaleziono promotora o ID: " + promotorId));
        temat.setPromotor(promotor);
        return tematRepository.save(temat);
    }

    @DeleteMapping("/{id}")
    public void usunTemat(@PathVariable Long id) {
        tematRepository.deleteById(id);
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
public Temat edytujTemat(@PathVariable Long id, @RequestBody Temat dane) {
    Temat temat = tematRepository.findById(id)
            .orElseThrow(() -> new RuntimeException("Nie znaleziono tematu o ID: " + id));

    temat.setTytul(dane.getTytul());
    temat.setOpis(dane.getOpis());
    temat.setStopien(dane.getStopien());
    temat.setGrupowy(dane.isGrupowy());
    temat.setMinOsob(dane.getMinOsob());
    temat.setMaxOsob(dane.getMaxOsob());
    temat.setZarezerwowany(dane.isZarezerwowany());
    temat.setZarezerwowanyDlaEmail(dane.isZarezerwowany() ? dane.getZarezerwowanyDlaEmail() : null);

    return tematRepository.save(temat);
}
}