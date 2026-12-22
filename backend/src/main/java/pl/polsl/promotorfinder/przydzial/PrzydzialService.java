package pl.polsl.promotorfinder.przydzial;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.polsl.promotorfinder.harmonogram.OperacjaNiedozwolonaException;
import pl.polsl.promotorfinder.promotor.*;
import pl.polsl.promotorfinder.student.*;

import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

import static pl.polsl.promotorfinder.student.ZgloszenieService.*;

/** Przydział tematów. Temat jest przydzielony, gdy jedno z jego zgłoszeń ma status ZAAKCEPTOWANE. */
@Service
public class PrzydzialService {

    private final TematRepository tematRepository;
    private final PromotorRepository promotorRepository;
    private final StudentRepository studentRepository;
    private final CzlonekGrupyRepository czlonekRepository;
    private final ZgloszenieRepository zgloszenieRepository;

    public PrzydzialService(
            TematRepository tematRepository,
            PromotorRepository promotorRepository,
            StudentRepository studentRepository,
            CzlonekGrupyRepository czlonekRepository,
            ZgloszenieRepository zgloszenieRepository
    ) {
        this.tematRepository = tematRepository;
        this.promotorRepository = promotorRepository;
        this.studentRepository = studentRepository;
        this.czlonekRepository = czlonekRepository;
        this.zgloszenieRepository = zgloszenieRepository;
    }

    public record CzlonekDto(Long id, String nazwa, double srednia) {}
    public record KandydatDto(Long zgloszenieId, Long studentId, boolean grupa, String nazwa,
                              List<CzlonekDto> czlonkowie, double srednia, LocalDateTime data, String status) {}
    public record TematDto(Long id, String tytul, Long promotorId, String promotor, String stopien, String kierunek,
                           boolean grupowy, int minOsob, int maxOsob, Long przydzieloneZgloszenieId,
                           List<KandydatDto> kandydaci) {}
    public record StudentDto(Long id, String nazwa, String email, String kierunek, String stopien, String forma,
                             double srednia, String grupa, int liczbaOsob) {}
    public record MiejscaDto(Long promotorId, String promotor, String katedra,
                             int inzWolne, int inzWszystkie, int mgrWolne, int mgrWszystkie) {}
    public record Stan(List<TematDto> tematy, List<StudentDto> nieprzydzieleni, List<MiejscaDto> miejsca) {}

