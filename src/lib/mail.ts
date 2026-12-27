import "server-only";
import nodemailer from "nodemailer";
import { APP_NAME, COACH_NAME } from "./brand";

const { MAIL_USER: user, MAIL_PASSWORD: pass, MAIL_HOST: address = "smtp.gmail.com:465" } = process.env;
/** "Forgot password?" only shows once there's an account to send from. */
export const mailOn = !!user && !!pass;

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export async function sendResetLink(to: string, url: string) {
  const [host, port = "465"] = address.split(":"), app = process.env.BARLOAD_URL ? COACH_NAME : APP_NAME;
  const why = "If you didn't ask for this, ignore this email and your password stays the same.";
  await nodemailer.createTransport({ host, port: +port, secure: port === "465", requireTLS: host !== "localhost", auth: { user, pass }, connectionTimeout: 10000 }).sendMail({
    from: { name: app, address: user! }, to, subject: `Reset your ${app} password`,
    text: `Choose a new password here:\n${url}\n\nThe link works once, for one hour. ${why}`,
    html: `<p>Choose a new password for ${app}:</p><p><a href="${escape(url)}">Reset password</a></p><p>The link works once, for one hour. ${why}</p>`,
  });
}
