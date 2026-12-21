import nodemailer from 'nodemailer';

const emailAddress = /^[^\s@,<>\r\n]+@[^\s@,<>\r\n]+\.[^\s@,<>\r\n]+$/;
export function recoveryTransport() {
  const host = process.env.SMTP_HOST;
  const from = process.env.SMTP_FROM;
  const port = Number(process.env.SMTP_PORT || 587);
  const insecureTest = process.env.NODE_ENV === 'test' && ['127.0.0.1', 'localhost'].includes(host || '') && process.env.SMTP_ALLOW_INSECURE_TEST === 'true';
  if (!host || !from || !emailAddress.test(from) || !Number.isInteger(port) || port < 1 || port > 65535) throw new Error('SMTP configuration is incomplete.');
  if (Boolean(process.env.SMTP_USER) !== Boolean(process.env.SMTP_PASSWORD)) throw new Error('SMTP authentication configuration is incomplete.');
  const transport = nodemailer.createTransport({
    host, port, secure: process.env.SMTP_SECURE === 'true' || port === 465,
    requireTLS: !insecureTest, ignoreTLS: insecureTest,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
    connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 10000,
    disableFileAccess: true, disableUrlAccess: true, logger: false, debug: false,
  });
  return {
    verify: () => transport.verify(),
    async send(recipient: string, code: string) {
      if (!emailAddress.test(recipient)) throw new Error('Invalid recovery recipient.');
      const result = await transport.sendMail({ from, to: recipient, envelope: { from, to: [recipient] }, subject: 'ECHO CLASS password recovery', text: `Your ECHO CLASS verification code is ${code}.\nIt expires in 10 minutes. If you did not request this, you can ignore this email.` });
      if (!result.accepted?.some(address => String(address).toLowerCase() === recipient.toLowerCase()) || result.rejected?.length) throw new Error('Recovery email was not accepted by SMTP.');
    },
  };
}
