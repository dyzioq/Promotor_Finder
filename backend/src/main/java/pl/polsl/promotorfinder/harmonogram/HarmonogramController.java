package pl.polsl.promotorfinder.harmonogram;

import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;

@RestController
public class HarmonogramController {

    private final HarmonogramService harmonogramService;

    public HarmonogramController(HarmonogramService harmonogramService) {
        this.harmonogramService = harmonogramService;
    }

    public record EtapOptionDto(String kod, String nazwa) {}

    public record HarmonogramDto(
            EtapSystemu aktualnyEtap,
            String nazwaEtapu,
            LocalDate dataOd,
            LocalDate dataDo,
            String komunikat,
            boolean wymuszajEtapy,
            List<EtapOptionDto> dostepneEtapy
    ) {
        public static HarmonogramDto from(Harmonogram h) {
            List<EtapOptionDto> opcje = Arrays.stream(EtapSystemu.values())
                    .map(e -> new EtapOptionDto(e.name(), e.getNazwa()))
                    .toList();
            return new HarmonogramDto(
                    h.getAktualnyEtap(),
                    h.getAktualnyEtap().getNazwa(),
                    h.getDataOd(),
                    h.getDataDo(),
                    h.getKomunikat(),
                    h.isWymuszajEtapy(),
                    opcje
            );
        }
    }

    public record UpdateHarmonogramRequest(
            EtapSystemu aktualnyEtap,
            LocalDate dataOd,
            LocalDate dataDo,
            String komunikat,
            Boolean wymuszajEtapy
    ) {}

    @GetMapping("/api/harmonogram")
    public HarmonogramDto getHarmonogram() {
        return HarmonogramDto.from(harmonogramService.getAktualny());
    }

    @PutMapping("/api/admin/harmonogram")
    public HarmonogramDto updateHarmonogram(@RequestBody UpdateHarmonogramRequest req) {
        Harmonogram updated = harmonogramService.aktualizuj(
                req.aktualnyEtap(),
                req.dataOd(),
                req.dataDo(),
                req.komunikat(),
                req.wymuszajEtapy()
        );
        return HarmonogramDto.from(updated);
    }
}