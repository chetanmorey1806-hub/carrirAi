import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const transport = env.smtp.host
  ? nodemailer.createTransport({
      host: env.smtp.host, port: env.smtp.port, secure: env.smtp.port === 465,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.password } : undefined,
    })
  : null;

/** Emails contain no user-supplied text, so nothing can be injected into them. */
export async function sendLinkEmail(to, subject, intro, link) {
  if (!transport) {
    if (!env.isProd && !env.isTest) console.log(`\n[email not configured] ${subject} for ${to}\n  ${link}\n`);
    return false;
  }
  try {
    await transport.sendMail({
      from: env.smtp.from, to, subject,
      text: `${intro}\n\n${link}\n\nIf you did not ask for this, you can ignore this email.`,
      html: `<p>${intro}</p><p><a href="${link}" style="background:#6d4aff;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">${subject}</a></p><p>If you did not ask for this, you can ignore this email.</p>`,
    });
    return true;
  } catch (err) {
    console.error('Email failed:', err.message);
    return false;
  }
}
