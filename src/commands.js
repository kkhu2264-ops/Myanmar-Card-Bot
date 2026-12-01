
const cards = [
  { name: "Gojo Satoru", anime: "Jujutsu Kaisen", rarity: "Legendary" },
  { name: "Itachi Uchiha", anime: "Naruto", rarity: "Epic" },
  { name: "Levi Ackerman", anime: "Attack on Titan", rarity: "Rare" },
  { name: "Tanjiro Kamado", anime: "Demon Slayer", rarity: "Rare" },
  { name: "Sung Jinwoo", anime: "Solo Leveling", rarity: "Legendary" },
  { name: "Mikasa Ackerman", anime: "Attack on Titan", rarity: "Epic" },
  { name: "Luffy", anime: "One Piece", rarity: "Legendary" },
  { name: "Nezuko Kamado", anime: "Demon Slayer", rarity: "Epic" }
];

const activeDrops = new Map();
const collections = new Map();
const autoGroups = new Set();

function randomCard() {
  return cards[Math.floor(Math.random() * cards.length)];
}

async function sendDrop(bot, chatId) {
  if (activeDrops.has(chatId)) return;

  const card = randomCard();
  activeDrops.set(chatId, card);

  await bot.api.sendMessage(
    chatId,
    `🎴 ANIME CARD DROP!\n\n` +
    `🌟 Character: ${card.name}\n` +
    `🎬 Anime: ${card.anime}\n` +
    `💎 Rarity: ${card.rarity}\n\n` +
    `ယူချင်ရင် /kauk ပို့ပါ။`
  );
}

async function isAdmin(ctx) {
  try {
    const member = await ctx.api.getChatMember(
      ctx.chat.id,
      ctx.from.id
    );
    return ["creator", "administrator"].includes(member.status);
  } catch {
    return false;
  }
}

export function registerCommands(bot) {

  bot.command("start", (ctx) =>
    ctx.reply("❤️ Welcome to Anime Card Bot!\n/help ကိုနှိပ်ပါ။")
  );

  bot.command("help", (ctx) =>
    ctx.reply(
      "🎴 ANIME CARD COMMANDS\n\n" +
      "/drop - Card ချပေးရန် (Admin)\n" +
      "/kauk - Card ယူရန်\n" +
      "/collection - ကိုယ့် Card ကြည့်ရန်\n" +
      "/top - Ranking ကြည့်ရန်\n" +
      "/autodrop_on - 3 မိနစ် Auto Drop ဖွင့်ရန်\n" +
      "/autodrop_off - Auto Drop ပိတ်ရန်"
    )
  );

  bot.command("drop", async (ctx) => {
    if (!(await isAdmin(ctx))) {
      return ctx.reply("❌ Admin သာ အသုံးပြုနိုင်ပါတယ်။");
    }
    await sendDrop(bot, ctx.chat.id);
  });

  bot.command("kauk", async (ctx) => {
    const chatId = ctx.chat.id;
    const card = activeDrops.get(chatId);

    if (!card) {
      return ctx.reply("❌ Card မရှိသေးပါ။");
    }

    const userId = ctx.from.id;
    const myCards = collections.get(userId) || [];

    myCards.push(card);
    collections.set(userId, myCards);
    activeDrops.delete(chatId);

    await ctx.reply(
      `🎉 Card ရသွားပြီ!\n\n` +
      `🌟 ${card.name}\n` +
      `🎬 ${card.anime}\n` +
      `💎 ${card.rarity}\n\n` +
      `📚 /collection နဲ့ ကြည့်ပါ။`
    );
  });

  bot.command("collection", (ctx) => {
    const myCards = collections.get(ctx.from.id) || [];

    if (!myCards.length) {
      return ctx.reply("📚 Card မရှိသေးပါ။");
    }

    ctx.reply(
      "🎴 YOUR COLLECTION\n\n" +
      myCards.map((card, i) =>
        `${i + 1}. ${card.name} - ${card.rarity}`
      ).join("\n")
    );
  });

  bot.command("top", (ctx) => {
    const ranking = [...collections.entries()]
      .map(([id, list]) => ({ id, count: list.length }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    if (!ranking.length) {
      return ctx.reply("🏆 Ranking မရှိသေးပါ။");
    }

    ctx.reply(
      "🏆 TOP COLLECTORS\n\n" +
      ranking.map((item, i) =>
        `${i + 1}. User ${item.id} - ${item.count} Cards`
      ).join("\n")
    );
  });

  bot.command("autodrop_on", async (ctx) => {
    if (!(await isAdmin(ctx))) {
      return ctx.reply("❌ Admin သာ ဖွင့်နိုင်ပါတယ်။");
    }

    autoGroups.add(ctx.chat.id);
    await ctx.reply("✅ Auto Drop ဖွင့်ပြီးပါပြီ။ 3 မိနစ်တစ်ခါ Drop ပါမယ်။");
  });

  bot.command("autodrop_off", async (ctx) => {
    if (!(await isAdmin(ctx))) {
      return ctx.reply("❌ Admin သာ ပိတ်နိုင်ပါတယ်။");
    }

    autoGroups.delete(ctx.chat.id);
    await ctx.reply("⏸ Auto Drop ပိတ်ပြီးပါပြီ။");
  });

  // 3 မိနစ်တစ်ခါ Auto Drop
  setInterval(async () => {
    for (const chatId of autoGroups) {
      try {
        await sendDrop(bot, chatId);
      } catch (error) {
        console.error("Auto Drop Error:", error);
      }
    }
  }, 3 * 60 * 1000);

}
