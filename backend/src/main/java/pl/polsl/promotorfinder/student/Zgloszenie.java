package pl.polsl.promotorfinder.student;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "zgloszenia")
public class Zgloszenie {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Long tematId;
    private Long promotorId;
    private Long studentId;
    private Long grupaId; // null dla tematu indywidualnego, ID grupy dla grupowego
    private Double srednia;

    private String status = "OCZEKUJACE"; // OCZEKUJACE, ZAAKCEPTOWANE, ODRZUCONE
    private LocalDateTime dataZgloszenia = LocalDateTime.now();

    public Zgloszenie() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getTematId() { return tematId; }
    public void setTematId(Long tematId) { this.tematId = tematId; }

    public Long getPromotorId() { return promotorId; }
    public void setPromotorId(Long promotorId) { this.promotorId = promotorId; }

    public Long getStudentId() { return studentId; }
    public void setStudentId(Long studentId) { this.studentId = studentId; }

    public Long getGrupaId() { return grupaId; }
    public void setGrupaId(Long grupaId) { this.grupaId = grupaId; }

    public Double getSrednia() { return srednia; }
    public void setSrednia(Double srednia) { this.srednia = srednia; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public LocalDateTime getDataZgloszenia() { return dataZgloszenia; }
    public void setDataZgloszenia(LocalDateTime dataZgloszenia) { this.dataZgloszenia = dataZgloszenia; }
}