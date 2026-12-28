// Maximum length of a message that fits in a single line next to the emoji (without the Markdown symbols)
const MAX_SINGLE_LINE_LENGTH = 50;

// Emojis of each color of message
const EMOJIS = { error: 'redTick', secondaryError: 'redTick', correct: 'greenTick', secondaryCorrect: 'greenTick', warning: 'orangeTick', information: 'grayTick' };

// Function to generate the embed of a confirmation, an error, a warning or an information, which receives the name of the color, the message, the title related to the action and optionally the emoji (the one of the color by default)
// It shows the message next to the emoji if it fits in a single line, or under the title with the emoji otherwise, and separates its paragraphs with a blank line (but not the items of a list)
export default async (color, text, title, emoji) => {

    // Stores the emoji
    emoji = emoji ?? client.customEmojis[EMOJIS[color] || 'grayTick'];

    // Stores the lines of the message, without the empty ones
    const lines = `${text}`.split(/\n+/);

    // Joins them, separating the paragraphs with a blank line and keeping the consecutive items of a list (the lines that start with "•") together
    text = lines.map((line, index) => index === 0 ? line : `${line.startsWith('•') && lines[index - 1].startsWith('•') ? '\n' : '\n\n'}${line}`).join('');

    // Removes the period added after a text that already ends with a punctuation mark (like "Good luck!.")
    text = text.replace(/([!?…])\.$/, '$1');

    // Creates the embed with the color
    const embed = new discord.EmbedBuilder().setColor(`${await client.functions.db.getConfig(`colors.${color}`)}`);

    // Marks it with the name of its color, so the private confirmations can be recognized and deleted after a moment (without sending it to Discord)
    Object.defineProperty(embed, 'statusColor', { value: color, enumerable: false });

    // Shows the message next to the emoji if it has a single short line (or if there is no title)
    if (!title || (!text.includes('\n') && text.replace(/[*_~`|]/g, '').length <= MAX_SINGLE_LINE_LENGTH)) return embed.setDescription(`${emoji} ${text}`.trim());

    // Shows the title with the emoji, and the message in the description otherwise
    return embed.setTitle(`${emoji} ${title}`.trim()).setDescription(text);
};
