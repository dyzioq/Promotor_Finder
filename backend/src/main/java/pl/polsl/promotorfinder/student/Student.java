package pl.polsl.promotorfinder.student;

import jakarta.persistence.*;

@Entity
@Table(name = "studenci")
public class Student {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String imie;
    private String nazwisko;

    @Column(unique = true, nullable = false)
    private String email;

    private double srednia; // GPA do konkursu średnich

    private String kierunek = "Informatyka"; // np. "Informatyka", "IDiSI", "Matematyka"
    private String stopien = "inż";          // "inż" lub "mgr"
    private String forma = "stacjonarne";    // "stacjonarne" lub "niestacjonarne"

    public Student() {}

    public Student(String imie, String nazwisko, String email, double srednia) {
        this(imie, nazwisko, email, srednia, "Informatyka", "inż", "stacjonarne");
    }

    public Student(
            String imie,
            String nazwisko,
            String email,
            double srednia,
            String kierunek,
            String stopien,
            String forma
    ) {
        this.imie = imie;
        this.nazwisko = nazwisko;
        this.email = email;
        this.srednia = srednia;
        this.kierunek = kierunek;
        this.stopien = stopien;
        this.forma = forma;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getImie() { return imie; }
    public void setImie(String imie) { this.imie = imie; }

    public String getNazwisko() { return nazwisko; }
    public void setNazwisko(String nazwisko) { this.nazwisko = nazwisko; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public double getSrednia() { return srednia; }
    public void setSrednia(double srednia) { this.srednia = srednia; }

    public String getKierunek() { return kierunek; }
    public void setKierunek(String kierunek) { this.kierunek = kierunek; }

    public String getStopien() { return stopien; }
    public void setStopien(String stopien) { this.stopien = stopien; }

    public String getForma() { return forma; }
    public void setForma(String forma) { this.forma = forma; }
}