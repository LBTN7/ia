
export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      error: "Méthode non autorisée."
    });
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "OPENAI_API_KEY est absente dans les variables Vercel."
    });
  }

  try {
    const messages = req.body?.messages;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "Aucune question reçue."
      });
    }

    // Conserve uniquement les messages texte utiles.
    const input = messages
      .filter(
        (m) =>
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string"
      )
      .slice(-20)
      .map((m) => ({
        role: m.role,
        content: m.content
      }));

    if (!input.length || input[input.length - 1].role !== "user") {
      return res.status(400).json({
        error: "La dernière entrée doit être une question."
      });
    }

    const response = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          instructions:
            "Tu es NOVA AI, un assistant utile, clair et pédagogique. " +
            "Réponds en français par défaut. Aide à apprendre, programmer, " +
            "créer des projets et s'organiser. Explique les étapes simplement.",
          input
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenAI API error:", response.status, data);

      if (response.status === 401) {
        return res.status(502).json({
          error: "Clé OpenAI refusée. Vérifie OPENAI_API_KEY dans Vercel."
        });
      }

      if (response.status === 429) {
        return res.status(502).json({
          error: "Limite ou quota API atteint. Vérifie ta facturation OpenAI."
        });
      }

      return res.status(502).json({
        error: data.error?.message ||
          "OpenAI n'a pas pu répondre à cette demande."
      });
    }

    const reply = data.output_text;

    if (typeof reply !== "string" || !reply.trim()) {
      return res.status(502).json({
        error: "OpenAI n'a renvoyé aucun texte."
      });
    }

    return res.status(200).json({ reply });
  } catch (error) {
    console.error("Chat API error:", error);

    return res.status(500).json({
      error: "Erreur interne du serveur. Réessaie plus tard."
    });
  }
}
