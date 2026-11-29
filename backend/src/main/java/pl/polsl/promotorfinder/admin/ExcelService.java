package pl.polsl.promotorfinder.admin;

import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import pl.polsl.promotorfinder.promotor.Promotor;
import java.io.FileInputStream;
import java.util.ArrayList;
import java.util.List;

@Service
public class ExcelService {

    private static final String SCIEZKA_PLIKU = "data/baza.xlsx";

    public List<Promotor> wczytajPromotorow() throws Exception {
        List<Promotor> lista = new ArrayList<>();
        DataFormatter formatter = new DataFormatter();

        try (FileInputStream fis = new FileInputStream(SCIEZKA_PLIKU);
             Workbook workbook = new XSSFWorkbook(fis)) {

            Sheet sheet = workbook.getSheetAt(0);

            for (int i = 1; i <= sheet.getLastRowNum(); i++) { // i = 1 pomija nagłówek
                Row row = sheet.getRow(i);
                if (row == null) continue;

                Promotor p = new Promotor();
                p.setTytul(formatter.formatCellValue(row.getCell(1)));                 // B: Tytul
p.setImie(formatter.formatCellValue(row.getCell(2)));                  // C: Imie
p.setNazwisko(formatter.formatCellValue(row.getCell(3)));              // D: Nazwisko
p.setKatedra(formatter.formatCellValue(row.getCell(4)));               // E: Katedra
p.setEmail(formatter.formatCellValue(row.getCell(5)));                 // F: Email
p.setInzWolne(parseInt(formatter.formatCellValue(row.getCell(6))));    // G: Inz_Wolne
p.setInzWszystkie(parseInt(formatter.formatCellValue(row.getCell(7))));// H: Inz_Wszystkie
p.setMgrWolne(parseInt(formatter.formatCellValue(row.getCell(8))));    // I: Mgr_Wolne
p.setMgrWszystkie(parseInt(formatter.formatCellValue(row.getCell(9))));// J: Mgr_Wszystkie

                lista.add(p);
            }
        }
        return lista;
    }

    private int parseInt(String value) {
        try {
            return Integer.parseInt(value.trim());
        } catch (Exception e) {
            return 0;
        }
    }
}