const GRAPH = "https://graph.facebook.com/v21.0";

/** 01012345678 → 201012345678 */
export function toIntl(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("20")) return d;
  if (d.startsWith("0")) return "20" + d.slice(1);
  return d;
}

export async function sendTemplate(
  to: string,
  template: string,
  params: string[],
): Promise<void> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (!token || !phoneId) {
    console.warn("[whatsapp] مش متظبط، الرسالة اتجاهلت:", template);
    return;
  }

  try {
    const res = await fetch(`${GRAPH}/${phoneId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: toIntl(to),
        type: "template",
        template: {
          name: template,
          language: { code: "ar" },
          components: [
            {
              type: "body",
              parameters: params.map((text) => ({
                type: "text",
                // واتساب مبيقبلش سطور جديدة أو أكتر من 4 مسافات في المتغير
                text: text.replace(/\s+/g, " ").trim() || "-",
              })),
            },
          ],
        },
      }),
    });

    if (!res.ok) {
      console.error("[whatsapp] فشل:", res.status, await res.text());
    }
  } catch (e) {
    console.error("[whatsapp] error:", e);
  }
}