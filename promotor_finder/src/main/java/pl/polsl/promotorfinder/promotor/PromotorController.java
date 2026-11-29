package pl.polsl.promotorfinder.promotor;

import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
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
}