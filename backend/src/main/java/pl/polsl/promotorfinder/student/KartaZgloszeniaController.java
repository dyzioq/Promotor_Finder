package pl.polsl.promotorfinder.student;

import com.lowagie.text.*;
import com.lowagie.text.pdf.BaseFont;
import com.lowagie.text.pdf.PdfWriter;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import pl.polsl.promotorfinder.auth.Uzytkownik;
import pl.polsl.promotorfinder.harmonogram.HarmonogramService;
import pl.polsl.promotorfinder.promotor.Promotor;
import pl.polsl.promotorfinder.promotor.RecenzentService;
import pl.polsl.promotorfinder.promotor.Temat;
import pl.polsl.promotorfinder.promotor.TematRepository;

import java.io.ByteArrayOutputStream;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/karty")
@CrossOrigin(origins = "*")
public class KartaZgloszeniaController {

    private final KartaZgloszeniaRepository kartaRepository;
    private final ZgloszenieRepository zgloszenieRepository;
    private final TematRepository tematRepository;
    private final RecenzentService recenzentService;
    private final HarmonogramService harmonogramService;

    public KartaZgloszeniaController(
            KartaZgloszeniaRepository kartaRepository,
            ZgloszenieRepository zgloszenieRepository,
            TematRepository tematRepository,
            RecenzentService recenzentService,
            HarmonogramService harmonogramService
    ) {
        this.kartaRepository = kartaRepository;
        this.zgloszenieRepository = zgloszenieRepository;
        this.tematRepository = tematRepository;
        this.recenzentService = recenzentService;
        this.harmonogramService = harmonogramService;
    }

    public record RecenzentKartyRequest(Long recenzentId) {}

    @GetMapping("/student/{studentId}")
    public List<KartaZgloszenia> getKartyStudenta(@PathVariable Long studentId) {
        return kartaRepository.findByStudentId(studentId);
    }

    @GetMapping("/promotor/{promotorId}")
    public List<KartaZgloszenia> getKartyPromotora(@PathVariable Long promotorId) {
       return kartaRepository.findByPromotorId(promotorId);
    }

    @PatchMapping("/{id}/decyzja")
    public KartaZgloszenia zapiszDecyzje(
            @PathVariable Long id,
            @RequestBody java.util.Map<String, String> body,
            @AuthenticationPrincipal Uzytkownik user
    ) {
     harmonogramService.wymagajAkceptacji(user);
     KartaZgloszenia karta = kartaRepository.findById(id)
               .orElseThrow(() -> new RuntimeException("Nie znaleziono karty o ID: " + id));

        if (body.containsKey("status")) {
            karta.setStatus(body.get("status"));
     }
     if (body.containsKey("uwagiPromotora")) {
            karta.setUwagiPromotora(body.get("uwagiPromotora"));
        }
     return kartaRepository.save(karta);
}

    /** Zapisuje propozycję recenzenta na karcie; recenzentId = null usuwa propozycję. */
    @PatchMapping("/{id}/recenzent")
    public ResponseEntity<?> zapiszRecenzenta(
            @PathVariable Long id,
            @RequestBody RecenzentKartyRequest req,
            @AuthenticationPrincipal Uzytkownik user
    ) {
        harmonogramService.wymagajAkceptacji(user);
        KartaZgloszenia karta = kartaRepository.findById(id).orElse(null);
        if (karta == null) {
            return blad(HttpStatus.NOT_FOUND, "Nie znaleziono karty.");
        }
        if (!recenzentService.czyMozeZarzadzac(user, karta.getPromotorId())) {
            return blad(HttpStatus.FORBIDDEN, "Brak uprawnień do tej karty zgłoszenia.");
        }
        if ("ZATWIERDZONA".equals(karta.getStatus())) {
            return blad(HttpStatus.CONFLICT, "Aby zmienić recenzenta, najpierw cofnij zatwierdzenie karty.");
        }

        if (req.recenzentId() == null) {
            karta.setRecenzentId(null);
            karta.setRecenzent(null);
        } else {
            try {
                ustawRecenzenta(karta, req.recenzentId());
            } catch (IllegalArgumentException e) {
                return blad(HttpStatus.BAD_REQUEST, e.getMessage());
            }
        }
        return ResponseEntity.ok(kartaRepository.save(karta));
    }

