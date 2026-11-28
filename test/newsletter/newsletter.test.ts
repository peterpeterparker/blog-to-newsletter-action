import { describe, expect, it, beforeEach, afterEach } from "bun:test";
import { createNewsletterProvider } from "../../src/newsletter/factory.ts";
import { Mailchimp } from "../../src/newsletter/mailchimp/mailchimp.ts";
import { Listmonk } from "../../src/newsletter/listmonk/listmonk.ts";

describe("newsletterProvider", () => {
  beforeEach(() => {
    process.env.MAILCHIMP_API_KEY = "test-api-key-us21";
    process.env.MAILCHIMP_LIST_ID = "list123";
    process.env.MAILCHIMP_REPLY_TO = "test@test.com";
    process.env.LISTMONK_URL = "https://listmonk.test";
    process.env.LISTMONK_API_USER = "api-user";
    process.env.LISTMONK_API_TOKEN = "api-token";
    process.env.LISTMONK_LIST_ID = "1";
    process.env.LISTMONK_REPLY_TO = "test@test.com";
  });

  afterEach(() => {
    for (const key of [
      "NEWSLETTER_PROVIDER",
      "MAILCHIMP_API_KEY",
      "MAILCHIMP_LIST_ID",
      "MAILCHIMP_REPLY_TO",
      "LISTMONK_URL",
      "LISTMONK_API_USER",
      "LISTMONK_API_TOKEN",
      "LISTMONK_REPLY_TO",
      "LISTMONK_LIST_ID",
    ]) {
      delete process.env[key];
    }
  });

  it("should default to Mailchimp", () => {
    expect(createNewsletterProvider()).toBeInstanceOf(Mailchimp);
  });

  it("should default to Mailchimp if provider is empty", () => {
    process.env.NEWSLETTER_PROVIDER = "";
    expect(createNewsletterProvider()).toBeInstanceOf(Mailchimp);
  });

  it("should create Mailchimp", () => {
    process.env.NEWSLETTER_PROVIDER = "mailchimp";
    expect(createNewsletterProvider()).toBeInstanceOf(Mailchimp);
  });

  it("should create Listmonk", () => {
    process.env.NEWSLETTER_PROVIDER = "listmonk";
    expect(createNewsletterProvider()).toBeInstanceOf(Listmonk);
  });

  it("should not require Mailchimp config when using Listmonk", () => {
    process.env.NEWSLETTER_PROVIDER = "listmonk";
    delete process.env.MAILCHIMP_API_KEY;
    expect(() => createNewsletterProvider()).not.toThrow();
  });

  it("should throw on unknown provider", () => {
    process.env.NEWSLETTER_PROVIDER = "sendgrid";
    expect(() => createNewsletterProvider()).toThrow();
  });
});
