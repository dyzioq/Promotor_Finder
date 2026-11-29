package pl.polsl.promotorfinder.student;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CzlonekGrupyRepository extends JpaRepository<CzlonekGrupy, Long> {
    List<CzlonekGrupy> findByGrupaId(Long grupaId);
    Optional<CzlonekGrupy> findByStudentId(Long studentId);
    boolean existsByStudentId(Long studentId);
    void deleteByGrupaId(Long grupaId);
    Optional<GrupaProjektowa> findByKodZaproszenia(String kodZaproszenia);
    
}