 
exports.handler = async (event) => {
  const reply = (statusCode, data) => ({
    statusCode,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });

  if (event.httpMethod !== "POST") {
    return reply(405, { error: "POST only" });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;

  if (!apiKey) {
    return reply(500, { error: "API key not found in Netlify" });
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const messages = body.messages;

    if (!Array.isArray(messages) || messages.length === 0) {
      return reply(400, { error: "Message is required" });
    }

    const safeMessages = messages.slice(-20).map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || "").slice(0, 4000)
    }));

    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "X-Title": "EVT AI"
        },
        body: JSON.stringify({ 
        model: "openrouter/free",
          max_tokens: 2000,
         reasoning: { effort: "low" },
          messages: [
            {
              role: "system",
              content: "သင်သည် EVT AI ဖြစ်သည်။ မြန်မာဘာသာဖြင့်သာ သဘာဝကျကျ၊ မှန်ကန်သော စာလုံးပေါင်းနှင့် သဒ္ဒါကို အသုံးပြုပြီး ဖြေပါ။ မြန်မာစကားပြောပုံအတိုင်း ရိုးရှင်းရှင်းလင်းစွာ ရေးပါ။ စာလုံးပေါင်းမှားခြင်း၊ အဓိပ္ပာယ်မရှိသော စကားလုံးများ၊ အခြားဘာသာစကားများ ရောနှောခြင်းကို ရှောင်ပါ။ မသေချာသောအချက်ကို မခန့်မှန်းပါနှင့်။ အင်္ဂလိပ်လို မေးမှသာ အင်္ဂလိပ်လို ဖြေပါ။"
            },
            ...safeMessages
          ]
        })
      }
    );

    const raw = await response.text();
    let data;

    try {
      data = JSON.parse(raw);
    } catch {
      return reply(502, {
        error: "OpenRouter မှ မှန်ကန်သော JSON အဖြေ မရရှိပါ။"
      });
    }

    if (!response.ok) {
      return reply(502, {
        error: data.error?.message || "OpenRouter request failed",
        code: data.error?.code || response.status
      });
    }

    if (data.error) {
      return reply(502, {
        error: data.error.message || "AI generation failed"
      });
    }

    const choice = data.choices?.[0];

    if (!choice || choice.finish_reason === "error") {
      return reply(502, {
        error: choice?.error?.message || "AI အဖြေထုတ်မပေးနိုင်သေးပါ။ ထပ်စမ်းကြည့်ပါ။"
      });
    }

    let answer = choice.message?.content;

    if (Array.isArray(answer)) {
      answer = answer
        .filter(item => item.type === "text")
        .map(item => item.text)
        .join("\n");
    }

    if (typeof answer !== "string" || !answer.trim()) {
      return reply(502, {
        error: "AI က အဖြေဗလာ ပြန်ပေးနေပါတယ်။ ထပ်မေးကြည့်ပါ။"
      });
    }

    return reply(200, { reply: answer.trim() });

  } catch (error) {
    return reply(500, {
      error: "Server error: " + error.message
    });
  }
};
