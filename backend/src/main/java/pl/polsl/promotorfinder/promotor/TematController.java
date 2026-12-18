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

    @GetMapping
    public List<Temat> getTematy(
            @RequestParam(required = false) String kierunek,
            @RequestParam(required = false) String stopien) {
        return tematRepository.findAll().stream()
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
            @RequestParam(required = false) String kierunek) {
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
    public Temat dodajTemat(@PathVariable Long promotorId, @RequestBody Temat temat) {
        Promotor promotor = promotorRepository.findById(promotorId)
                .orElseThrow(() -> new RuntimeException("Nie znaleziono promotora o ID: " + promotorId));
        temat.setPromotor(promotor);
        if (temat.getKierunek() == null || temat.getKierunek().isBlank()) {
            String fallback = promotor.getDomyslnyKierunek() != null
                    ? promotor.getDomyslnyKierunek()
                    : "Informatyka";
            temat.setKierunek(fallback);
        }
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
        if (dane.getKierunek() != null && !dane.getKierunek().isBlank()) {
            temat.setKierunek(dane.getKierunek());
        }
        temat.setStopien(dane.getStopien());
        temat.setGrupowy(dane.isGrupowy());
        temat.setMinOsob(dane.getMinOsob());
        temat.setMaxOsob(dane.getMaxOsob());
        temat.setZarezerwowany(dane.isZarezerwowany());
        temat.setZarezerwowanyDlaEmail(dane.isZarezerwowany() ? dane.getZarezerwowanyDlaEmail() : null);

        return tematRepository.save(temat);
    }
}