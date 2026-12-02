import os
import time
import sqlite3
import logging

from telegram import Update, BotCommand
from telegram.ext import (
    Application, CommandHandler, MessageHandler,
    ConversationHandler, ContextTypes, filters
)

TOKEN = os.getenv("BOT_TOKEN")
ADMIN_IDS = [int(x) for x in os.getenv("ADMIN_IDS", "").split(",") if x.strip().isdigit()]

DROP_EVERY = 100
CLAIM_TIME = 120
DB = "cards.db"

PHOTO, NAME, ANIME, RARITY = range(4)

def connect():
    return sqlite3.connect(DB)

def setup():
    with connect() as con:
        con.execute("""CREATE TABLE IF NOT EXISTS cards(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            photo TEXT, name TEXT, anime TEXT, rarity TEXT,
            owner INTEGER, owner_name TEXT)""")
        con.execute("""CREATE TABLE IF NOT EXISTS drops(
            chat INTEGER PRIMARY KEY,
            card_id INTEGER, expires REAL)""")
        con.execute("""CREATE TABLE IF NOT EXISTS counts(
            chat INTEGER PRIMARY KEY, amount INTEGER DEFAULT 0)""")
        con.execute("""CREATE TABLE IF NOT EXISTS users(
            id INTEGER PRIMARY KEY, username TEXT, first_name TEXT)""")

def admin(uid):
    return uid in ADMIN_IDS

def save_user(user):
    with connect() as con:
        con.execute(
            "INSERT OR REPLACE INTO users VALUES(?,?,?)",
            (user.id, user.username, user.first_name)
        )

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text(
        "🎴 ANIME CARD BOT\n\n"
        "/kauk Name - ကဒ်ယူရန်\n"
        "/collection - ကိုယ့်ကဒ်များ\n"
        "/profile - Profile\n"
        "/check ID - ကဒ်ကြည့်ရန်\n"
        "/top - Top 10\n"
        "/gift ID @username - ကဒ်ပေးရန်\n"
        "/help - အကူအညီ"
    )

async def drop(chat, context):
    with connect() as con:
        card = con.execute(
            "SELECT id,photo,name FROM cards WHERE owner IS NULL ORDER BY RANDOM() LIMIT 1"
        ).fetchone()

        if not card:
            return

        cid, photo, name = card
        con.execute(
            "INSERT OR REPLACE INTO drops VALUES(?,?,?)",
            (chat, cid, time.time() + CLAIM_TIME)
        )

    await context.bot.send_photo(
        chat,
        photo,
        caption=(
            "🎁 A CHARACTER HAS SPAWNED!\n\n"
            "ADD THIS CHARACTER TO YOUR COLLECTION\n"
            f"USING /kauk {name}"
        )
    )

