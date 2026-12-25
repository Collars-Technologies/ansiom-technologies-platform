package com.ansiom.api.mail;

import com.ansiom.api.config.AppProperties;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import java.io.UnsupportedEncodingException;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;

/** Sends through a mail server. On a developer's computer that is the local mail catcher. */
@Component
@ConditionalOnExpression("'${app.email.provider}' != 'resend'")
@RequiredArgsConstructor
class SmtpSender implements EmailSender {
  private final JavaMailSender server;
  private final AppProperties props;

  @Override
  public void send(Email email) {
    try {
      MimeMessage message = server.createMimeMessage();
      MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
      helper.setFrom(props.email().from(), Mailer.SENDER);
      helper.setTo(email.to());
      if (email.replyTo() != null) {
        helper.setReplyTo(email.replyTo());
      }
      helper.setSubject(email.subject());
      helper.setText(email.text(), email.html());
      server.send(message);
    } catch (MailException | MessagingException | UnsupportedEncodingException e) {
      throw new EmailFailure(e.getMessage(), false, e);
    }
  }
}
