// Imports the necessary libraries
import { select, input } from '@inquirer/prompts';                       // Prompts of the console
import { getLocale, clearConsole, wait, drawMenu } from './utils.js';    // Functions of the main configuration submenus

// Stores the format of the URLs of the streams that Discord accepts (of Twitch or YouTube)
const streamingURLFormat = /^https:\/\/(www\.)?(twitch\.tv|youtube\.com|youtu\.be)\/\S+$/;

// Function to ask for the URL of the stream and store it
async function askStreamingURL() {

    // Gets the current locale translations
    const currentLocale = getLocale();

    // Gets the current URL
    const currentURL = await client.functions.db.getConfig('presence.streamingURL') || '';

    // Asks for the URL (it can be left empty to remove it)
    const streamingURL = (await input({
        message: `${currentLocale.prompts.enterStreamingURL}:`,
        default: currentURL || undefined,
        validate: value => value.trim().length === 0 || streamingURLFormat.test(value.trim()) ? true : currentLocale.prompts.invalidStreamingURL
    })).trim();

    // Updates the URL in database
    await client.functions.db.setConfig('presence.streamingURL', streamingURL);
};

// Submenu to configure bot presence status
async function presenceMenu() {

    // Clears the console
    await clearConsole();

    // Gets the current locale translations
    const currentLocale = getLocale();

    // Shows presence explanation header
    console.log(`🎭 ${currentLocale.prompts.presenceHeader}.\n`);

    // Stores the current type of activity, as the URL of the stream can only be changed when it is "STREAMING"
    const presenceType = await client.functions.db.getConfig('presence.type');

    // Shows presence actions select menu
    const presenceAction = await select({
        message: `${currentLocale.prompts.presenceAction}:`,
        choices: [
            { name: currentLocale.prompts.changePresenceText, value: 'text' },
            { name: currentLocale.prompts.toggleMembersCount, value: 'membersCount' },
            { name: currentLocale.prompts.changePresenceStatus, value: 'status' },
            { name: currentLocale.prompts.changePresenceType, value: 'type' },
            ...(presenceType === 'STREAMING' ? [{ name: currentLocale.prompts.changeStreamingURL, value: 'streamingURL' }] : []),
            { name: `↩️  ${currentLocale.choices.return}`, value: 'return' }
        ]
    });

    // If user wants to return
    if (presenceAction === 'return') {

        // Returns to main configuration menu
        await drawMenu();

        // Returns to break execution
        return;
    };

    // If user wants to change presence text
    if (presenceAction === 'text') {

        // Prompts user for presence text
        const text = await input({
            message: `${currentLocale.prompts.enterPresenceText}:`
        });

        // Updates presence text in database
        await client.functions.db.setConfig('presence.showText', text);

        // Triggers bot presence updates
        await client.functions.managers.updatePresence();

        // Prints success message
        console.log(`\n🟢 ${currentLocale.prompts.presenceSuccess}`);

        // Waits 2 seconds
        await wait(2);

        // Runs presence configuration menu again
        await presenceMenu();

    // If user wants to toggle member count presence
    } else if (presenceAction === 'membersCount') {

        // Gets current member count presence status
        const current = await client.functions.db.getConfig('presence.membersCount');

        // Toggles member count presence in database
        await client.functions.db.setConfig('presence.membersCount', !current);

        // Triggers bot presence updates
        await client.functions.managers.updatePresence();

        // Prints success message
        console.log(`\n🟢 ${currentLocale.prompts.presenceSuccess}`);

        // Waits 2 seconds
        await wait(2);

        // Runs presence configuration menu again
        await presenceMenu();

    // If user wants to change presence online status
    } else if (presenceAction === 'status') {

        // Shows status selection menu
        const newStatus = await select({
            message: `${currentLocale.prompts.changePresenceStatus}:`,
            choices: [
                { name: `🟢 ${currentLocale.prompts.presenceStatuses.online}`, value: 'online' },
                { name: `🌙 ${currentLocale.prompts.presenceStatuses.idle}`, value: 'idle' },
                { name: `🔴 ${currentLocale.prompts.presenceStatuses.dnd}`, value: 'dnd' },
                { name: `⚫ ${currentLocale.prompts.presenceStatuses.offline}`, value: 'offline' }
            ]
        });

        // Updates presence status in database
        await client.functions.db.setConfig('presence.status', newStatus);

        // Triggers bot presence updates
        await client.functions.managers.updatePresence();

        // Prints success message
        console.log(`\n🟢 ${currentLocale.prompts.presenceSuccess}`);

        // Waits 2 seconds
        await wait(2);

        // Runs presence configuration menu again
        await presenceMenu();

    // If user wants to change presence activity type
    } else if (presenceAction === 'type') {

        // Shows activity type selection menu
        const newType = await select({
            message: `${currentLocale.prompts.changePresenceType}:`,
            choices: [
                { name: currentLocale.prompts.presenceTypes.PLAYING, value: 'PLAYING' },
                { name: currentLocale.prompts.presenceTypes.STREAMING, value: 'STREAMING' },
                { name: currentLocale.prompts.presenceTypes.LISTENING, value: 'LISTENING' },
                { name: currentLocale.prompts.presenceTypes.WATCHING, value: 'WATCHING' },
                { name: currentLocale.prompts.presenceTypes.CUSTOM, value: 'CUSTOM' },
                { name: currentLocale.prompts.presenceTypes.COMPETING, value: 'COMPETING' }
            ]
        });

        // Updates presence activity type in database
        await client.functions.db.setConfig('presence.type', newType);

        // If it is a stream, asks for its URL
        if (newType === 'STREAMING') await askStreamingURL();

        // Triggers bot presence updates
        await client.functions.managers.updatePresence();

        // Prints success message
        console.log(`\n🟢 ${currentLocale.prompts.presenceSuccess}`);

        // Waits 2 seconds
        await wait(2);

        // Runs presence configuration menu again
        await presenceMenu();

    // If user wants to change the URL of the stream
    } else if (presenceAction === 'streamingURL') {

        // Asks for the URL and stores it
        await askStreamingURL();

        // Triggers bot presence updates
        await client.functions.managers.updatePresence();

        // Prints success message
        console.log(`\n🟢 ${currentLocale.prompts.presenceSuccess}`);

        // Waits 2 seconds
        await wait(2);

        // Runs presence configuration menu again
        await presenceMenu();
    };
};

// Exports the submenu
export default presenceMenu;
