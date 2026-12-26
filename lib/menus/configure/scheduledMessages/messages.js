// Imports the necessary libraries
import { select, input, checkbox } from '@inquirer/prompts';    // Prompts of the console
import { getSharedLocale, clearConsole, wait, getStatusText, getChannelText, selectChannel, askNumber, confirm } from '../../shared/utils.js';    // Shared functions of the menus
import { loadScheduledMessages } from 'helpbot/loaders';        // Loader of the scheduled messages

// Stores the types of channels where the scheduled messages can be sent
const channelTypes = [discord.ChannelType.GuildText, discord.ChannelType.GuildAnnouncement];

// Stores the limits of Discord for the scheduled messages
const limits = { content: 2000, authorName: 256, title: 256, description: 4096, fieldName: 256, fieldValue: 1024, fields: 25, footer: 2048, buttonLabel: 80, buttonsPerRow: 5, rows: 5 };

// Function to fill the placeholders of a translation that does not need the wildcards of the bot
const fill = (text, values) => text.replace(/{{(\w+)}}/g, (match, key) => values[key]);

// Function to get the translations of the scheduled messages menu
function getLocale() {

    // Returns the translations of the submenu
    return client.locale.lib.menus.configure.submenus.scheduledMessages.messagesMenu;
};

// Function to know if an embed has something to show
export function embedHasContent(embed) {

    // Returns whether it has an author, a title, a description, fields or other content
    return Boolean(embed && ((embed.author && embed.author.name) || embed.title || embed.description || (embed.fields && embed.fields.length > 0) || embed.image || embed.thumbnail || embed.footer));
};

// Function to get the scheduled messages
async function getMessages() {

    // Returns a copy of the scheduled messages
    return [...(await client.functions.db.getConfig('scheduledMessages.configuredMessages') || [])];
};

// Function to save the scheduled messages, and to reload them (so the changes are applied at once)
async function saveMessages(messages) {

    // Stores the scheduled messages
    await client.functions.db.setConfig('scheduledMessages.configuredMessages', messages);

    // Reloads the scheduled messages, if the module is enabled
    if (await client.functions.db.getConfig('system.modules.scheduledMessages')) await loadScheduledMessages();
};

// Function to get the rotation settings of a channel (whether its messages are sent by turns, and how many messages of members there must be between them)
async function getChannelSettings(channelId) {

    // Gets the rotation settings of all the channels
    const channels = await client.functions.db.getConfig('scheduledMessages.channels') || [];

    // Returns the ones of the channel, or the default ones
    return channels.find(settings => settings.channelId === channelId) || { channelId: channelId, rotation: false, messagesBetween: 10 };
};

// Function to save the rotation settings of a channel, and to reload the scheduled messages
async function saveChannelSettings(settings) {

    // Gets the rotation settings of the other channels
    const channels = (await client.functions.db.getConfig('scheduledMessages.channels') || []).filter(otherSettings => otherSettings.channelId !== settings.channelId);

    // Stores them with the ones of the channel
    await client.functions.db.setConfig('scheduledMessages.channels', [...channels, { channelId: settings.channelId, rotation: settings.rotation, messagesBetween: settings.messagesBetween }]);

    // Reloads the scheduled messages, if the module is enabled
    if (await client.functions.db.getConfig('system.modules.scheduledMessages')) await loadScheduledMessages();
};

// Function to get the text of the rotation of a channel
function getRotationText(settings) {

    // Returns the text of the rotation, or the disabled status
    return settings.rotation ? fill(getLocale().rotationEnabledText, { count: settings.messagesBetween }) : client.locale.status.disabled;
};

// Function to replace the line breaks written as "\n" in the console by real line breaks
const toText = value => value.replace(/\\n/g, '\n');

// Function to replace the real line breaks by "\n", to show them in the console
const toInput = value => (value || '').replace(/\n/g, '\\n');

