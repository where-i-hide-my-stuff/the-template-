import { Injectable, Logger } from '@nestjs/common';
import { createTransport } from 'nodemailer';

// Works with any email service that offers SMTP
@Injectable()
export class MailService {
  private log = new Logger('Mail');
  private transport = process.env.SMTP_URL ? createTransport(process.env.SMTP_URL) : null;
  readonly siteUrl = process.env.APP_ORIGIN || 'http://localhost:5173';
  readonly verificationRequired = process.env.REQUIRE_EMAIL_VERIFICATION !== 'false';

  // Not awaited: the response time must not reveal whether an email was sent
  send(to: string, subject: string, text: string) {
    if (this.transport) {
      this.transport
        .sendMail({ from: process.env.MAIL_FROM, to, subject, text })
        .catch((error: Error) => this.log.error(`could not send "${subject}": ${error.message}`));
    } else if (process.env.NODE_ENV === 'development') {
      this.log.log(`To: ${to}\nSubject: ${subject}\n${text}`);
    } else {
      this.log.error(`"${subject}" was not sent: set SMTP_URL and MAIL_FROM`);
    }
  }
}
