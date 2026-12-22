package pl.polsl.promotorfinder.student;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ZgloszenieRepository extends JpaRepository<Zgloszenie, Long> {
    List<Zgloszenie> findByTematIdOrderBySredniaDesc(Long tematId);
    List<Zgloszenie> findByGrupaId(Long grupaId);
    List<Zgloszenie> findByStudentId(Long studentId);
    List<Zgloszenie> findByPromotorId(Long promotorId);
}