package pl.polsl.promotorfinder.student;

import jakarta.persistence.*;

@Entity
@Table(name = "czlonkowie_grupy")
public class CzlonekGrupy {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "grupa_id", nullable = false)
    private GrupaProjektowa grupa;

    @ManyToOne
    @JoinColumn(name = "student_id", nullable = false)
    private Student student;

    private boolean czyLider = false;
    private String status = "pending"; // "pending" lub "confirmed"

    public CzlonekGrupy() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public GrupaProjektowa getGrupa() { return grupa; }
    public void setGrupa(GrupaProjektowa grupa) { this.grupa = grupa; }

    public Student getStudent() { return student; }
    public void setStudent(Student student) { this.student = student; }

    public boolean isCzyLider() { return czyLider; }
    public void setCzyLider(boolean czyLider) { this.czyLider = czyLider; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}