    private void ustawRecenzenta(KartaZgloszenia karta, Long recenzentId) {
        // Stopień bierzemy z tematu, bo typPracy na karcie przysyła student
        Temat temat = tematKarty(karta);
        String stopien = temat != null && temat.getStopien() != null ? temat.getStopien() : karta.getTypPracy();
        Promotor recenzent = recenzentService.zweryfikuj(recenzentId, karta.getPromotorId(), stopien);
        karta.setRecenzentId(recenzent.getId());
        karta.setRecenzent(recenzent.getPelnaNazwa());
    }

    private Temat tematKarty(KartaZgloszenia karta) {
        if (karta.getZgloszenieId() == null) return null;
        return zgloszenieRepository.findById(karta.getZgloszenieId())
                .map(Zgloszenie::getTematId)
                .flatMap(tematRepository::findById)
                .orElse(null);
    }

    private ResponseEntity<?> blad(HttpStatus status, String komunikat) {
        return ResponseEntity.status(status).body(Map.of("message", komunikat));
    }

    @GetMapping("/{id}")
    public ResponseEntity<KartaZgloszenia> getKarta(@PathVariable Long id) {
        return kartaRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public KartaZgloszenia utworzKarte(
            @RequestBody KartaZgloszenia karta,
            @AuthenticationPrincipal Uzytkownik user
    ) {
        harmonogramService.wymagajSkladaniaKart(user);
        return kartaRepository.save(karta);
    }

    @GetMapping("/{id}/pdf")
    public ResponseEntity<byte[]> pobierzPdf(@PathVariable Long id) {
        return kartaRepository.findById(id).map(karta -> {
            try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                Document doc = new Document(PageSize.A4, 50, 50, 50, 50);
                PdfWriter.getInstance(doc, out);
                doc.open();

                BaseFont bf = BaseFont.createFont(BaseFont.HELVETICA, BaseFont.CP1250, BaseFont.NOT_EMBEDDED);
                Font titleFont = new Font(bf, 16, Font.BOLD);
                Font labelFont = new Font(bf, 11, Font.BOLD);
                Font textFont = new Font(bf, 11, Font.NORMAL);

                Paragraph header = new Paragraph("KARTA ZGŁOSZENIA PRACY DYPLOMOWEJ", titleFont);
                header.setAlignment(Element.ALIGN_CENTER);
                header.setSpacingAfter(20);
                doc.add(header);

                dodajPole(doc, "Tytuł pracy:", karta.getTytulPracy(), labelFont, textFont);
                dodajPole(doc, "Typ pracy / Kierunek:",
                        nvl(karta.getTypPracy()) + " / " + nvl(karta.getKierunek()), labelFont, textFont);
                dodajPole(doc, "Promotor:", karta.getPromotorNazwa(), labelFont, textFont);
                dodajPole(doc, "Autor / Zespół:", karta.getAutorzy(), labelFont, textFont);
                dodajPole(doc, "Status:", karta.getStatus(), labelFont, textFont);
                dodajPole(doc, "Data utworzenia:",
                        karta.getDataUtworzenia().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")),
                        labelFont, textFont);
                dodajPole(doc, "Zakres pracy:", karta.getZakresPracy(), labelFont, textFont);

                Paragraph podpisy = new Paragraph("\n\n\n..........................................                    ..........................................\n"
                        + "        Podpis studenta / lidera                                   Podpis promotora", textFont);
                doc.add(podpisy);

                doc.close();

                return ResponseEntity.ok()
                        .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=karta_zgloszenia_" + id + ".pdf")
                        .contentType(MediaType.APPLICATION_PDF)
                        .body(out.toByteArray());
            } catch (Exception e) {
                return ResponseEntity.internalServerError().<byte[]>build();
            }
        }).orElse(ResponseEntity.notFound().build());
    }

    private void dodajPole(Document doc, String etykieta, String wartosc, Font labelFont, Font textFont) throws DocumentException {
        Paragraph p = new Paragraph();
        p.add(new Chunk(etykieta + " ", labelFont));
        p.add(new Chunk(nvl(wartosc), textFont));
        p.setSpacingAfter(8);
        doc.add(p);
    }

    private String nvl(String s) {
        return s != null ? s : "-";
    }
}