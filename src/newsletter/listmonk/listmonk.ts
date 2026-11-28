import { NewsletterProvider } from "../_newsletter.ts";
import type { Result } from "../../common/types.ts";
import { assertNotEmptyString } from "../../common/asserts.ts";
import type { CampaignId, NewsletterPayload } from "../../common/newsletter.ts";
import type { Blog } from "../../common/blog.ts";
import { type CampaignResponse, CampaignResponseSchema, CreateCampaignCodec } from "./_types.ts";

export class ListmonkApiError extends Error {}

@NewsletterProvider
export class Listmonk {
  readonly #apiUrl: string;
  readonly #apiAuthorization: string;

  readonly #listId: string;
  readonly #replyTo: string;

  private constructor({
    url,
    apiUser,
    apiToken,
    listId,
    replyTo,
  }: {
    url: string;
    apiUser: string;
    apiToken: string;
    listId: string;
    replyTo: string;
  }) {
    this.#apiUrl = new URL("api", url.endsWith("/") ? url : `${url}/`).href;

    // https://listmonk.app/docs/apis/apis/
    this.#apiAuthorization = `token ${apiUser}:${apiToken}`;

    this.#listId = listId;
    this.#replyTo = replyTo;
  }

  static create(): Listmonk {
    const {
      LISTMONK_URL,
      LISTMONK_API_USER,
      LISTMONK_API_TOKEN,
      LISTMONK_LIST_ID,
      LISTMONK_REPLY_TO,
    } = process.env;

    assertNotEmptyString(LISTMONK_URL, "LISTMONK_URL");
    assertNotEmptyString(LISTMONK_API_USER, "LISTMONK_API_USER");
    assertNotEmptyString(LISTMONK_API_TOKEN, "LISTMONK_API_TOKEN");

    assertNotEmptyString(LISTMONK_LIST_ID, "LISTMONK_LIST_ID");
    assertNotEmptyString(LISTMONK_REPLY_TO, "LISTMONK_REPLY_TO");

    return new this({
      url: LISTMONK_URL,
      apiUser: LISTMONK_API_USER,
      apiToken: LISTMONK_API_TOKEN,
      listId: LISTMONK_LIST_ID,
      replyTo: LISTMONK_REPLY_TO,
    });
  }

  async createDraft({
    payload,
  }: {
    payload: NewsletterPayload;
    blog: Pick<Blog, "author">;
  }): Promise<Result<{ campaignId: CampaignId }>> {
    const campaignResult = await this.#createCampaignWithContent(payload);

    if (campaignResult.status === "error") {
      return campaignResult;
    }

    const {
      result: {
        data: { id },
      },
    } = campaignResult;

    return { status: "success", result: { campaignId: `${id}` } };
  }

  /**
   * @see https://listmonk.app/docs/apis/campaigns/#post-apicampaigns
   */
  async #createCampaignWithContent({
    subject,
    previewText,
    html,
    text: plainText,
  }: NewsletterPayload): Promise<Result<CampaignResponse>> {
    const response = await fetch(`${this.#apiUrl}/campaigns`, {
      method: "POST",
      headers: {
        Authorization: this.#apiAuthorization,
        "Content-Type": "application/json",
      },
      body: CreateCampaignCodec.decode({
        name: subject,
        subject,
        listId: this.#listId,
        replyTo: this.#replyTo,
        html: this.#escapeTemplateTags(this.#buildHtml({ html, previewText })),
        plainText: this.#escapeTemplateTags(plainText),
      }),
    });

    if (!response.ok) {
      return {
        status: "error",
        err: new ListmonkApiError(`createCampaignWithContent failed: ${await response.text()}`),
      };
    }

    const parsed = CampaignResponseSchema.safeParse(await response.json());

    if (!parsed.success) {
      return { status: "error", err: parsed.error };
    }

    const { data: result } = parsed;
    return { status: "success", result };
  }

  #buildHtml({ html, previewText }: Pick<NewsletterPayload, "html" | "previewText">): string {
    const escapedPreviewText = previewText
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");

    // Hide the preheader in the email
    const preheader = `<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escapedPreviewText}</div>`;

    const bodyTag = /<body[^>]*>/i.exec(html);
    const index = bodyTag === null ? 0 : bodyTag.index + bodyTag[0].length;

    return `${html.slice(0, index)}${preheader}${html.slice(index)}`;
  }

  #escapeTemplateTags(value: string): string {
    return value.replaceAll("{{", '{{ "{{" }}');
  }
}