    @Transactional(readOnly = true)
    public Stan stan() {
        List<Student> studenci = studentRepository.findAll();
        Map<Long, Student> studenciWgId = studenci.stream()
                .collect(Collectors.toMap(Student::getId, Function.identity()));
        Map<Long, List<CzlonekGrupy>> grupy = czlonekRepository.findAll().stream()
                .collect(Collectors.groupingBy(c -> c.getGrupa().getId()));
        Map<Long, List<Zgloszenie>> zgloszenia = zgloszenieRepository.findAll().stream()
                .filter(z -> z.getTematId() != null)
                .collect(Collectors.groupingBy(Zgloszenie::getTematId));

        Set<Long> przydzieleni = new HashSet<>();
        List<TematDto> tematy = new ArrayList<>();
        for (Temat t : tematRepository.findAll()) {
            // Jeden autor może mieć kilka zgłoszeń na temat – pokazujemy zaakceptowane albo najnowsze.
            Map<String, Zgloszenie> wgAutora = new LinkedHashMap<>();
            for (Zgloszenie z : zgloszenia.getOrDefault(t.getId(), List.of())) {
                Long grupaId = grupaZgloszenia(t, z);
                wgAutora.merge(grupaId != null ? "g" + grupaId : "s" + z.getStudentId(), z,
                        PrzydzialService::wazniejsze);
            }

            Long przydzielone = null;
            List<KandydatDto> kandydaci = new ArrayList<>();
            for (Zgloszenie z : wgAutora.values()) {
                Long grupaId = grupaZgloszenia(t, z);
                List<CzlonekGrupy> grupa = grupaId != null ? grupy.getOrDefault(grupaId, List.of()) : List.of();
                List<Student> autorzy = !grupa.isEmpty()
                        ? grupa.stream().map(CzlonekGrupy::getStudent).toList()
                        : Optional.ofNullable(studenciWgId.get(z.getStudentId())).map(List::of).orElse(List.of());
                if (autorzy.isEmpty()) continue; // student usunięty z listy
                if (ZAAKCEPTOWANE.equals(z.getStatus())) {
                    przydzielone = z.getId();
                    autorzy.forEach(s -> przydzieleni.add(s.getId()));
                }
                kandydaci.add(new KandydatDto(
                        z.getId(), z.getStudentId(), !grupa.isEmpty(),
                        !grupa.isEmpty() ? grupa.get(0).getGrupa().getNazwa() : nazwa(autorzy.get(0)),
                        autorzy.stream().map(s -> new CzlonekDto(s.getId(), nazwa(s), s.getSrednia())).toList(),
                        srednia(autorzy), z.getDataZgloszenia(), z.getStatus()));
            }
            if (t.getStatusWeryfikacji() != StatusTematu.ZATWIERDZONY && przydzielone == null) continue;
            tematy.add(new TematDto(
                    t.getId(), t.getTytul(), t.getPromotor().getId(), t.getPromotor().getPelnaNazwa(),
                    t.getStopien(), t.getKierunek(), t.isGrupowy(), t.getMinOsob(), t.getMaxOsob(),
                    przydzielone, kandydaci));
        }

        Map<Long, List<CzlonekGrupy>> grupaStudenta = new HashMap<>();
        grupy.values().forEach(g -> g.forEach(c -> grupaStudenta.put(c.getStudent().getId(), g)));
        List<StudentDto> nieprzydzieleni = studenci.stream()
                .filter(s -> !przydzieleni.contains(s.getId()))
                .sorted(Comparator.comparingDouble(Student::getSrednia).reversed())
                .map(s -> {
                    List<CzlonekGrupy> g = grupaStudenta.get(s.getId());
                    return new StudentDto(s.getId(), nazwa(s), s.getEmail(), s.getKierunek(), s.getStopien(),
                            s.getForma(), s.getSrednia(),
                            g != null ? g.get(0).getGrupa().getNazwa() : null, g != null ? g.size() : 1);
                })
                .toList();

        List<MiejscaDto> miejsca = promotorRepository.findAll().stream()
                .sorted(Comparator.comparing((Promotor p) -> Objects.toString(p.getNazwisko(), "")))
                .map(p -> new MiejscaDto(p.getId(), p.getPelnaNazwa(), p.getKatedra(),
                        p.getInzWolne(), p.getInzWszystkie(), p.getMgrWolne(), p.getMgrWszystkie()))
                .toList();

        return new Stan(tematy, nieprzydzieleni, miejsca);
    }

    /**
     * Przydziela temat studentowi, a przy temacie grupowym całej jego grupie. Administrator może przydzielić
     * temat bez wcześniejszego zgłoszenia. Dotychczasowy przydział tego tematu zostaje cofnięty.
     */
    @Transactional
    public void przydziel(Long tematId, Long studentId) {
        Temat temat = tematRepository.findById(tematId).orElseThrow(() -> blad("Nie znaleziono tematu."));
        Student student = studentRepository.findById(studentId).orElseThrow(() -> blad("Nie znaleziono studenta."));
        if (temat.getStatusWeryfikacji() != StatusTematu.ZATWIERDZONY) {
            throw blad("Można przydzielić wyłącznie zatwierdzony temat.");
        }

        CzlonekGrupy czlonkostwo = czlonekRepository.findByStudentId(studentId).orElse(null);
        Long grupaId = temat.isGrupowy() && czlonkostwo != null ? czlonkostwo.getGrupa().getId() : null;
        List<Student> autorzy = grupaId == null
                ? List.of(student)
                : czlonekRepository.findByGrupaId(grupaId).stream().map(CzlonekGrupy::getStudent).toList();

        List<Zgloszenie> naTemat = zgloszenieRepository.findByTematIdOrderBySredniaDesc(tematId);
        Zgloszenie wlasne = naTemat.stream()
                .filter(z -> grupaId != null
                        ? grupaId.equals(z.getGrupaId())
                        : studentId.equals(z.getStudentId()) && grupaZgloszenia(temat, z) == null)
                .reduce(PrzydzialService::wazniejsze)
                .orElse(null);
        if (wlasne != null && ZAAKCEPTOWANE.equals(wlasne.getStatus())) return;

        for (Student s : autorzy) {
            if (maPrzydzial(s.getId())) {
                throw blad(nazwa(s) + " ma już przydzielony temat. Najpierw cofnij tamten przydział.");
            }
        }
        naTemat.stream()
                .filter(z -> ZAAKCEPTOWANE.equals(z.getStatus()))
                .findFirst()
                .ifPresent(z -> zwolnijMiejsce(temat));

        zajmijMiejsce(temat);
        if (wlasne == null) {
            wlasne = new Zgloszenie();
            wlasne.setTematId(tematId);
            wlasne.setPromotorId(temat.getPromotor().getId());
            wlasne.setStudentId(studentId);
            wlasne.setGrupaId(grupaId);
        }
        wlasne.setSrednia(srednia(autorzy));
        wlasne.setStatus(ZAAKCEPTOWANE);

        for (Zgloszenie z : naTemat) {
            if (z != wlasne) z.setStatus(ODRZUCONE);
        }
        zgloszenieRepository.saveAll(naTemat);
        zgloszenieRepository.save(wlasne);
    }

