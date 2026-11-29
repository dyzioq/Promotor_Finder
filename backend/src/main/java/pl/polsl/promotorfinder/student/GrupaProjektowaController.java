package pl.polsl.promotorfinder.student;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/grupy")
@CrossOrigin(origins = "*")
public class GrupaProjektowaController {

    private final GrupaProjektowaRepository grupaRepository;

    public GrupaProjektowaController(GrupaProjektowaRepository grupaRepository) {
        this.grupaRepository = grupaRepository;
    }

    @GetMapping
    public List<GrupaProjektowa> getWszystkieGrupy(@RequestParam(required = false) String kierunek) {
        if (kierunek != null && !kierunek.isBlank()) {
            return grupaRepository.findByKierunek(kierunek);
        }
        return grupaRepository.findAll();
    }

    @GetMapping("/student/{studentId}")
    public List<GrupaProjektowa> getGrupyStudenta(@PathVariable Long studentId) {
        return grupaRepository.findByCzlonkowieIdsContaining(studentId);
    }

    @PostMapping
    public GrupaProjektowa utworzGrupe(@RequestBody GrupaProjektowa grupa) {
        if (grupa.getLiderId() != null && !grupa.getCzlonkowieIds().contains(grupa.getLiderId())) {
            grupa.getCzlonkowieIds().add(grupa.getLiderId());
        }
        return grupaRepository.save(grupa);
    }

    @PostMapping("/{grupaId}/dolacz/{studentId}")
    public ResponseEntity<?> dolaczDoGrupy(@PathVariable Long grupaId, @PathVariable Long studentId) {
        return grupaRepository.findById(grupaId).map(grupa -> {
            if (grupa.getCzlonkowieIds().contains(studentId)) {
                return ResponseEntity.badRequest().body("Student jest już w tej grupie.");
            }
            if (grupa.getCzlonkowieIds().size() >= grupa.getMaxOsob()) {
                return ResponseEntity.badRequest().body("Grupa osiągnęła maksymalną liczbę osób.");
            }
            grupa.getCzlonkowieIds().add(studentId);
            return ResponseEntity.ok(grupaRepository.save(grupa));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{grupaId}/opusc/{studentId}")
    public ResponseEntity<?> opuscGrupe(@PathVariable Long grupaId, @PathVariable Long studentId) {
        return grupaRepository.findById(grupaId).map(grupa -> {
            grupa.getCzlonkowieIds().remove(studentId);
            return ResponseEntity.ok(grupaRepository.save(grupa));
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> usunGrupe(@PathVariable Long id) {
        if (!grupaRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        grupaRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}