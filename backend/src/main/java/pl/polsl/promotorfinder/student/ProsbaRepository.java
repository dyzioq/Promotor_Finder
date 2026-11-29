package pl.polsl.promotorfinder.student;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ProsbaRepository extends JpaRepository<Prosba, Long> {
    List<Prosba> findByStudentId(Long studentId);
    List<Prosba> findByPromotorId(Long promotorId);
}