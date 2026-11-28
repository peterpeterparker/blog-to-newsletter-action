import { z } from "zod";

const CreateCampaignArgsSchema = z.object({
  name: z.string(),
  subject: z.string(),
  listId: z.string().regex(/^\d+$/),
  replyTo: z.string(),
  html: z.string(),
  plainText: z.string(),
});

export const CampaignResponseSchema = z.object({
  data: z.object({
    id: z.number(),
  }),
});
export type CampaignResponse = z.infer<typeof CampaignResponseSchema>;

export const CreateCampaignCodec = z.codec(CreateCampaignArgsSchema, z.string(), {
  decode: ({ name, subject, listId, replyTo, html, plainText }) =>
    JSON.stringify({
      name,
      subject,
      lists: [Number(listId)],
      type: "regular",
      content_type: "html",
      messenger: "email",
      body: html,
      altbody: plainText,
      headers: [{ "Reply-To": replyTo }],
    }),
  encode: (json) => JSON.parse(json),
});