async def kauk(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user = update.effective_user
    chat = update.effective_chat.id

    if not context.args:
        await update.message.reply_text("အသုံးပြုပုံ: /kauk Name")
        return

    name = " ".join(context.args)

    with connect() as con:
        drop_data = con.execute(
            "SELECT card_id,expires FROM drops WHERE chat=?",
            (chat,)
        ).fetchone()

        if not drop_data:
            await update.message.reply_text("ကဒ်မရှိသေးပါဘူး။")
            return

        cid, expires = drop_data

        if time.time() > expires:
            con.execute("DELETE FROM drops WHERE chat=?", (chat,))
            await update.message.reply_text("⏰ ၂ မိနစ် ပြည့်သွားပါပြီ။")
            return

        card = con.execute(
            "SELECT name,anime,rarity FROM cards WHERE id=? AND owner IS NULL",
            (cid,)
        ).fetchone()

        if not card:
            await update.message.reply_text("ဒီကဒ်ကို ယူပြီးပါပြီ။")
            return

        cname, anime, rarity = card

        if cname.casefold() != name.casefold():
            await update.message.reply_text("နာမည်မှားနေပါတယ်။")
            return

        cur = con.execute(
            "UPDATE cards SET owner=?,owner_name=? WHERE id=? AND owner IS NULL",
            (user.id, user.first_name, cid)
        )

        if cur.rowcount != 1:
            await update.message.reply_text("ဒီကဒ်ကို ယူပြီးပါပြီ။")
            return

        con.execute("DELETE FROM drops WHERE chat=?", (chat,))

    save_user(user)

    await update.message.reply_text(
        f"🎉 YOU GOT A NEW CHARACTER!\n\n"
        f"🫧 NAME: {cname}\n"
        f"🆔 ID: {cid}\n"
        f"🎁 RARITY: {rarity}\n"
        f"🌍 ANIME: {anime}\n\n"
        "CHECK YOUR /collection"
    )

async def collection(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user = update.effective_user

    with connect() as con:
        cards = con.execute(
            "SELECT id,name,anime,rarity FROM cards WHERE owner=?",
            (user.id,)
        ).fetchall()

    if not cards:
        await update.message.reply_text("ကဒ်မရှိသေးပါဘူး။")
        return

    text = f"🎴 {user.first_name}'s COLLECTION\n\n"

    for cid, name, anime, rarity in cards:
        text += (
            f"🫧 NAME: {name}\n"
            f"🆔 ID: {cid}\n"
            f"🎁 RARITY: {rarity}\n"
            f"🌍 ANIME: {anime}\n\n"
        )

    for i in range(0, len(text), 3900):
        await update.message.reply_text(text[i:i+3900])

async def profile(update: Update, context: ContextTypes.DEFAULT_TYPE):
    user = update.effective_user

    with connect() as con:
        total = con.execute(
            "SELECT COUNT(*) FROM cards WHERE owner=?",
            (user.id,)
        ).fetchone()[0]

    await update.message.reply_text(
        f"👤 PROFILE\n\n"
        f"USER: {user.first_name}\n"
        f"USER ID: {user.id}\n"
        f"TOTAL CARDS: {total}"
    )

async def check(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not context.args or not context.args[0].isdigit():
        await update.message.reply_text("/check ID")
        return

    with connect() as con:
        card = con.execute(
            "SELECT * FROM cards WHERE id=?",
            (int(context.args[0]),)
        ).fetchone()

    if not card:
        await update.message.reply_text("Card မရှိပါဘူး။")
        return

    await update.message.reply_photo(
        card[1],
        caption=(
            f"NAME: {card[2]}\n"
            f"ID: {card[0]}\n"
            f"ANIME: {card[3]}\n"
            f"RARITY: {card[4]}\n"
            f"OWNER: {card[6] or 'None'}"
        )
    )

async def top(update: Update, context: ContextTypes.DEFAULT_TYPE):
    with connect() as con:
        rows = con.execute("""
            SELECT owner_name,COUNT(*) FROM cards
            WHERE owner IS NOT NULL
            GROUP BY owner ORDER BY COUNT(*) DESC LIMIT 10
        """).fetchall()

    text = "🏆 TOP 10 COLLECTORS\n\n"

    for i, row in enumerate(rows, 1):
        text += f"{i}. {row[0]} — {row[1]} Cards\n"

    await update.message.reply_text(text)

async def gift(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if len(context.args) < 2 or not context.args[0].isdigit():
        await update.message.reply_text("/gift ID @username")
        return

    user = update.effective_user
    cid = int(context.args[0])
    username = context.args[1].lstrip("@")

    with connect() as con:
        target = con.execute(
            "SELECT id,first_name FROM users WHERE lower(username)=lower(?)",
            (username,)
        ).fetchone()

        if not target:
            await update.message.reply_text("လက်ခံမယ့်သူကို Bot မှာ /start လုပ်ခိုင်းပါ။")
            return

        cur = con.execute("""
            UPDATE cards SET owner=?,owner_name=?
            WHERE id=? AND owner=?
        """, (target[0], target[1], cid, user.id))

        if cur.rowcount == 0:
            await update.message.reply_text("သင့်ကဒ်မဟုတ်ပါဘူး။")
            return

    await update.message.reply_text("🎁 Card Gift Successful!")

# ADMIN ADD CARD

async def add_start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not admin(update.effective_user.id):
        return ConversationHandler.END

    await update.message.reply_text("ကဒ်ပုံပို့ပါ။")
    return PHOTO

async def add_photo(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if not update.message.photo:
        return PHOTO

    context.user_data["photo"] = update.message.photo[-1].file_id
    await update.message.reply_text("ကဒ်နာမည်ရေးပါ။")
    return NAME

async def add_name(update: Update, context: ContextTypes.DEFAULT_TYPE):
    context.user_data["name"] = update.message.text
    await update.message.reply_text("Anime နာမည်ရေးပါ။")
    return ANIME

async def add_anime(update: Update, context: ContextTypes.DEFAULT_TYPE):
    context.user_data["anime"] = update.message.text
    await update.message.reply_text(
        "Rarity ရေးပါ။\nCommon / Rare / Epic / Legendary / Mythic"
    )
    return RARITY

async def add_rarity(update: Update, context: ContextTypes.DEFAULT_TYPE):
    data = context.user_data
    rarity = update.message.text

    with connect() as con:
        cur = con.execute(
            "INSERT INTO cards(photo,name,anime,rarity) VALUES(?,?,?,?)",
            (data["photo"], data["name"], data["anime"], rarity)
        )
        cid = cur.lastrowid

    name = data["name"]
    anime = data["anime"]
    context.user_data.clear()

    await update.message.reply_text(
        f"✅ CARD ADDED!\nID: {cid}\nNAME: {name}\nANIME: {anime}\nRARITY: {rarity}"
    )
    return ConversationHandler.END

async def cancel(update: Update, context: ContextTypes.DEFAULT_TYPE):
    context.user_data.clear()
    await update.message.reply_text("Cancelled.")
    return ConversationHandler.END

async def drop_command(update: Update, context: ContextTypes.DEFAULT_TYPE):
    if admin(update.effective_user.id):
        await drop(update.effective_chat.id, context)

# EVERY 100 GROUP MESSAGES

async def count_messages(update: Update, context: ContextTypes.DEFAULT_TYPE):
    chat = update.effective_chat
    user = update.effective_user

    if not chat or chat.type not in ("group", "supergroup"):
        return
    if not user or user.is_bot:
        return

    save_user(user)

    with connect() as con:
        con.execute(
            "INSERT OR IGNORE INTO counts(chat,amount) VALUES(?,0)",
            (chat.id,)
        )
        con.execute(
            "UPDATE counts SET amount=amount+1 WHERE chat=?",
            (chat.id,)
        )

        count = con.execute(
            "SELECT amount FROM counts WHERE chat=?",
            (chat.id,)
        ).fetchone()[0]

        if count >= DROP_EVERY:
            con.execute(
                "UPDATE counts SET amount=0 WHERE chat=?",
                (chat.id,)
            )
            should_drop = True
        else:
            should_drop = False

    if should_drop:
        await drop(chat.id, context)

async def post_init(app):
    await app.bot.set_my_commands([
        BotCommand("start", "Start"),
        BotCommand("kauk", "ယူရန်"),
        BotCommand("collection", "ကဒ်များ"),
        BotCommand("profile", "Profile"),
        BotCommand("check", "Card ID"),
        BotCommand("top", "Top 10"),
        BotCommand("gift", "Gift Card"),
        BotCommand("addcard", "Admin Add Card"),
        BotCommand("drop", "Admin Drop Card"),
    ])

def main():
    if not TOKEN:
        raise ValueError("BOT_TOKEN မထည့်ရသေးပါ။")

    setup()

    app = Application.builder().token(TOKEN).post_init(post_init).build()

    conv = ConversationHandler(
        entry_points=[CommandHandler("addcard", add_start)],
        states={
            PHOTO: [MessageHandler(filters.PHOTO, add_photo)],
            NAME: [MessageHandler(filters.TEXT & ~filters.COMMAND, add_name)],
            ANIME: [MessageHandler(filters.TEXT & ~filters.COMMAND, add_anime)],
            RARITY: [MessageHandler(filters.TEXT & ~filters.COMMAND, add_rarity)],
        },
        fallbacks=[CommandHandler("cancel", cancel)]
    )

    app.add_handler(conv)
    app.add_handler(CommandHandler("start", start))
    app.add_handler(CommandHandler("kauk", kauk))
    app.add_handler(CommandHandler("collection", collection))
    app.add_handler(CommandHandler("profile", profile))
    app.add_handler(CommandHandler("check", check))
    app.add_handler(CommandHandler("top", top))
    app.add_handler(CommandHandler("gift", gift))
    app.add_handler(CommandHandler("drop", drop_command))

    app.add_handler(MessageHandler(
        (filters.TEXT | filters.PHOTO | filters.VIDEO) & ~filters.COMMAND,
        count_messages
    ))

    app.run_polling()

if __name__ == "__main__":
    main()
