package pl.polsl.promotorfinder.student;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pl.polsl.promotorfinder.auth.Uzytkownik;
import pl.polsl.promotorfinder.harmonogram.HarmonogramService;
import pl.polsl.promotorfinder.harmonogram.OperacjaNiedozwolonaException;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/grupy")
@CrossOrigin(origins = "*")
public class GrupaController {

    private final GrupaProjektowaRepository grupaRepository;
    private final CzlonekGrupyRepository czlonekRepository;
    private final StudentRepository studentRepository;
    private final ZgloszenieRepository zgloszenieRepository;
    private final HarmonogramService harmonogramService;

    public GrupaController(
            GrupaProjektowaRepository grupaRepository,
            CzlonekGrupyRepository czlonekRepository,
            StudentRepository studentRepository,
            ZgloszenieRepository zgloszenieRepository,
            HarmonogramService harmonogramService) {
        this.grupaRepository = grupaRepository;
        this.czlonekRepository = czlonekRepository;
        this.studentRepository = studentRepository;
        this.zgloszenieRepository = zgloszenieRepository;
        this.harmonogramService = harmonogramService;
    }

    public record GrupaResponse(GrupaProjektowa grupa, List<CzlonekGrupy> czlonkowie) {}
    public record NowaGrupaRequest(String nazwa, Long liderId) {}
    public record ZaproszenieRequest(Long studentId) {}
    public record DolaczRequest(String kodZaproszenia, Long studentId) {}

    // Pobierz grupę, do której należy dany student
    @GetMapping("/student/{studentId}")
    public ResponseEntity<GrupaResponse> getGrupaStudenta(@PathVariable Long studentId) {
        return czlonekRepository.findByStudentId(studentId)
                .map(czlonek -> {
                    GrupaProjektowa grupa = czlonek.getGrupa();
                    List<CzlonekGrupy> czlonkowie = czlonekRepository.findByGrupaId(grupa.getId());
                    return ResponseEntity.ok(new GrupaResponse(grupa, czlonkowie));
                })
                .orElse(ResponseEntity.noContent().build());
    }

    // Utwórz nową grupę (student staje się liderem ze statusem confirmed)
    @PostMapping
    public GrupaResponse utworzGrupe(@RequestBody NowaGrupaRequest req, @AuthenticationPrincipal Uzytkownik user) {
        harmonogramService.wymagajZapisow(user);
        Student lider = studentRepository.findById(req.liderId())
                .orElseThrow(() -> new RuntimeException("Nie znaleziono studenta o ID: " + req.liderId()));

        if (czlonekRepository.existsByStudentId(lider.getId())) {
            throw new RuntimeException("Student należy już do grupy.");
        }

        GrupaProjektowa grupa = new GrupaProjektowa();
        grupa.setNazwa(req.nazwa());
        grupa.setKodZaproszenia("POLSL-" + UUID.randomUUID().toString().substring(0, 4).toUpperCase());
        grupa.setZamknieta(false);
        grupa = grupaRepository.save(grupa);

        CzlonekGrupy czlonek = new CzlonekGrupy();
        czlonek.setGrupa(grupa);
        czlonek.setStudent(lider);
        czlonek.setCzyLider(true);
        czlonek.setStatus("confirmed");
        czlonekRepository.save(czlonek);

        return new GrupaResponse(grupa, czlonekRepository.findByGrupaId(grupa.getId()));
    }

    // Dołącz do grupy kodem zaproszenia
    @PostMapping("/dolacz")
    public GrupaResponse dolaczKod(@RequestBody DolaczRequest req, @AuthenticationPrincipal Uzytkownik user) {
        harmonogramService.wymagajZapisow(user);
        GrupaProjektowa grupa = grupaRepository.findByKodZaproszenia(req.kodZaproszenia().trim().toUpperCase())
                .orElseThrow(() -> new RuntimeException("Nie znaleziono grupy o takim kodzie."));

        if (grupa.isZamknieta()) {
            throw new RuntimeException("Grupa jest już zamknięta.");
        }

        Student student = studentRepository.findById(req.studentId())
                .orElseThrow(() -> new RuntimeException("Nie znaleziono studenta o ID: " + req.studentId()));

        if (czlonekRepository.existsByStudentId(student.getId())) {
            throw new RuntimeException("Należysz już do innej grupy.");
        }

        CzlonekGrupy czlonek = new CzlonekGrupy();
        czlonek.setGrupa(grupa);
        czlonek.setStudent(student);
        czlonek.setCzyLider(false);
        czlonek.setStatus("confirmed");
        czlonekRepository.save(czlonek);

        return new GrupaResponse(grupa, czlonekRepository.findByGrupaId(grupa.getId()));
    }

