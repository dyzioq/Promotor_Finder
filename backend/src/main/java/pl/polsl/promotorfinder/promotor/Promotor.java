package pl.polsl.promotorfinder.promotor;

import jakarta.persistence.*;

@Entity
@Table(name = "promotorzy")
public class Promotor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String tytul;
    private String imie;
    private String nazwisko;
    private String katedra;
    private String domyslnyKierunek; // przypisuje admin
    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean pps = false;

    @Column(nullable = false, columnDefinition = "boolean default false")
    private boolean kierownikKatedry = false;

    @Column(unique = true)
    private String email;

    private int inzWolne;
    private int inzWszystkie;
    private int mgrWolne;
    private int mgrWszystkie;

    public Promotor() {}

    public boolean isSamodzielny() {
        if (tytul == null) return false;
        String t = tytul.toLowerCase();
        return t.contains("dr hab") || t.contains("prof");
    }

    public String getPelnaNazwa() {
        String base = java.util.stream.Stream.of(tytul, imie, nazwisko)
                .filter(s -> s != null && !s.isBlank())
                .map(String::trim)
                .collect(java.util.stream.Collectors.joining(" "));
        return pps ? base + ", prof. PŚ" : base;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getTytul() { return tytul; }
    public void setTytul(String tytul) { this.tytul = tytul; }

    public String getImie() { return imie; }
    public void setImie(String imie) { this.imie = imie; }

    public String getNazwisko() { return nazwisko; }
    public void setNazwisko(String nazwisko) { this.nazwisko = nazwisko; }

    public String getKatedra() { return katedra; }
    public void setKatedra(String katedra) { this.katedra = katedra; }

    public String getDomyslnyKierunek() { return domyslnyKierunek; }
    public void setDomyslnyKierunek(String domyslnyKierunek) { this.domyslnyKierunek = domyslnyKierunek; }

    public boolean isPps() { return pps; }
    public void setPps(boolean pps) { this.pps = pps; }

    public boolean isKierownikKatedry() { return kierownikKatedry; }
    public void setKierownikKatedry(boolean kierownikKatedry) { this.kierownikKatedry = kierownikKatedry; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public int getInzWolne() { return inzWolne; }
    public void setInzWolne(int inzWolne) { this.inzWolne = inzWolne; }

    public int getInzWszystkie() { return inzWszystkie; }
    public void setInzWszystkie(int inzWszystkie) { this.inzWszystkie = inzWszystkie; }

    public int getMgrWolne() { return mgrWolne; }
    public void setMgrWolne(int mgrWolne) { this.mgrWolne = mgrWolne; }

    public int getMgrWszystkie() { return mgrWszystkie; }
    public void setMgrWszystkie(int mgrWszystkie) { this.mgrWszystkie = mgrWszystkie; }
}