// Function to ask for a text, that returns it (with its line breaks), an empty string to clear it, or the current one if nothing is changed
async function askText(message, currentValue, maxLength, { required = false, url = false } = {}) {

    // Stores the translations
    const locale = getLocale();

    // Asks for the text
    const value = (await input({
        message: `${message}${required ? '' : ` (${locale.prompts.emptyToClear})`}:`,
        default: toInput(currentValue) || undefined,
        validate: value => {

            // Replaces the line breaks of the text
            const text = toText(value.trim());

            // Rejects an empty text, if it is required
            if (required && text.length === 0) return getSharedLocale().emptyValue;

            // Rejects a text that is too long
            if (text.length > maxLength) return fill(locale.prompts.tooLong, { max: maxLength });

            // Rejects a text that is not a link, if it has to be one
            if (url && text.length > 0 && !/^https?:\/\/\S+$/.test(text)) return locale.prompts.invalidURL;

            // Accepts the text
            return true;
        }
    })).trim();

    // Returns the text with its line breaks
    return toText(value);
};

// Function to get the text of the days of the week of a message
function getWeekDaysText(weekDays) {

    // Stores the translations
    const locale = getLocale();

    // Returns that it is sent every day, if it has all the days
    if (weekDays.length === 7) return locale.everyDay;

    // Returns the short names of the days, in order
    return [1, 2, 3, 4, 5, 6, 7].filter(day => weekDays.includes(day)).map(day => locale.shortDays[day - 1]).join(' ');
};

// Function to get a short summary of the content of a message, to show it in the list
function getMessageSummary(message) {

    // Stores the translations
    const locale = getLocale();

    // Stores the text of the message, or the title of its embed
    const text = message.content || (embedHasContent(message.embed) ? `(${locale.embed}) ${message.embed.title || message.embed.description || message.embed.author?.name || ''}` : locale.empty);

    // Returns the text in a single line, truncated
    return client.functions.utils.truncate(text.replace(/\n/g, ' '), 50);
};

// Submenu to list, create and edit the scheduled messages
export default async function messagesMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current messages
        const messages = await getMessages();

        // Shows the explanation header
        console.log(`📅 ${locale.headerMessage}.\n`);

        // Generates the choices of the messages
        const choices = messages.map((message, index) => ({
            name: `${message.enabled ? '🟢' : '🔴'} ${getChannelText(message.channelId)} · ${client.functions.utils.formatDuration(message.interval)} · ${getMessageSummary(message)}`,
            value: index
        }));

        // Adds the choices to create a message and to return
        choices.push({ name: `➕ ${locale.choices.create}`, value: 'create' }, { name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const choice = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices,
            pageSize: Math.min(choices.length, 15)
        });

        // If the user wants to return, returns to the module menu
        if (choice === 'return') return;

        // If the user wants to create a message, asks for its channel, its interval and its text, and creates it disabled (so it is not sent until it is finished)
        if (choice === 'create') {

            // Asks for the channel
            const channelId = await selectChannel(channelTypes);

            // Goes back to the list if no channel was selected
            if (!channelId) continue;

            // Asks for the interval in minutes, and converts it to milliseconds
            const interval = await askNumber(locale.prompts.enterInterval, 1440, 5) * 60000;

            // Asks for the text
            const content = await askText(locale.prompts.enterContent, '', limits.content, { required: true });

            // Adds the message, disabled
            messages.push({ enabled: false, channelId: channelId, interval: interval, weekDays: [1, 2, 3, 4, 5, 6, 7], minimumMessagesSinceLast: 5, content: content, actionRows: [] });

            // Saves the messages
            await saveMessages(messages);

            // Shows the menu of the new message
            await messageMenu(messages.length - 1);

            // Goes back to the list
            continue;
        };

        // Otherwise, shows the menu of the chosen message
        await messageMenu(choice);
    };
};

