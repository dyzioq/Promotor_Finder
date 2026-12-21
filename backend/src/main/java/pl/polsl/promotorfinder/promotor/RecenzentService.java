package pl.polsl.promotorfinder.promotor;

import org.springframework.stereotype.Service;
import pl.polsl.promotorfinder.auth.Role;
import pl.polsl.promotorfinder.auth.Uzytkownik;

import java.text.Collator;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

/**
 * Reguły wyboru proponowanego recenzenta:
 * 1. recenzent nie może być jednocześnie promotorem pracy,
 * 2. prace magisterskie (II st.) recenzuje pracownik samodzielny (dr hab. / prof.).
 */
@Service
public class RecenzentService {

    private final PromotorRepository promotorRepository;

    public RecenzentService(PromotorRepository promotorRepository) {
        this.promotorRepository = promotorRepository;
    }

    /** Pracownicy, których można zaproponować na recenzenta pracy danego promotora i stopnia. */
    public List<Promotor> dostepniRecenzenci(Long promotorId, String stopien) {
        Collator pl = Collator.getInstance(Locale.forLanguageTag("pl-PL"));
        return promotorRepository.findAll().stream()
                .filter(p -> bladReguly(p, promotorId, stopien) == null)
                .sorted(Comparator
                        .comparing((Promotor p) -> Objects.toString(p.getNazwisko(), ""), pl)
                        .thenComparing(p -> Objects.toString(p.getImie(), ""), pl))
                .toList();
    }

    /** Zwraca recenzenta spełniającego reguły albo rzuca wyjątek z komunikatem dla użytkownika. */
    public Promotor zweryfikuj(Long recenzentId, Long promotorId, String stopien) {
        Promotor recenzent = recenzentId == null
                ? null
                : promotorRepository.findById(recenzentId).orElse(null);
        if (recenzent == null) {
            throw new IllegalArgumentException("Nie znaleziono wskazanego recenzenta.");
        }
        String blad = bladReguly(recenzent, promotorId, stopien);
        if (blad != null) {
            throw new IllegalArgumentException(blad);
        }
        return recenzent;
    }

    public boolean spelniaReguly(Promotor recenzent, Long promotorId, String stopien) {
        return bladReguly(recenzent, promotorId, stopien) == null;
    }

    /** Recenzenta wskazuje promotor pracy, Kierownik jego katedry albo Administrator. */
    public boolean czyMozeZarzadzac(Uzytkownik user, Long promotorId) {
        if (user == null) return false;
        if (user.getRola() == Role.ADMIN) return true;
        if (user.getRola() != Role.PROMOTOR || user.getPromotorId() == null || promotorId == null) return false;
        if (user.getPromotorId().equals(promotorId)) return true;

        Promotor kierownik = promotorRepository.findById(user.getPromotorId()).orElse(null);
        Promotor promotor = promotorRepository.findById(promotorId).orElse(null);
        return kierownik != null && promotor != null
                && kierownik.isKierownikKatedry()
                && kierownik.getKatedra() != null && !kierownik.getKatedra().isBlank()
                && kierownik.getKatedra().equalsIgnoreCase(promotor.getKatedra());
    }

    /** Przyjmuje zarówno stopień tematu ("mgr"), jak i typ pracy z karty ("MAGISTERSKA"). */
    public static boolean czyMagisterska(String stopien) {
        if (stopien == null) return false;
        String s = stopien.trim().toLowerCase(Locale.ROOT);
        return s.startsWith("mgr") || s.startsWith("magister");
    }

    private String bladReguly(Promotor recenzent, Long promotorId, String stopien) {
        if (recenzent.getId() != null && recenzent.getId().equals(promotorId)) {
            return "Recenzent nie może być jednocześnie promotorem tej pracy.";
        }
        if (czyMagisterska(stopien) && !recenzent.isSamodzielny()) {
            return "Recenzentem pracy magisterskiej musi być pracownik samodzielny (dr hab. lub prof.).";
        }
        return null;
    }
}
