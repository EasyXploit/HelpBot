// Imports the necessary libraries
import { password } from '@inquirer/prompts';                            // Prompts of the console
import { getLocale, clearConsole, wait, drawMenu } from './utils.js';    // Functions of the main configuration submenus
import { confirm } from '../../shared/utils.js';                         // Shared functions of the menus

// Submenu to change the token of Discord stored in the database
async function discordTokenMenu() {

    // Clears the console
    await clearConsole();

    // Gets the current locale translations
    const currentLocale = getLocale();

    // Shows the explanation header
    console.log(`🔑 ${currentLocale.prompts.discordTokenHeader}.\n`);

    // If the token is set by the "DISCORD_TOKEN" environment variable, which takes precedence over the database
    if (process.env.DISCORD_TOKEN && process.env.DISCORD_TOKEN.length > 0) {

        // Shows a message indicating that it can only be changed there
        console.log(`🔒 ${currentLocale.prompts.tokenSetByEnvironment}.`);

        // Waits 4 seconds
        await wait(4);

        // Returns to the main configuration menu
        return await drawMenu();
    };

    // Shows the bot that is currently connected
    console.log(`${currentLocale.prompts.currentBot}: ${client.user.tag}\n`);

    // Asks for the new token (hiding it), validating its format, or nothing to cancel
    const discordToken = (await password({
        message: `${currentLocale.prompts.enterNewToken} (${currentLocale.prompts.emptyToCancel}):`,
        mask: true,
        validate: value => value.trim().length === 0 || /[\w-]{24}\.[\w-]{6}\.[\w-]{27}/.test(value.trim()) || `${currentLocale.prompts.invalidToken}.`
    })).trim();

    // Returns to the main configuration menu if nothing was entered
    if (discordToken.length === 0) return await drawMenu();

    // Shows that the token is being checked
    console.log(`\n⏳ ${currentLocale.prompts.checkingToken}...`);

    // Declares the bot the token belongs to
    let tokenBot;
    try {

        // Asks Discord for the bot the token belongs to
        tokenBot = await new discord.REST().setToken(discordToken).get(discord.Routes.user());
    } catch (error) {

        // Shows that Discord rejected the token, so it is not changed
        console.log(`\n❌ ${currentLocale.prompts.tokenRejected}.`);

        // Waits 4 seconds
        await wait(4);

        // Returns to the main configuration menu
        return await drawMenu();
    };

    // If it belongs to another bot, asks for confirmation (as the bot would connect as another account)
    if (tokenBot.id !== client.user.id && !await confirm(await client.functions.utils.parseLocale(currentLocale.prompts.confirmOtherBot, { bot: tokenBot.username, current: client.user.username }))) return await drawMenu();

    // Stores the new token in the database
    await client.functions.db.setConfig('system.discordToken', discordToken);

    // Shows a success message, as the token is used the next time the bot starts
    console.log(`\n🟢 ${await client.functions.utils.parseLocale(currentLocale.prompts.tokenSuccess, { bot: tokenBot.username })}.`);

    // Waits 5 seconds
    await wait(5);

    // Returns to the main configuration menu
    await drawMenu();
};

// Exports the submenu
export default discordTokenMenu;