// Submenu to configure a scheduled message
async function messageMenu(index) {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current messages
        const messages = await getMessages();

        // Stores the message
        const message = messages[index];

        // Shows the explanation header
        console.log(`📅 ${locale.messageHeader}.\n`);

        // Shows the status of the message
        console.log(`${locale.status}: ${getStatusText(message.enabled)}\n`);

        // Stores the amount of buttons
        const buttonsCount = (message.actionRows || []).reduce((count, row) => count + row.buttons.length, 0);

        // Stores the rotation settings of the channel
        const channelSettings = await getChannelSettings(message.channelId);

        // Shows the select menu
        const setting = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: [
                { name: message.enabled ? `🔴 ${locale.choices.disable}` : `🟢 ${locale.choices.enable}`, value: 'enabled' },
                { name: `#️⃣  ${locale.choices.channel}: ${getChannelText(message.channelId)}`, value: 'channel' },
                { name: `⏱️  ${locale.choices.interval}: ${client.functions.utils.formatDuration(message.interval)}`, value: 'interval' },
                { name: `📆 ${locale.choices.weekDays}: ${getWeekDaysText(message.weekDays)}`, value: 'weekDays' },
                { name: `🔄 ${locale.choices.rotation}: ${getRotationText(channelSettings)}`, value: 'rotation' },
                { name: `💬 ${locale.choices.minimumMessages}: ${channelSettings.rotation ? locale.replacedByRotation : message.minimumMessagesSinceLast}`, value: 'minimumMessages' },
                { name: `📝 ${locale.choices.content}: ${message.content ? client.functions.utils.truncate(message.content.replace(/\n/g, ' '), 40) : locale.empty}`, value: 'content' },
                { name: `🖼️  ${locale.choices.embed}: ${embedHasContent(message.embed) ? locale.configured : locale.empty}`, value: 'embed' },
                { name: `🔘 ${locale.choices.buttons} (${buttonsCount})`, value: 'buttons' },
                { name: `👁️  ${locale.choices.preview}`, value: 'preview' },
                { name: `🗑️  ${locale.choices.delete}`, value: 'delete' },
                { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
            ],
            pageSize: 12
        });

        // Depending on the chosen setting
        switch (setting) {

            // If the user wants to return, returns to the list of messages
            case 'return':

                // Returns to the list of messages
                return;

            // If the user wants to enable or disable the message
            case 'enabled':

                // Switches the status of the message
                message.enabled = !message.enabled;

                // Exits the switch
                break;

            // If the user wants to change the channel
            case 'channel': {

                // Asks for the channel
                const channelId = await selectChannel(channelTypes);

                // Changes the channel, if one was selected
                if (channelId) message.channelId = channelId;

                // Exits the switch
                break;
            };

            // If the user wants to change the interval (in minutes, at least 5)
            case 'interval':

                // Asks for the interval in minutes, and stores it in milliseconds
                message.interval = await askNumber(locale.prompts.enterInterval, Math.round(message.interval / 60000), 5) * 60000;

                // Exits the switch
                break;

            // If the user wants to change the days of the week (at least one)
            case 'weekDays':

                // Asks for the days of the week
                message.weekDays = await checkbox({
                    message: `${locale.prompts.selectWeekDays}:`,
                    choices: locale.days.map((day, dayIndex) => ({ name: day, value: dayIndex + 1, checked: message.weekDays.includes(dayIndex + 1) })),
                    validate: days => days.length > 0 ? true : locale.prompts.noWeekDays
                });

                // Exits the switch
                break;

            // If the user wants to change the minimum messages since the last delivery
            case 'minimumMessages':

                // Asks for the minimum of messages since the last one
                message.minimumMessagesSinceLast = await askNumber(locale.prompts.enterMinimumMessages, message.minimumMessagesSinceLast, 0, 100);

                // Exits the switch
                break;

            // If the user wants to change the text (which can only be cleared if the message has an embed)
            case 'content':

                // Asks for the text, which is required if the embed is empty
                message.content = await askText(locale.prompts.enterContent, message.content, limits.content, { required: !embedHasContent(message.embed) });

                // Exits the switch
                break;

            // If the user wants to configure the rotation of the channel, shows its menu (it saves the changes by itself)
            case 'rotation':

                // Shows the menu of the rotation of the channel
                await rotationMenu(message.channelId);

                // Shows the menu again
                continue;

            // If the user wants to configure the embed or the buttons, shows their menu (they save the changes by themselves)
            case 'embed':

                // Shows the menu of the embed
                await embedMenu(index);

                // Shows the menu again
                continue;
            case 'buttons':

                // Shows the menu of the buttons
                await buttonsMenu(index);

                // Shows the menu again
                continue;

            // If the user wants to see how the message will look
            case 'preview':

                // Shows a preview of the message
                await showPreview(message);

                // Shows the menu again
                continue;

            // If the user wants to delete the message, asks for confirmation and returns to the list
            case 'delete':

                // If the user confirms it
                if (await confirm(locale.prompts.confirmDelete)) {

                    // Deletes the message
                    await saveMessages(messages.filter((otherMessage, otherIndex) => otherIndex !== index));

                    // Returns to the list of messages
                    return;
                };

                // Shows the menu again
                continue;
        };

        // Saves the changes
        await saveMessages(messages);
    };
};

