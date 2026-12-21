package pl.polsl.promotorfinder.promotor;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;

@Entity
@Table(name = "tematy")
public class Temat {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String tytul;

    @Column(length = 1000)
    private String opis;

    private String kierunek = "Informatyka"; // "Informatyka", "IDiSI", "Matematyka"
    private String stopien;                  // "inż", "lic" lub "mgr"
    private boolean grupowy = true;
    private int minOsob = 1;
    private int maxOsob = 1;
    private boolean zarezerwowany = false;
    private String zarezerwowanyDlaEmail;
    private int liczbaChetnych = 0;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "varchar(32) default 'ZATWIERDZONY'")
    private StatusTematu statusWeryfikacji = StatusTematu.ZATWIERDZONY;

    @Column(length = 1000)
    private String komentarzKierownika;

    @ManyToOne
    @JoinColumn(name = "promotor_id", nullable = false)
    private Promotor promotor;

    /** Proponowany recenzent. Tylko do odczytu w JSON – zapis wyłącznie przez endpoint z walidacją reguł. */
    @JsonProperty(access = JsonProperty.Access.READ_ONLY)
    @ManyToOne
    @JoinColumn(name = "recenzent_id")
    private Promotor recenzent;

    public Temat() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getTytul() { return tytul; }
    public void setTytul(String tytul) { this.tytul = tytul; }

    public String getOpis() { return opis; }
    public void setOpis(String opis) { this.opis = opis; }

    public String getKierunek() { return kierunek; }
    public void setKierunek(String kierunek) { this.kierunek = kierunek; }

    public String getStopien() { return stopien; }
    public void setStopien(String stopien) { this.stopien = stopien; }

    public boolean isGrupowy() { return grupowy; }
    public void setGrupowy(boolean grupowy) { this.grupowy = grupowy; }

    public int getMinOsob() { return minOsob; }
    public void setMinOsob(int minOsob) { this.minOsob = minOsob; }

    public int getMaxOsob() { return maxOsob; }
    public void setMaxOsob(int maxOsob) { this.maxOsob = maxOsob; }

    public boolean isZarezerwowany() { return zarezerwowany; }
    public void setZarezerwowany(boolean zarezerwowany) { this.zarezerwowany = zarezerwowany; }

    public String getZarezerwowanyDlaEmail() { return zarezerwowanyDlaEmail; }
    public void setZarezerwowanyDlaEmail(String zarezerwowanyDlaEmail) { this.zarezerwowanyDlaEmail = zarezerwowanyDlaEmail; }

    public int getLiczbaChetnych() { return liczbaChetnych; }
    public void setLiczbaChetnych(int liczbaChetnych) { this.liczbaChetnych = liczbaChetnych; }

    public Promotor getPromotor() { return promotor; }
    public void setPromotor(Promotor promotor) { this.promotor = promotor; }

    public Promotor getRecenzent() { return recenzent; }
    public void setRecenzent(Promotor recenzent) { this.recenzent = recenzent; }

    public StatusTematu getStatusWeryfikacji() { return statusWeryfikacji; }
    public void setStatusWeryfikacji(StatusTematu statusWeryfikacji) { this.statusWeryfikacji = statusWeryfikacji; }

    public String getKomentarzKierownika() { return komentarzKierownika; }
    public void setKomentarzKierownika(String komentarzKierownika) { this.komentarzKierownika = komentarzKierownika; }
}