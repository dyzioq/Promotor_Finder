package pl.polsl.promotorfinder.auth;

import jakarta.persistence.*;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

@Entity
@Table(name = "uzytkownicy")
public class Uzytkownik implements UserDetails {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false)
    private String email;

    @Column(nullable = false)
    private String haslo;

    private String imie;
    private String nazwisko;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role rola;

    private Long studentId;
    private Long promotorId;

    @Column(nullable = false)
    private boolean aktywny = false;

    private String kodWeryfikacyjny;
    private LocalDateTime kodWygasa;

    public Uzytkownik() {}

    public Uzytkownik(
            String email,
            String haslo,
            String imie,
            String nazwisko,
            Role rola,
            Long studentId,
            Long promotorId,
            boolean aktywny
    ) {
        this.email = email;
        this.haslo = haslo;
        this.imie = imie;
        this.nazwisko = nazwisko;
        this.rola = rola;
        this.studentId = studentId;
        this.promotorId = promotorId;
        this.aktywny = aktywny;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + rola.name()));
    }

    @Override
    public String getPassword() {
        return haslo;
    }

    @Override
    public String getUsername() {
        return email;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return aktywny;
    }

    public Long getId() { return id; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getHaslo() { return haslo; }
    public void setHaslo(String haslo) { this.haslo = haslo; }
    public String getImie() { return imie; }
    public void setImie(String imie) { this.imie = imie; }
    public String getNazwisko() { return nazwisko; }
    public void setNazwisko(String nazwisko) { this.nazwisko = nazwisko; }
    public Role getRola() { return rola; }
    public void setRola(Role rola) { this.rola = rola; }
    public Long getStudentId() { return studentId; }
    public void setStudentId(Long studentId) { this.studentId = studentId; }
    public Long getPromotorId() { return promotorId; }
    public void setPromotorId(Long promotorId) { this.promotorId = promotorId; }
    public boolean isAktywny() { return aktywny; }
    public void setAktywny(boolean aktywny) { this.aktywny = aktywny; }
    public String getKodWeryfikacyjny() { return kodWeryfikacyjny; }
    public void setKodWeryfikacyjny(String kodWeryfikacyjny) { this.kodWeryfikacyjny = kodWeryfikacyjny; }
    public LocalDateTime getKodWygasa() { return kodWygasa; }
    public void setKodWygasa(LocalDateTime kodWygasa) { this.kodWygasa = kodWygasa; }
}