// Submenu to choose a channel with scheduled messages to configure its rotation (used by the module menu)
export async function rotationChannelsMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the channels that have scheduled messages
        const channelIds = [...new Set((await getMessages()).map(message => message.channelId))];

        // Shows the explanation header
        console.log(`🔄 ${locale.rotationChannelsHeader}.\n`);

        // Shows that the list is empty, if so
        if (channelIds.length === 0) console.log(`  ${getSharedLocale().emptyList}\n`);

        // Declares the choices
        const choices = [];

        // Adds a choice for each channel, with its rotation
        for (const channelId of channelIds) choices.push({ name: `${getChannelText(channelId)}: ${getRotationText(await getChannelSettings(channelId))}`, value: channelId });

        // Adds the choice to return
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const channelId = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, returns to the module menu
        if (channelId === 'return') return;

        // Shows the rotation menu of the channel
        await rotationMenu(channelId);
    };
};

// Submenu to configure the rotation of the scheduled messages of a channel
async function rotationMenu(channelId) {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the settings of the channel
        const settings = await getChannelSettings(channelId);

        // Shows the explanation header
        console.log(`🔄 ${fill(locale.rotationHeader, { channel: getChannelText(channelId) })}.\n`);

        // Shows the status of the rotation
        console.log(`${locale.status}: ${getStatusText(settings.rotation)}\n`);

        // Shows the select menu
        const setting = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: [
                { name: settings.rotation ? `🔴 ${locale.rotationChoices.disable}` : `🟢 ${locale.rotationChoices.enable}`, value: 'rotation' },
                { name: `💬 ${locale.rotationChoices.messagesBetween}: ${settings.messagesBetween}`, value: 'messagesBetween' },
                { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
            ]
        });

        // Returns to the list of channels, if the user wants to return
        if (setting === 'return') return;

        // Switches the rotation, if the user wants to
        if (setting === 'rotation') settings.rotation = !settings.rotation;
        else settings.messagesBetween = await askNumber(locale.prompts.enterMessagesBetween, settings.messagesBetween, 1, 100);

        // Saves the changes
        await saveChannelSettings(settings);
    };
};

