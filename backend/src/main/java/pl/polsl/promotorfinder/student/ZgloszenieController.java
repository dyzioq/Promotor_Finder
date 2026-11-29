package pl.polsl.promotorfinder.student;

import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/zgloszenia")
@CrossOrigin(origins = "*")
public class ZgloszenieController {

    private final ZgloszenieRepository zgloszenieRepository;

    public ZgloszenieController(ZgloszenieRepository zgloszenieRepository) {
        this.zgloszenieRepository = zgloszenieRepository;
    }

    @PostMapping
    public Zgloszenie utworzZgloszenie(@RequestBody Zgloszenie zgloszenie) {
        return zgloszenieRepository.save(zgloszenie);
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