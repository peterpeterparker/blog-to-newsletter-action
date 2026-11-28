import { describe, expect, it, beforeEach, afterEach, spyOn, mock } from "bun:test";
import type { NewsletterPayload } from "../../../src/common/newsletter.ts";
import { Listmonk, ListmonkApiError } from "../../../src/newsletter/listmonk/listmonk.ts";

describe("Listmonk", () => {
  const mockPayload: NewsletterPayload = {
    subject: "Test Subject",
    previewText: "Test Preview",
    html: "<html><body><h1>Test</h1></body></html>",
    text: "Test",
  };

  const mockArgs = { payload: mockPayload, blog: { author: "David Dal Busco" } };

  const campaignResponse = () =>
    new Response(JSON.stringify({ data: { id: 42, status: "draft" } }), { status: 200 });

  const mockFetch = () => spyOn(globalThis, "fetch").mockResolvedValueOnce(campaignResponse());

  const campaignCall = (fetchSpy: ReturnType<typeof spyOn>) => {
    const [url, options] = fetchSpy.mock.calls[0] as [string, RequestInit];
    return { url, options, body: JSON.parse(options.body as string) };
  };

  beforeEach(() => {
    process.env.LISTMONK_URL = "https://listmonk.test/";
    process.env.LISTMONK_API_USER = "api-user";
    process.env.LISTMONK_API_TOKEN = "api-token";
    process.env.LISTMONK_LIST_ID = "3";
    process.env.LISTMONK_REPLY_TO = "reply@test.com";
  });

  afterEach(() => {
    delete process.env.LISTMONK_URL;
    delete process.env.LISTMONK_API_USER;
    delete process.env.LISTMONK_API_TOKEN;
    delete process.env.LISTMONK_LIST_ID;
    delete process.env.LISTMONK_REPLY_TO;
    mock.restore();
  });

  describe("create", () => {
    it.each([
      "LISTMONK_URL",
      "LISTMONK_API_USER",
      "LISTMONK_API_TOKEN",
      "LISTMONK_LIST_ID",
      "LISTMONK_REPLY_TO",
    ])("should throw if %s is not set", (key) => {
      delete process.env[key];
      expect(() => Listmonk.create()).toThrow();
    });

    it("should create instance with valid env vars", () => {
      expect(() => Listmonk.create()).not.toThrow();
    });

    it("should throw if LISTMONK_URL is not a valid URL", () => {
      process.env.LISTMONK_URL = "listmonk.test";
      expect(() => Listmonk.create()).toThrow();
    });

    it.each([
      ["https://listmonk.test", "https://listmonk.test/api/campaigns"],
      ["https://listmonk.test/", "https://listmonk.test/api/campaigns"],
      ["https://website.com/listmonk", "https://website.com/listmonk/api/campaigns"],
      ["https://website.com/listmonk/", "https://website.com/listmonk/api/campaigns"],
    ])("should build the API URL from %s", async (url, expected) => {
      process.env.LISTMONK_URL = url;

      const fetchSpy = mockFetch();

      await Listmonk.create().createDraft(mockArgs);

      expect(campaignCall(fetchSpy).url).toBe(expected);
    });
  });

  describe("createDraft", () => {
    it("should create the campaign with token auth", async () => {
      const fetchSpy = mockFetch();

      await Listmonk.create().createDraft(mockArgs);

      const { url, options } = campaignCall(fetchSpy);
      expect(url).toBe("https://listmonk.test/api/campaigns");
      expect(options.method).toBe("POST");
      expect((options.headers as Record<string, string>).Authorization).toBe(
        "token api-user:api-token",
      );
    });

    it("should send the correct payload", async () => {
      const fetchSpy = mockFetch();

      await Listmonk.create().createDraft(mockArgs);

      const { body } = campaignCall(fetchSpy);
      expect(body.name).toBe("Test Subject");
      expect(body.subject).toBe("Test Subject");
      expect(body.lists).toEqual([3]);
      expect(body.type).toBe("regular");
      expect(body.content_type).toBe("html");
      expect(body.altbody).toBe("Test");
      expect(body.headers).toEqual([{ "Reply-To": "reply@test.com" }]);
      expect(body.from_email).toBeUndefined();
      expect(body.body).toContain("<h1>Test</h1>");
      expect(body.body).toContain("Test Preview");
    });

    it("should throw if LISTMONK_LIST_ID is not a number", async () => {
      process.env.LISTMONK_LIST_ID = "abc";

      mockFetch();

      await expect(Listmonk.create().createDraft(mockArgs)).rejects.toThrow();
    });

    it("should return the campaign id as string on success", async () => {
      mockFetch();

      const result = await Listmonk.create().createDraft(mockArgs);

      expect(result.status).toBe("success");
      if (result.status !== "success") {
        expect(true).toBeFalsy();
        return;
      }
      expect(result.result.campaignId).toBe("42");
    });

    it("should return error if creating the campaign fails", async () => {
      spyOn(globalThis, "fetch").mockResolvedValueOnce(new Response("Error", { status: 500 }));

      const result = await Listmonk.create().createDraft(mockArgs);

      expect(result.status).toBe("error");
      if (result.status !== "error") {
        expect(true).toBeFalsy();
        return;
      }
      expect(result.err).toBeInstanceOf(ListmonkApiError);
    });

    it("should return error if the campaign response is invalid", async () => {
      spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(JSON.stringify({ data: {} }), { status: 200 }),
      );

      const result = await Listmonk.create().createDraft(mockArgs);

      expect(result.status).toBe("error");
    });
  });

  describe("html", () => {
    const createDraftHtml = async (payload: Partial<NewsletterPayload>): Promise<string> => {
      const fetchSpy = mockFetch();

      await Listmonk.create().createDraft({
        ...mockArgs,
        payload: { ...mockPayload, ...payload },
      });

      return campaignCall(fetchSpy).body.body;
    };

    it("should insert the preheader right after the body tag", async () => {
      const html = await createDraftHtml({
        html: '<html><body style="margin:0"><h1>Hi</h1></body></html>',
        previewText: "Preview",
      });

      expect(html).toStartWith('<html><body style="margin:0"><div style="display:none;');
      expect(html).toContain(">Preview</div><h1>Hi</h1>");
    });

    it("should prepend the preheader if there is no body tag", async () => {
      const html = await createDraftHtml({ html: "<h1>Hi</h1>", previewText: "Preview" });

      expect(html).toStartWith('<div style="display:none;');
      expect(html).toEndWith(">Preview</div><h1>Hi</h1>");
    });

    it("should escape the preview text", async () => {
      const html = await createDraftHtml({ previewText: "<b>A & B</b>" });

      expect(html).toContain("&lt;b&gt;A &amp; B&lt;/b&gt;");
    });

    it("should escape template delimiters of content and preview text", async () => {
      const html = await createDraftHtml({
        html: "<html><body><pre>{{ count }}</pre></body></html>",
        previewText: "About {{ props }}",
      });

      expect(html).toContain('About {{ "{{" }} props }}');
      expect(html).toContain('<pre>{{ "{{" }} count }}</pre>');
    });

    it("should escape template delimiters of the plain text", async () => {
      const fetchSpy = mockFetch();

      await Listmonk.create().createDraft({
        ...mockArgs,
        payload: { ...mockPayload, text: "Run {{ count }}" },
      });

      expect(campaignCall(fetchSpy).body.altbody).toBe('Run {{ "{{" }} count }}');
    });
  });
});