// Submenu to configure the embed of a scheduled message
async function embedMenu(index) {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current messages
        const messages = await getMessages();

        // Stores the message
        const message = messages[index];

        // Stores its embed, or an empty one
        const embed = message.embed || {};

        // Makes sure the embed has an author
        embed.author = embed.author || {};

        // Makes sure the embed has fields
        embed.fields = embed.fields || [];

        // Shows the explanation header
        console.log(`🖼️  ${locale.embedHeader}.\n`);

        // Function to get the text of a value of the embed
        const valueText = value => value ? client.functions.utils.truncate(`${value}`.replace(/\n/g, ' '), 40) : locale.empty;

        // Shows the select menu
        const setting = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: [
                { name: `🎨 ${locale.embedChoices.color}: ${valueText(embed.color)}`, value: 'color' },
                { name: `👤 ${locale.embedChoices.authorName}: ${valueText(embed.author.name)}`, value: 'authorName' },
                { name: `🖼️  ${locale.embedChoices.authorIcon}: ${valueText(embed.author.iconURL)}`, value: 'authorIcon' },
                { name: `🔗 ${locale.embedChoices.authorURL}: ${valueText(embed.author.url)}`, value: 'authorURL' },
                { name: `🔤 ${locale.embedChoices.title}: ${valueText(embed.title)}`, value: 'title' },
                { name: `🔗 ${locale.embedChoices.url}: ${valueText(embed.url)}`, value: 'url' },
                { name: `📝 ${locale.embedChoices.description}: ${valueText(embed.description)}`, value: 'description' },
                { name: `📋 ${locale.embedChoices.fields} (${embed.fields.length})`, value: 'fields' },
                { name: `🖼️  ${locale.embedChoices.thumbnail}: ${valueText(embed.thumbnail)}`, value: 'thumbnail' },
                { name: `🌄 ${locale.embedChoices.image}: ${valueText(embed.image)}`, value: 'image' },
                { name: `🔻 ${locale.embedChoices.footer}: ${valueText(embed.footer)}`, value: 'footer' },
                { name: `🕒 ${locale.embedChoices.timestamp}: ${getStatusText(embed.timestamp)}`, value: 'timestamp' },
                { name: `🗑️  ${locale.embedChoices.clear}`, value: 'clear' },
                { name: `↩️  ${getSharedLocale().return}`, value: 'return' }
            ],
            pageSize: 14
        });

        // Stores the prompts of the texts of the embed, with their limits and whether they are links
        const texts = {
            authorName: [locale.prompts.enterAuthorName, limits.authorName], authorIcon: [locale.prompts.enterImageURL, 2048, true], authorURL: [locale.prompts.enterURL, 2048, true],
            title: [locale.prompts.enterTitle, limits.title], url: [locale.prompts.enterURL, 2048, true], description: [locale.prompts.enterDescription, limits.description],
            thumbnail: [locale.prompts.enterImageURL, 2048, true], image: [locale.prompts.enterImageURL, 2048, true], footer: [locale.prompts.enterFooter, limits.footer]
        };

        // Depending on the chosen setting
        switch (setting) {

            // If the user wants to return, returns to the menu of the message
            case 'return':

                // Returns to the menu of the message
                return;

            // If the user wants to change the color (a hexadecimal one, or nothing to use the default one of Discord)
            case 'color':

                // Asks for the color
                embed.color = (await input({
                    message: `${locale.prompts.enterColor} (${locale.prompts.emptyToClear}):`,
                    default: embed.color || undefined,
                    validate: value => value.trim().length === 0 || /^#[0-9a-fA-F]{6}$/.test(value.trim()) ? true : locale.prompts.invalidColor
                })).trim().toUpperCase();

                // Exits the switch
                break;

            // If the user wants to configure the fields, shows their menu (it saves the changes by itself)
            case 'fields':

                // Shows the menu of the fields
                await fieldsMenu(index);

                // Shows the menu again
                continue;

            // If the user wants to show or hide the date of the delivery
            case 'timestamp':

                // Switches the timestamp
                embed.timestamp = !embed.timestamp;

                // Exits the switch
                break;

            // If the user wants to clear the embed, asks for a confirmation (the message must keep a text if the embed is cleared)
            case 'clear':

                // If the message has no text
                if (!message.content) {

                    // Shows an error, as the message needs a text
                    console.log(`\n❌ ${locale.prompts.contentNeeded}.`);

                    // Waits 3 seconds
                    await wait(3);

                    // Shows the menu again
                    continue;
                };

                // Shows the menu again, if the user does not confirm
                if (!await confirm(locale.prompts.confirmClearEmbed)) continue;

                // Clears the embed
                message.embed = { author: {}, fields: [], timestamp: false };

                // Saves the messages
                await saveMessages(messages);

                // Shows the menu again
                continue;

            // If the user wants to change a text of the embed
            default: {

                // Stores the prompt, the maximum length and whether it has to be a link
                const [prompt, maxLength, url] = texts[setting];

                // Stores the current text
                const current = setting === 'authorName' ? embed.author.name : setting === 'authorIcon' ? embed.author.iconURL : setting === 'authorURL' ? embed.author.url : embed[setting];

                // Asks for the text
                const value = await askText(prompt, current, maxLength, { url: url });

                // Stores the text (the author has its own object)
                if (setting === 'authorName') embed.author.name = value;
                else if (setting === 'authorIcon') embed.author.iconURL = value;
                else if (setting === 'authorURL') embed.author.url = value;
                else embed[setting] = value;

                // If the embed was left empty and the message has no text, does not save it
                if (!message.content && !embedHasContent(embed)) {

                    // Shows an error, as the message needs a text
                    console.log(`\n❌ ${locale.prompts.contentNeeded}.`);

                    // Waits 3 seconds
                    await wait(3);

                    // Shows the menu again
                    continue;
                };
            };
        };

        // Stores the embed in the message
        message.embed = embed;

        // Saves the messages
        await saveMessages(messages);
    };
};

