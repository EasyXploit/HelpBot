// Imports the necessary libraries
import { input } from '@inquirer/prompts';                              // Prompts of the console
import { getLocale, clearConsole, wait, drawMenu } from './utils.js';    // Functions of the main configuration submenus

// Submenu to set the time zone in which the dates are written and the repetitions are scheduled
async function timeZoneMenu() {

    // Clears the console
    await clearConsole();

    // Gets the current locale translations
    const currentLocale = getLocale();

    // Shows the time zone explanation header
    console.log(`🕒 ${currentLocale.prompts.timeZoneHeader}.\n`);

    // Gets the configured time zone from database
    const configured = await client.functions.db.getConfig('system.timeZone');

    // Stores the time zone of the system
    const systemTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    // Prints the current time zone (and whether it is the one of the system)
    console.log(`${currentLocale.prompts.currentTimeZone.replace('{{timeZone}}', configured || systemTimeZone)}${configured ? '' : ` (${currentLocale.prompts.systemTimeZone})`}\n`);

    // Asks for the new time zone (empty to use the one of the system), until a valid one is written
    const newTimeZone = (await input({
        message: `${currentLocale.prompts.enterTimeZone.replace('{{example}}', systemTimeZone)}:`,
        default: configured || '',
        validate: value => !value.trim() || client.functions.utils.dateTime.isValidTimeZone(value.trim()) || currentLocale.prompts.invalidTimeZone
    })).trim();

    // If the time zone changed
    if (newTimeZone !== (configured || '')) {

        // Updates the time zone in database
        await client.functions.db.setConfig('system.timeZone', newTimeZone);

        // Shows the success message
        console.log(`\n🟢 ${currentLocale.prompts.timeZoneSuccess.replace('{{timeZone}}', newTimeZone || systemTimeZone)}.`);

        // Waits 2 seconds
        await wait(2);
    };

    // Returns to main configuration menu
    await drawMenu();
};

// Exports the submenu
export default timeZoneMenu;
