package pl.polsl.promotorfinder.student;

import com.lowagie.text.*;
import com.lowagie.text.pdf.BaseFont;
import com.lowagie.text.pdf.PdfWriter;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.ByteArrayOutputStream;
import java.time.format.DateTimeFormatter;
import java.util.List;

@RestController
@RequestMapping("/api/karty")
@CrossOrigin(origins = "*")
public class KartaZgloszeniaController {

    private final KartaZgloszeniaRepository kartaRepository;

    public KartaZgloszeniaController(KartaZgloszeniaRepository kartaRepository) {
        this.kartaRepository = kartaRepository;
    }

    @GetMapping("/student/{studentId}")
    public List<KartaZgloszenia> getKartyStudenta(@PathVariable Long studentId) {
        return kartaRepository.findByStudentId(studentId);
    }

    @GetMapping("/promotor/{promotorId}")
    public List<KartaZgloszenia> getKartyPromotora(@PathVariable Long promotorId) {
       return kartaRepository.findByPromotorId(promotorId);
    }

    @PatchMapping("/{id}/decyzja")
    public KartaZgloszenia zapiszDecyzje(@PathVariable Long id, @RequestBody java.util.Map<String, String> body) {
     KartaZgloszenia karta = kartaRepository.findById(id)
               .orElseThrow(() -> new RuntimeException("Nie znaleziono karty o ID: " + id));

        if (body.containsKey("status")) {
            karta.setStatus(body.get("status"));
     }
     if (body.containsKey("recenzent")) {
        karta.setRecenzent(body.get("recenzent"));
        }
     if (body.containsKey("uwagiPromotora")) {
            karta.setUwagiPromotora(body.get("uwagiPromotora"));
        }
     return kartaRepository.save(karta);
}

    @GetMapping("/{id}")
    public ResponseEntity<KartaZgloszenia> getKarta(@PathVariable Long id) {
        return kartaRepository.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public KartaZgloszenia utworzKarte(@RequestBody KartaZgloszenia karta) {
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