// Submenu to configure the fields of the embed of a scheduled message
async function fieldsMenu(index) {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current messages
        const messages = await getMessages();

        // Stores the message
        const message = messages[index];

        // Makes sure the message has an embed
        message.embed = message.embed || { author: {}, fields: [], timestamp: false };

        // Stores the fields of the embed
        const fields = message.embed.fields || [];

        // Shows the explanation header
        console.log(`📋 ${locale.fieldsHeader}.\n`);

        // Shows that the list is empty, if so
        if (fields.length === 0) console.log(`  ${getSharedLocale().emptyList}\n`);
        else console.log(fields.map(field => `  • ${client.functions.utils.truncate(field.name, 30)}: ${client.functions.utils.truncate(field.value.replace(/\n/g, ' '), 40)}${field.inline ? ` (${locale.inline})` : ''}`).join('\n') + '\n');

        // Declares the choices
        const choices = [];

        // Adds the choice to add a field, if there is room
        if (fields.length < limits.fields) choices.push({ name: `➕ ${locale.fieldChoices.add}`, value: 'add' });

        // Adds the choices to edit and remove a field, if there is any
        if (fields.length > 0) choices.push({ name: `✏️  ${locale.fieldChoices.edit}`, value: 'edit' }, { name: `➖ ${locale.fieldChoices.remove}`, value: 'remove' });

        // Adds the choice to return
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, returns to the menu of the embed
        if (action === 'return') return;

        // Points to a new field by default
        let fieldIndex = fields.length;

        // If the user wants to edit or remove a field
        if (action !== 'add') {

            // Asks for the field
            fieldIndex = await select({
                message: `${locale.prompts.selectField}:`,
                choices: [...fields.map((field, otherIndex) => ({ name: client.functions.utils.truncate(field.name, 60), value: otherIndex })), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
            });

            // Shows the menu again, if the user wants to return
            if (fieldIndex === 'return') continue;
        };

        // If the user wants to remove it, removes it
        if (action === 'remove') fields.splice(fieldIndex, 1);

        // If the user wants to add or edit it, asks for its name, its value and whether it is shown next to the others
        else {

            // Stores the current field, or an empty one
            const field = fields[fieldIndex] || {};

            // Stores the field with its new name, value and position
            fields[fieldIndex] = {
                name: await askText(locale.prompts.enterFieldName, field.name, limits.fieldName, { required: true }),
                value: await askText(locale.prompts.enterFieldValue, field.value, limits.fieldValue, { required: true }),
                inline: await confirm(locale.prompts.fieldInline)
            };
        };

        // Stores the fields in the embed
        message.embed.fields = fields;

        // If the embed was left empty and the message has no text
        if (!message.content && !embedHasContent(message.embed)) {

            // Shows an error, as the message needs a text
            console.log(`\n❌ ${locale.prompts.contentNeeded}.`);

            // Waits 3 seconds
            await wait(3);

            // Shows the menu again
            continue;
        };

        // Saves the messages
        await saveMessages(messages);
    };
};