    // Zaproś studenta do grupy (status pending)
    @PostMapping("/{grupaId}/zapros")
    public GrupaResponse zaprosStudenta(@PathVariable Long grupaId, @RequestBody ZaproszenieRequest req, @AuthenticationPrincipal Uzytkownik user) {
        harmonogramService.wymagajZapisow(user);
        GrupaProjektowa grupa = grupaRepository.findById(grupaId)
                .orElseThrow(() -> new RuntimeException("Nie znaleziono grupy o ID: " + grupaId));

        if (grupa.isZamknieta()) {
            throw new RuntimeException("Grupa jest już zamknięta.");
        }

        Student student = studentRepository.findById(req.studentId())
                .orElseThrow(() -> new RuntimeException("Nie znaleziono studenta o ID: " + req.studentId()));

        if (czlonekRepository.existsByStudentId(student.getId())) {
            throw new RuntimeException("Ten student należy już do grupy.");
        }

        CzlonekGrupy czlonek = new CzlonekGrupy();
        czlonek.setGrupa(grupa);
        czlonek.setStudent(student);
        czlonek.setCzyLider(false);
        czlonek.setStatus("pending");
        czlonekRepository.save(czlonek);

        return new GrupaResponse(grupa, czlonekRepository.findByGrupaId(grupaId));
    }

    // Przełącz status potwierdzenia (confirmed <-> pending)
    @PatchMapping("/czlonek/{czlonekId}/status")
    public GrupaResponse przelaczStatusCzlonka(@PathVariable Long czlonekId, @AuthenticationPrincipal Uzytkownik user) {
        harmonogramService.wymagajZapisow(user);
        CzlonekGrupy czlonek = czlonekRepository.findById(czlonekId)
                .orElseThrow(() -> new RuntimeException("Nie znaleziono członka o ID: " + czlonekId));
        czlonek.setStatus("confirmed".equals(czlonek.getStatus()) ? "pending" : "confirmed");
        czlonekRepository.save(czlonek);

        GrupaProjektowa grupa = czlonek.getGrupa();
        return new GrupaResponse(grupa, czlonekRepository.findByGrupaId(grupa.getId()));
    }

    // Usuń członka z grupy
    @DeleteMapping("/czlonek/{czlonekId}")
    public void usunCzlonka(@PathVariable Long czlonekId, @AuthenticationPrincipal Uzytkownik user) {
        harmonogramService.wymagajZapisow(user);
        czlonekRepository.findById(czlonekId)
                .ifPresent(c -> wymagajBrakuZgloszenia(c.getGrupa().getId()));
        czlonekRepository.deleteById(czlonekId);
    }

    // Zamknij / odblokuj grupę
    @PatchMapping("/{grupaId}/zamknij")
    public GrupaResponse przelaczBlokadeGrupy(@PathVariable Long grupaId, @AuthenticationPrincipal Uzytkownik user) {
        harmonogramService.wymagajZapisow(user);
        GrupaProjektowa grupa = grupaRepository.findById(grupaId)
                .orElseThrow(() -> new RuntimeException("Nie znaleziono grupy o ID: " + grupaId));
        if (grupa.isZamknieta()) wymagajBrakuZgloszenia(grupaId);
        grupa.setZamknieta(!grupa.isZamknieta());
        grupa = grupaRepository.save(grupa);
        return new GrupaResponse(grupa, czlonekRepository.findByGrupaId(grupaId));
    }

    // Rozwiąż całą grupę
    @DeleteMapping("/{grupaId}")
    @Transactional
    public void rozwiazGrupe(@PathVariable Long grupaId, @AuthenticationPrincipal Uzytkownik user) {
        harmonogramService.wymagajZapisow(user);
        wymagajBrakuZgloszenia(grupaId);
        czlonekRepository.deleteByGrupaId(grupaId);
        grupaRepository.deleteById(grupaId);
    }

    // Zmiana składu po zapisie unieważniłaby średnią i limit osób, które sprawdzono przy zgłoszeniu
    private void wymagajBrakuZgloszenia(Long grupaId) {
        if (zgloszenieRepository.findByGrupaId(grupaId).stream()
                .anyMatch(z -> !ZgloszenieService.ODRZUCONE.equals(z.getStatus()))) {
            throw new OperacjaNiedozwolonaException(
                    "Grupa jest zapisana na temat. Aby zmienić jej skład, najpierw zrezygnujcie z tematu.");
        }
    }
}