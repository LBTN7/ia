

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Méthode non autorisée. Utilise POST."
    });
  }

  try {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Clé API absente. Vérifie OPENAI_API_KEY dans Vercel."
      });
    }

    const body =
      typeof req.body === "string"
        ? JSON.parse(req.body)
        : req.body;

    const messages = body?.messages;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "Aucun message reçu. Recharge la page et réessaie."
      });
    }

    const input = messages
      .filter(
        (message) =>
          message &&
          ["user", "assistant"].includes(message.role) &&
          typeof message.content === "string" &&
          message.content.trim().length > 0
      )
      .map((message) => ({
        role: message.role,
        content: message.content
      }));

    if (input.length === 0) {
      return res.status(400).json({
        error: "Le message est vide ou son format est incorrect."
      });
    }

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        input: input,
        max_output_tokens: 1200
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Erreur OpenAI :", data);

      return res.status(response.status).json({
        error:
          data?.error?.message ||
          "OpenAI a refusé la demande. Vérifie ta clé API et ton compte."
      });
    }

    const answer =
      data.output
        ?.flatMap((item) => item.content || [])
        .filter((item) => item.type === "output_text")
        .map((item) => item.text || "")
        .join("") || "";

    if (!answer.trim()) {
      return res.status(502).json({
        error: "L'API a répondu, mais aucun texte n'a été reçu."
      });
    }

    return res.status(200).json({ reply: answer });
  } catch (error) {
    console.error("Erreur serveur :", error);

    return res.status(500).json({
      error: error.message || "Erreur interne du serveur."
    });
  }
}