// Submenu to configure the link buttons of a scheduled message
async function buttonsMenu(index) {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current messages
        const messages = await getMessages();

        // Stores the message
        const message = messages[index];

        // Stores the rows of buttons, without the empty ones
        const rows = (message.actionRows || []).filter(row => row.buttons && row.buttons.length > 0);

        // Shows the explanation header
        console.log(`🔘 ${locale.buttonsHeader}.\n`);

        // Shows that the list is empty, if so
        if (rows.length === 0) console.log(`  ${getSharedLocale().emptyList}\n`);
        else console.log(rows.map((row, rowIndex) => `  ${fill(locale.row, { number: rowIndex + 1 })}: ${row.buttons.map(button => `[${button.emoji ? `${button.emoji} ` : ''}${button.label}]`).join(' ')}`).join('\n') + '\n');

        // Stores all the buttons with their position
        const buttons = rows.flatMap((row, rowIndex) => row.buttons.map((button, buttonIndex) => ({ button, rowIndex, buttonIndex })));

        // Declares the choices
        const choices = [];

        // Adds the choice to add a button, if there is a row with room or a new row can be created
        if (rows.length < limits.rows || rows.some(row => row.buttons.length < limits.buttonsPerRow)) choices.push({ name: `➕ ${locale.buttonChoices.add}`, value: 'add' });

        // Adds the choices to edit and remove a button, if there is any
        if (buttons.length > 0) choices.push({ name: `✏️  ${locale.buttonChoices.edit}`, value: 'edit' }, { name: `➖ ${locale.buttonChoices.remove}`, value: 'remove' });

        // Adds the choice to return
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, returns to the menu of the message
        if (action === 'return') return;

        // Declares the button to edit or remove
        let target = null;

        // If the user wants to edit or remove a button
        if (action !== 'add') {

            // Asks for the button
            const chosen = await select({
                message: `${locale.prompts.selectButton}:`,
                choices: [...buttons.map((entry, entryIndex) => ({ name: `${fill(locale.row, { number: entry.rowIndex + 1 })} · ${entry.button.emoji ? `${entry.button.emoji} ` : ''}${entry.button.label}`, value: entryIndex })), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
            });

            // Shows the menu again, if the user wants to return
            if (chosen === 'return') continue;

            // Stores the chosen button
            target = buttons[chosen];
        };

        // If the user wants to remove it, removes it
        if (action === 'remove') rows[target.rowIndex].buttons.splice(target.buttonIndex, 1);

        // If the user wants to add or edit it, asks for its text, its emoji and its link
        else {

            // Stores the current values of the button, if it is edited
            const current = target ? target.button : {};

            // Asks for the text, the emoji and the link of the button
            const button = {
                label: await askText(locale.prompts.enterButtonLabel, current.label, limits.buttonLabel, { required: true }),
                emoji: await askText(locale.prompts.enterButtonEmoji, current.emoji, 2),
                url: await askText(locale.prompts.enterURL, current.url, 2048, { required: true, url: true })
            };

            // If it is edited, replaces it
            if (target) rows[target.rowIndex].buttons[target.buttonIndex] = button;

            // If it is added, asks for its row (one with room, or a new one)
            else {

                // Stores the rows with room
                const rowChoices = rows.map((row, rowIndex) => ({ row, rowIndex })).filter(entry => entry.row.buttons.length < limits.buttonsPerRow).map(entry => ({ name: fill(locale.row, { number: entry.rowIndex + 1 }), value: entry.rowIndex }));

                // Adds the choice of a new row, if one can be created
                if (rows.length < limits.rows) rowChoices.push({ name: locale.newRow, value: 'new' });

                // Asks for the row, unless there is only one choice
                const rowIndex = rowChoices.length === 1 ? rowChoices[0].value : await select({ message: `${locale.prompts.selectRow}:`, choices: rowChoices });

                // Adds the button to a new row, or to the chosen one
                if (rowIndex === 'new') rows.push({ buttons: [button] });
                else rows[rowIndex].buttons.push(button);
            };
        };

        // Stores the rows, without the ones left empty
        message.actionRows = rows.filter(row => row.buttons.length > 0);

        // Saves the messages
        await saveMessages(messages);
    };
};

