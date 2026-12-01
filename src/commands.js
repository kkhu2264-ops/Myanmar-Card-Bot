
bot.hears(/^\.check(?:\s+(\d+))?$/i, async (ctx) => {
  const cardId = Number(ctx.match[1]);

  if (!cardId) {
    return ctx.reply("❌ အသုံးပြုပုံ: .check 25");
  }

  // Card ID ကနေ Anime Card ကိုရှာမယ်
  const card = db.prepare(`
    SELECT i.id, i.template_id,
           t.name, t.anime, t.image, t.rarity
    FROM instances i
    JOIN templates t ON t.id = i.template_id
    WHERE i.id = ?
  `).get(cardId);

  if (!card) {
    return ctx.reply("❌ ဒီ Card ID ကို ရှာမတွေ့ပါဘူး။");
  }

  // အဲဒီ Anime Card ကို ဖမ်းယူခဲ့သူတွေကို ရေတွက်မယ်
  const ranking = db.prepare(`
    SELECT
      c.user_id,
      u.username,
      u.first_name,
      COUNT(*) AS total
    FROM catches c
    JOIN instances i ON i.id = c.card_id
    LEFT JOIN users u ON u.id = c.user_id
    WHERE i.template_id = ?
    GROUP BY c.user_id
    ORDER BY total DESC, c.user_id ASC
    LIMIT 3
  `).all(card.template_id);

  const medals = ["🥇", "🥈", "🥉"];

  let rankText = ranking.length
    ? ranking.map((user, index) => {
        const name = user.username
          ? "@" + user.username
          : (user.first_name || String(user.user_id));

        return `${medals[index]} ${name} — ${user.total} ကြိမ်`;
      }).join("\n")
    : "မဖမ်းယူရသေးပါဘူး။";

  const totalCatches = db.prepare(`
    SELECT COUNT(*) AS total
    FROM catches c
    JOIN instances i ON i.id = c.card_id
    WHERE i.template_id = ?
  `).get(card.template_id).total;

  const caption = `
🎴 <b>CARD CHECK #${String(cardId).padStart(5, "0")}</b>

✨ <b>${card.name}</b>
🎬 Anime: ${card.anime}
⭐ Rarity: ${card.rarity}

🏆 <b>TOP 3 HOLDERS</b>

${rankText}

📊 Total Catches: ${totalCatches}
  `;

  if (card.image) {
    await ctx.replyWithPhoto(card.image, {
      caption,
      parse_mode: "HTML"
    });
  } else {
    await ctx.reply(caption, {
      parse_mode: "HTML"
    });
  }
});
