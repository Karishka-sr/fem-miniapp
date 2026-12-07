/* Конфиг Mini App.
   API_BASE = ""  -> приложение сначала пробует свой бэкенд (server.py) на том же хосте,
                     а если его нет (GitHub Pages) — автоматически переходит на бесплатный
                     прямой ИИ Pollinations (без ключа, прямо из браузера).
   Если у тебя есть свой бэкенд — впиши его URL, например "https://api.example.com". */
window.API_BASE = "";

/* Значения по умолчанию для статичного хостинга (когда нет /api/profile) */
window.BOT_NAME = "Снежинка";
window.BOT_BIO = "Снежинка здесь, чтобы согреть ваш декабрь уютом и волшебством! 🌨️✨";
window.BOT_THEME = "Декабрь";

/* Прямой бесплатный ИИ (используется на GitHub Pages) */
window.POLLINATIONS_URL = "https://text.pollinations.ai/openai";
window.POLLINATIONS_MODEL = "openai";