// Function to show how a scheduled message will look (with its placeholders replaced), until the user presses a key
async function showPreview(message) {

    // Clears the console
    await clearConsole();

    // Stores the translations
    const locale = getLocale();

    // Function to replace the placeholders of a text
    const parse = async text => text ? await client.functions.utils.parseWildcards(text) : text;

    // Shows the explanation header
    console.log(`👁️  ${locale.previewHeader}.\n`);

    // Shows where and when it is sent
    console.log(`${getChannelText(message.channelId)} · ${client.functions.utils.formatDuration(message.interval)} · ${getWeekDaysText(message.weekDays)}\n`);

    // Shows the text
    if (message.content) console.log(`${await parse(message.content)}\n`);

    // Shows the embed, with a bar on its left
    if (embedHasContent(message.embed)) {

        // Stores the embed
        const embed = message.embed;

        // Declares the lines of the embed
        const lines = [];

        // Adds the author, if it has one
        if (embed.author && embed.author.name) lines.push(`👤 ${await parse(embed.author.name)}`);

        // Adds the title with its link, if it has one
        if (embed.title) lines.push(`${await parse(embed.title)}${embed.url ? ` (${embed.url})` : ''}`);

        // Adds the description, if it has one
        if (embed.description) lines.push(...(await parse(embed.description)).split('\n'));

        // Adds the fields
        for (const field of embed.fields || []) lines.push(`${await parse(field.name)}:`, ...(await parse(field.value)).split('\n').map(line => `  ${line}`));

        // Adds the thumbnail, if it has one
        if (embed.thumbnail) lines.push(`🖼️  ${embed.thumbnail}`);

        // Adds the image, if it has one
        if (embed.image) lines.push(`🌄 ${embed.image}`);

        // Adds the footer and the timestamp, if it has them
        if (embed.footer || embed.timestamp) lines.push(`${embed.footer ? await parse(embed.footer) : ''}${embed.footer && embed.timestamp ? ' · ' : ''}${embed.timestamp ? locale.sendDate : ''}`);

        // Shows the lines, with a bar on their left (thicker if the embed has a color)
        console.log(lines.map(line => `${embed.color ? '┃' : '│'} ${line}`).join('\n') + '\n');
    };

    // Shows the buttons, by rows
    for (const row of message.actionRows || []) if (row.buttons.length > 0) console.log(row.buttons.map(button => `[${button.emoji ? `${button.emoji} ` : ''}${button.label}]`).join(' '));

    // Waits until the user returns
    await select({ message: ' ', choices: [{ name: `↩️  ${getSharedLocale().return}`, value: 'return' }] });
};
