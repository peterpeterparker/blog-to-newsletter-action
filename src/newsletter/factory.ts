import { Mailchimp } from "./mailchimp/mailchimp.ts";
import { Listmonk } from "./listmonk/listmonk.ts";
import { sanitizeEmptyString } from "../common/asserts.ts";
import type { Newsletter } from "./_newsletter.ts";

export const createNewsletterProvider = (): Newsletter => {
  const provider = sanitizeEmptyString(process.env.NEWSLETTER_PROVIDER)?.trim().toLowerCase();

  switch (provider) {
    case undefined:
    case "mailchimp":
      return Mailchimp.create();
    case "listmonk":
      return Listmonk.create();
    default:
      throw new Error(`Unknown NEWSLETTER_PROVIDER "${provider}". Use "mailchimp" or "listmonk".`);
  }
};
