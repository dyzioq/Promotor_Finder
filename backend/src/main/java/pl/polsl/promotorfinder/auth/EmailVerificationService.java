package pl.polsl.promotorfinder.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailVerificationService {

    private static final Logger log = LoggerFactory.getLogger(EmailVerificationService.class);

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${spring.mail.username:noreply@polsl.pl}")
    private String fromAddress;

    public void sendVerificationCode(String toEmail, String code) {
        log.info("=== KOD WERYFIKACYJNY DLA {}: {} ===", toEmail, code);

        if (mailSender == null) {
            return;
        }

        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromAddress);
            message.setTo(toEmail);
            message.setSubject("Promotor Finder PolSl – Kod aktywacji konta");
            message.setText(
                    "Witaj!\n\n" +
                            "Twój kod weryfikacyjny do aktywacji konta w systemie wyboru prac dyplomowych Politechniki Śląskiej to:\n\n" +
                            code + "\n\n" +
                            "Kod jest ważny przez 15 minut."
            );
            mailSender.send(message);
        } catch (Exception e) {
            log.warn("Nie udało się wysłać e-maila SMTP do {} (użyj kodu z logów powyżej): {}", toEmail, e.getMessage());
        }
    }
}