    /** Cofa przydział: zwalnia miejsce u promotora i przywraca pozostałych kandydatów do konkursu. */
    @Transactional
    public void cofnij(Long zgloszenieId) {
        Zgloszenie zgloszenie = zgloszenieRepository.findById(zgloszenieId)
                .filter(z -> ZAAKCEPTOWANE.equals(z.getStatus()))
                .orElseThrow(() -> blad("Nie znaleziono takiego przydziału."));
        Temat temat = tematRepository.findById(zgloszenie.getTematId())
                .orElseThrow(() -> blad("Nie znaleziono tematu."));

        zwolnijMiejsce(temat);
        zgloszenie.setStatus(OCZEKUJACE);
        zgloszenieRepository.save(zgloszenie);
        for (Zgloszenie z : zgloszenieRepository.findByTematIdOrderBySredniaDesc(temat.getId())) {
            if (ODRZUCONE.equals(z.getStatus()) && !maPrzydzial(z.getStudentId())) {
                z.setStatus(OCZEKUJACE);
                zgloszenieRepository.save(z);
            }
        }
    }

    /** Czy student ma temat – własny albo przez grupę. */
    private boolean maPrzydzial(Long studentId) {
        List<Zgloszenie> zgloszenia = new ArrayList<>(zgloszenieRepository.findByStudentId(studentId));
        czlonekRepository.findByStudentId(studentId).ifPresent(c ->
                zgloszenieRepository.findByGrupaId(c.getGrupa().getId()).stream()
                        .filter(z -> tematRepository.findById(z.getTematId()).map(Temat::isGrupowy).orElse(false))
                        .forEach(zgloszenia::add));
        return zgloszenia.stream().anyMatch(z -> ZAAKCEPTOWANE.equals(z.getStatus()));
    }

    private void zajmijMiejsce(Temat temat) {
        Promotor p = temat.getPromotor();
        boolean mgr = RecenzentService.czyMagisterska(temat.getStopien());
        int wolne = mgr ? p.getMgrWolne() : p.getInzWolne();
        if (wolne <= 0) {
            throw blad(p.getPelnaNazwa() + " nie ma wolnych miejsc na studiach "
                    + (mgr ? "II" : "I") + " stopnia. Zwiększ limit, aby przydzielić ten temat.");
        }
        if (mgr) p.setMgrWolne(wolne - 1);
        else p.setInzWolne(wolne - 1);
        promotorRepository.save(p);
    }

    private void zwolnijMiejsce(Temat temat) {
        Promotor p = temat.getPromotor();
        if (RecenzentService.czyMagisterska(temat.getStopien())) {
            p.setMgrWolne(Math.min(p.getMgrWszystkie(), p.getMgrWolne() + 1));
        } else {
            p.setInzWolne(Math.min(p.getInzWszystkie(), p.getInzWolne() + 1));
        }
        promotorRepository.save(p);
    }

    /** Przy temacie indywidualnym grupa studenta nie bierze udziału w pracy. */
    private static Long grupaZgloszenia(Temat temat, Zgloszenie z) {
        return temat.isGrupowy() ? z.getGrupaId() : null;
    }

    private static Zgloszenie wazniejsze(Zgloszenie a, Zgloszenie b) {
        boolean aTak = ZAAKCEPTOWANE.equals(a.getStatus());
        if (aTak != ZAAKCEPTOWANE.equals(b.getStatus())) return aTak ? a : b;
        return a.getId() >= b.getId() ? a : b;
    }

    private static String nazwa(Student s) {
        return s.getImie() + " " + s.getNazwisko();
    }

    private static OperacjaNiedozwolonaException blad(String komunikat) {
        return new OperacjaNiedozwolonaException(komunikat);
    }
}
