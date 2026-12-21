package pl.polsl.promotorfinder.eksport;

import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Component;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.stream.Collectors;

@Component
public class RaportWriter {

    private static final int MAX_SZEROKOSC = 60;

    public byte[] doXlsx(Raport raport) throws IOException {
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet(raport.nazwa());

            Font pogrubiona = wb.createFont();
            pogrubiona.setBold(true);
            CellStyle stylNaglowka = wb.createCellStyle();
            stylNaglowka.setFont(pogrubiona);
            stylNaglowka.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            stylNaglowka.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            CellStyle stylUlamka = wb.createCellStyle();
            stylUlamka.setDataFormat(wb.createDataFormat().getFormat("0.00"));

            int kolumny = raport.naglowki().size();
            int[] szerokosci = new int[kolumny];

            Row naglowek = sheet.createRow(0);
            for (int c = 0; c < kolumny; c++) {
                Cell cell = naglowek.createCell(c);
                cell.setCellValue(raport.naglowki().get(c));
                cell.setCellStyle(stylNaglowka);
                szerokosci[c] = raport.naglowki().get(c).length();
            }

            int r = 1;
            for (List<Object> wiersz : raport.wiersze()) {
                Row row = sheet.createRow(r++);
                for (int c = 0; c < kolumny; c++) {
                    Object wartosc = wiersz.get(c);
                    if (wartosc == null) continue;
                    Cell cell = row.createCell(c);
                    if (wartosc instanceof Number liczba) {
                        cell.setCellValue(liczba.doubleValue());
                        if (liczba instanceof Double) cell.setCellStyle(stylUlamka);
                    } else {
                        cell.setCellValue(wartosc.toString());
                    }
                    szerokosci[c] = Math.max(szerokosci[c], wartosc.toString().length());
                }
            }

            // Szerokości liczone ręcznie: autoSizeColumn wymaga czcionek systemowych na serwerze.
            for (int c = 0; c < kolumny; c++) {
                sheet.setColumnWidth(c, (Math.min(szerokosci[c], MAX_SZEROKOSC) + 3) * 256);
            }
            sheet.createFreezePane(0, 1);
            sheet.setAutoFilter(new CellRangeAddress(0, Math.max(0, r - 1), 0, kolumny - 1));

            wb.write(out);
            return out.toByteArray();
        }
    }

    /** CSV w wariancie otwieranym poprawnie przez polski Excel: UTF-8 z BOM, średnik, przecinek dziesiętny. */
    public byte[] doCsv(Raport raport) {
        StringBuilder sb = new StringBuilder("\uFEFF");
        sb.append(wierszCsv(raport.naglowki()));
        raport.wiersze().forEach(w -> sb.append(wierszCsv(w)));
        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    private String wierszCsv(List<?> komorki) {
        return komorki.stream().map(this::komorkaCsv).collect(Collectors.joining(";")) + "\r\n";
    }

    private String komorkaCsv(Object wartosc) {
        if (wartosc == null) return "";
        if (wartosc instanceof Double d) {
            return String.format(java.util.Locale.ROOT, "%.2f", d).replace('.', ',');
        }
        if (wartosc instanceof Number) return wartosc.toString();

        String s = wartosc.toString();
        // Tytuły i nazwy grup wpisują użytkownicy – nie pozwalamy, by Excel wykonał je jako formułę.
        if (!s.isEmpty() && "=+-@\t\r".indexOf(s.charAt(0)) >= 0) {
            s = "'" + s;
        }
        if (s.contains(";") || s.contains("\"") || s.contains("\n") || s.contains("\r")) {
            return "\"" + s.replace("\"", "\"\"") + "\"";
        }
        return s;
    }
}
