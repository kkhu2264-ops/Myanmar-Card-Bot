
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
const timedGroups = new Set();
const knownGroups = new Set();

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
    if (!ctx.chat || !ctx.from) return false;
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

  // Group တွေကို မှတ်ထားမယ်
  bot.use(async (ctx, next) => {
    if (
      ctx.chat &&
      ["group", "supergroup"].includes(ctx.chat.type)
    ) {
      knownGroups.add(ctx.chat.id);
    }
    await next();
  });

  bot.command("start", (ctx) =>
    ctx.reply("❤️ Welcome to Anime Card Bot!\n/help ကိုနှိပ်ပြီး Commands ကြည့်ပါ။")
  );

  bot.command("help", (ctx) =>
    ctx.reply(
      "🎴 ANIME CARD BOT COMMANDS\n\n" +
      "/drop - Admin Card ချပေးရန်\n" +
      "/kauk - Card ယူရန်\n" +
      "/collection - ကိုယ့် Card များကြည့်ရန်\n" +
      "/top - Ranking ကြည့်ရန်\n" +
      "/autodrop_on - Auto Drop ဖွင့်ရန် (Admin)\n" +
      "/autodrop_off - Auto Drop ပိတ်ရန် (Admin)\n" +
      "/timedrop_on - တစ်နာရီတစ်ခါ Drop ဖွင့်ရန် (Admin)\n" +
      "/timedrop_off - Timed Drop ပိတ်ရန် (Admin)"
    )
  );

  bot.command("ping", (ctx) => ctx.reply("pong 🏓"));

  // Admin က Manual Drop လုပ်ရန်
  bot.command("drop", async (ctx) => {
    if (!(await isAdmin(ctx))) {
      return ctx.reply("❌ Admin သာ /drop လုပ်နိုင်ပါတယ်။");
    }
    await sendDrop(bot, ctx.chat.id);
  });

  // Card Claim
  bot.command("kauk", async (ctx) => {
    const chatId = ctx.chat.id;
    const user = ctx.from;
    const card = activeDrops.get(chatId);

    if (!card) {
      return ctx.reply("❌ လက်ရှိယူစရာ Card မရှိသေးပါ။");
    }

    const userId = user.id;
    const myCards = collections.get(userId) || [];

    myCards.push(card);
    collections.set(userId, myCards);
    activeDrops.delete(chatId);

    await ctx.reply(
      `🎉 Card ရသွားပြီ!\n\n` +
      `🌟 ${card.name}\n` +
      `🎬 ${card.anime}\n` +
      `💎 ${card.rarity}\n\n` +
      `👤 ယူသူ: ${user.first_name}\n` +
      `📚 /collection နဲ့ ကြည့်နိုင်ပါတယ်။`
    );
  });

  // Collection
  bot.command("collection", (ctx) => {
    const myCards = collections.get(ctx.from.id) || [];

    if (myCards.length === 0) {
      return ctx.reply("📚 Card မရှိသေးပါ။ Group ထဲမှာ /kauk နဲ့ ယူပါ။");
    }

    const list = myCards.map((card, i) =>
      `${i + 1}. ${card.name} — ${card.rarity}`
    );

    ctx.reply("🎴 YOUR COLLECTION\n\n" + list.join("\n"));
  });

  // Ranking
  bot.command("top", (ctx) => {
    const ranking = [...collections.entries()]
      .map(([id, list]) => ({ id, count: list.length }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    if (ranking.length === 0) {
      return ctx.reply("🏆 Ranking မရှိသေးပါ။");
    }

    ctx.reply(
      "🏆 TOP CARD COLLECTORS\n\n" +
      ranking.map((item, i) =>
        `${i + 1}. User ${item.id} — ${item.count} Cards`
      ).join("\n")
    );
  });

  // Auto Drop ဖွင့် / ပိတ်
  bot.command("autodrop_on", async (ctx) => {
    if (!(await isAdmin(ctx))) return ctx.reply("❌ Admin သာ လုပ်နိုင်ပါတယ်။");
    autoGroups.add(ctx.chat.id);
    await ctx.reply("✅ Auto Drop ဖွင့်ပြီးပါပြီ။ မိနစ် ၃၀ တစ်ခါ Card ပေါ်ပါမယ်။");
  });

  bot.command("autodrop_off", async (ctx) => {
    if (!(await isAdmin(ctx))) return ctx.reply("❌ Admin သာ လုပ်နိုင်ပါတယ်။");
    autoGroups.delete(ctx.chat.id);
    await ctx.reply("⏸ Auto Drop ပိတ်ပြီးပါပြီ။");
  });

  // တစ်နာရီတစ်ခါ Drop ဖွင့် / ပိတ်
  bot.command("timedrop_on", async (ctx) => {
    if (!(await isAdmin(ctx))) return ctx.reply("❌ Admin သာ လုပ်နိုင်ပါတယ်။");
    timedGroups.add(ctx.chat.id);
    await ctx.reply("✅ Timed Drop ဖွင့်ပြီးပါပြီ။ တစ်နာရီတစ်ခါ Card ပေါ်ပါမယ်။");
  });

  bot.command("timedrop_off", async (ctx) => {
    if (!(await isAdmin(ctx))) return ctx.reply("❌ Admin သာ လုပ်နိုင်ပါတယ်။");
    timedGroups.delete(ctx.chat.id);
    await ctx.reply("⏸ Timed Drop ပိတ်ပြီးပါပြီ။");
  });

  // မိနစ် ၃၀ တစ်ခါ Auto Drop
  setInterval(async () => {
    for (const chatId of autoGroups) {
      try {
        await sendDrop(bot, chatId);
      } catch (error) {
        console.error("Auto Drop error:", error);
      }
    }
  }, 30 * 60 * 1000);

  // တစ်နာရီတစ်ခါ Timed Drop
  setInterval(async () => {
    for (const chatId of timedGroups) {
      try {
        await sendDrop(bot, chatId);
      } catch (error) {
        console.error("Timed Drop error:", error);
      }
    }
  }, 60 * 60 * 1000);
}

