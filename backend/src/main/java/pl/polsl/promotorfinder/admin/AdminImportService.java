package pl.polsl.promotorfinder.admin;

import org.apache.poi.ss.usermodel.*;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import pl.polsl.promotorfinder.promotor.Promotor;
import pl.polsl.promotorfinder.promotor.PromotorRepository;
import pl.polsl.promotorfinder.student.Student;
import pl.polsl.promotorfinder.student.StudentRepository;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.*;

@Service
public class AdminImportService {

    private final PromotorRepository promotorRepository;
    private final StudentRepository studentRepository;

    public AdminImportService(
            PromotorRepository promotorRepository,
            StudentRepository studentRepository
    ) {
        this.promotorRepository = promotorRepository;
        this.studentRepository = studentRepository;
    }

    public record ImportResult(int added, int updated, int skipped, String message) {}

    public ImportResult importPromoters(MultipartFile file, int defaultInzLimit, int defaultMgrLimit) throws Exception {
        List<List<String>> rows = readRows(file);
        if (rows.size() < 2) {
            throw new IllegalArgumentException("Plik nie zawiera danych (wymagany nagłówek i co najmniej 1 wiersz).");
        }

        Map<String, Integer> col = mapHeaders(rows.get(0));
        int idxStopien = findCol(col, "stopień", "stopien", "tytuł", "tytul");
        int idxImie = findCol(col, "imię", "imie");
        int idxNazwisko = findCol(col, "nazwisko");
        int idxPps = findCol(col, "pps");
        int idxKatedra = findCol(col, "katedra");
        int idxKk = findCol(col, "kk", "kierownik", "kierownik_katedry");
        int idxMail = findCol(col, "mail", "email", "e-mail");

        if (idxImie < 0 || idxNazwisko < 0 || idxMail < 0) {
            throw new IllegalArgumentException("Brak wymaganych kolumn (imię, nazwisko, mail).");
        }

        Map<String, Promotor> existingByEmail = new HashMap<>();
        for (Promotor p : promotorRepository.findAll()) {
            if (p.getEmail() != null) {
                existingByEmail.put(p.getEmail().trim().toLowerCase(), p);
            }
        }

        int added = 0;
        int updated = 0;
        int skipped = 0;

        for (int i = 1; i < rows.size(); i++) {
            List<String> row = rows.get(i);
            String email = getCell(row, idxMail).toLowerCase();
            if (email.isBlank()) {
                skipped++;
                continue;
            }

            Promotor p = existingByEmail.get(email);
            boolean isNew = (p == null);
            if (isNew) {
                p = new Promotor();
                p.setEmail(email);
                p.setInzWszystkie(defaultInzLimit);
                p.setInzWolne(defaultInzLimit);
                p.setMgrWszystkie(defaultMgrLimit);
                p.setMgrWolne(defaultMgrLimit);
            }

            if (idxStopien >= 0) p.setTytul(getCell(row, idxStopien));
            p.setImie(getCell(row, idxImie));
            p.setNazwisko(getCell(row, idxNazwisko));
            if (idxKatedra >= 0) {
                String katedra = getCell(row, idxKatedra);
                p.setKatedra(katedra);
                if (isNew || p.getDomyslnyKierunek() == null || p.getDomyslnyKierunek().isBlank()) {
                    p.setDomyslnyKierunek(katedra.toUpperCase().contains("RMS1") ? "Matematyka" : "Informatyka");
                }
            }
            if (idxPps >= 0) p.setPps(parseBoolean(getCell(row, idxPps)));
            if (idxKk >= 0) p.setKierownikKatedry(parseBoolean(getCell(row, idxKk)));

            promotorRepository.save(p);
            existingByEmail.put(email, p);
            if (isNew) added++;
            else updated++;
        }

        return new ImportResult(
                added,
                updated,
                skipped,
                String.format("Zaimportowano pracowników: dodano %d, zaktualizowano %d, pominięto %d.", added, updated, skipped)
        );
    }

