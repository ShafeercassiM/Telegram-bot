const { Telegraf } = require('telegraf');
const { igdl } = require('ruhend-scraper'); // <-- use igdl (works for FB too)
const axios = require('axios');
const fs = require('fs');
const path = require('path');

const bot = new Telegraf('8383138227:AAHWgfsv9QswJB8d6pYku4FWIU2qyMysJLw');

// ✅ Validate URL
const isValidFacebookUrl = (url) => {
    return url.includes('facebook.com') || url.includes('fb.com') || url.includes('fb.watch');
};

bot.command('fb', async (ctx) => {
    try {
        const args = ctx.message.text.split(' ').slice(1);
        if (!args[0] || !isValidFacebookUrl(args[0])) {
            return ctx.reply('*Please provide a valid Facebook video URL*', { parse_mode: 'Markdown' });
        }

        await ctx.replyWithChatAction('upload_video');

        let res;
        try {
            res = await igdl(args[0]); // ✅ use igdl
        } catch (err) {
            console.error('Scraper error:', err);
            return ctx.reply('*Error getting video data from Facebook.*', { parse_mode: 'Markdown' });
        }

        if (!res.data || res.data.length === 0) {
            return ctx.reply('*No video found at this URL.*', { parse_mode: 'Markdown' });
        }

        // Pick best quality available
        let data = res.data.find(i => i.resolution === "720p (HD)") ||
                   res.data.find(i => i.resolution === "360p (SD)") ||
                   res.data[0];

        if (!data || !data.url) {
            return ctx.reply('*No downloadable video found.*', { parse_mode: 'Markdown' });
        }

        const caption = 'your idea';

        try {
            // Download video temporarily
            const tempFile = path.join(__dirname, `fb_${Date.now()}.mp4`);
            const response = await axios.get(data.url, { responseType: 'stream' });
            const writer = fs.createWriteStream(tempFile);
            response.data.pipe(writer);

            await new Promise((resolve, reject) => {
                writer.on('finish', resolve);
                writer.on('error', reject);
            });

            // Send to Telegram
            await ctx.replyWithVideo(
                { source: tempFile },
                { caption, supports_streaming: true }
            );

            // Cleanup
            fs.unlinkSync(tempFile);

        } catch (uploadErr) {
            console.error('Upload failed, fallback to link:', uploadErr);
            await ctx.reply(
                `*Failed to send through Telegram.*\n\n` +
                `*Direct Download Link:* [Click Here](${data.url})\n\n` +
                `_You can download it directly from the link above_`,
                { parse_mode: 'Markdown' }
            );
        }

    } catch (e) {
        console.error('Unexpected error:', e);
        ctx.reply('*An unexpected error occurred. Please try again later.*', { parse_mode: 'Markdown' });
    }
});

// Global error handler
bot.catch((err, ctx) => {
    console.error('Bot error:', err);
    ctx.reply('*Sorry, something went wrong. Please try again.*', { parse_mode: 'Markdown' });
});

bot.launch();

// Graceful shutdown
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