    public ImportResult importStudents(
            MultipartFile file,
            String kierunek,
            String stopien,
            String forma,
            boolean replaceExisting
    ) throws Exception {
        List<List<String>> rows = readRows(file);
        if (rows.size() < 2) {
            throw new IllegalArgumentException("Plik nie zawiera danych (wymagany nagłówek i co najmniej 1 wiersz).");
        }

        Map<String, Integer> col = mapHeaders(rows.get(0));
        int idxImie = findCol(col, "imię", "imie");
        int idxNazwisko = findCol(col, "nazwisko");
        int idxMail = findCol(col, "mail", "email", "e-mail");
        int idxSrednia = findCol(col, "średnia", "srednia", "gpa");

        if (idxImie < 0 || idxNazwisko < 0 || idxMail < 0 || idxSrednia < 0) {
            throw new IllegalArgumentException("Brak wymaganych kolumn (imię, nazwisko, mail, średnia).");
        }

        if (replaceExisting) {
            List<Student> toDelete = studentRepository.findAll().stream()
                    .filter(s -> equalsIgnoreCase(s.getKierunek(), kierunek)
                            && equalsIgnoreCase(s.getStopien(), stopien)
                            && equalsIgnoreCase(s.getForma(), forma))
                    .toList();
            studentRepository.deleteAll(toDelete);
        }

        Map<String, Student> existingByEmail = new HashMap<>();
        for (Student s : studentRepository.findAll()) {
            if (s.getEmail() != null) {
                existingByEmail.put(s.getEmail().trim().toLowerCase(), s);
            }
        }

        int added = 0;
        int updated = 0;
        int skipped = 0;

        for (int i = 1; i < rows.size(); i++) {
            List<String> row = rows.get(i);
            String email = getCell(row, idxMail).toLowerCase();
            if (email.isBlank()) {
                skipped++;
                continue;
            }

            double srednia;
            try {
                srednia = Double.parseDouble(getCell(row, idxSrednia).replace(",", "."));
            } catch (NumberFormatException e) {
                skipped++;
                continue;
            }

            Student s = existingByEmail.get(email);
            boolean isNew = (s == null);
            if (isNew) {
                s = new Student();
                s.setEmail(email);
            }

            s.setImie(getCell(row, idxImie));
            s.setNazwisko(getCell(row, idxNazwisko));
            s.setSrednia(srednia);
            s.setKierunek(kierunek);
            s.setStopien(stopien);
            s.setForma(forma);

            studentRepository.save(s);
            existingByEmail.put(email, s);
            if (isNew) added++;
            else updated++;
        }

        return new ImportResult(
                added,
                updated,
                skipped,
                String.format(
                        "Zaimportowano studentów (%s, %s, %s): dodano %d, zaktualizowano %d, pominięto %d.",
                        kierunek, stopien, forma, added, updated, skipped
                )
        );
    }

    private List<List<String>> readRows(MultipartFile file) throws Exception {
        String filename = file.getOriginalFilename() != null
                ? file.getOriginalFilename().toLowerCase()
                : "";

        if (filename.endsWith(".xlsx") || filename.endsWith(".xls")) {
            return readExcelRows(file);
        }
        return readCsvRows(file);
    }

    private List<List<String>> readCsvRows(MultipartFile file) throws Exception {
        List<List<String>> result = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            String delimiter = null;
            boolean firstLine = true;
            while ((line = reader.readLine()) != null) {
                if (firstLine) {
                    line = line.replace("\uFEFF", "");
                    firstLine = false;
                }
                if (line.isBlank()) continue;
                if (delimiter == null) {
                    delimiter = line.contains(";") ? ";" : ",";
                }
                String[] parts = line.split(delimiter, -1);
                List<String> row = new ArrayList<>(parts.length);
                for (String part : parts) {
                    row.add(part.trim().replaceAll("^\"|\"$", ""));
                }
                result.add(row);
            }
        }
        return result;
    }

    private List<List<String>> readExcelRows(MultipartFile file) throws Exception {
        List<List<String>> result = new ArrayList<>();
        DataFormatter formatter = new DataFormatter();
        try (Workbook wb = WorkbookFactory.create(file.getInputStream())) {
            Sheet sheet = wb.getSheetAt(0);
            for (Row row : sheet) {
                int lastCol = row.getLastCellNum();
                if (lastCol <= 0) continue;
                List<String> cells = new ArrayList<>();
                boolean hasAnyText = false;
                for (int c = 0; c < lastCol; c++) {
                    Cell cell = row.getCell(c);
                    String val = cell != null ? formatter.formatCellValue(cell).trim() : "";
                    if (!val.isBlank()) hasAnyText = true;
                    cells.add(val);
                }
                if (hasAnyText) result.add(cells);
            }
        }
        return result;
    }

    private Map<String, Integer> mapHeaders(List<String> headerRow) {
        Map<String, Integer> map = new HashMap<>();
        for (int i = 0; i < headerRow.size(); i++) {
            map.put(headerRow.get(i).trim().toLowerCase(), i);
        }
        return map;
    }

    private int findCol(Map<String, Integer> col, String... names) {
        for (String name : names) {
            if (col.containsKey(name)) return col.get(name);
        }
        return -1;
    }

    private String getCell(List<String> row, int index) {
        if (index < 0 || index >= row.size()) return "";
        return row.get(index).trim();
    }

    private boolean parseBoolean(String value) {
        String v = value.trim().toLowerCase();
        return v.equals("tak") || v.equals("1") || v.equals("true") || v.equals("yes");
    }

    private boolean equalsIgnoreCase(String a, String b) {
        return a != null && b != null && a.equalsIgnoreCase(b);
    }
}