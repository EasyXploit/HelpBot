// Imports the necessary libraries
import { select, search } from '@inquirer/prompts';                     // Prompts of the console
import { getLocale, clearConsole, wait, drawMenu } from './utils.js';    // Functions of the main configuration submenus

// Function to get the name of a time zone with its current offset from UTC (like "Europe/Madrid (UTC+01:00)")
function getTimeZoneText(timeZone) {

    // Stores the current offset of the time zone (like "GMT+01:00", or "GMT" for UTC)
    const offset = new Intl.DateTimeFormat('en-US', { timeZone: timeZone, timeZoneName: 'longOffset' }).formatToParts(new Date()).find(part => part.type === 'timeZoneName').value;

    // Returns the name with the offset, written from UTC
    return `${timeZone} (${offset.replace('GMT', 'UTC')})`;
};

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

    // Prints the current time zone with its offset (and whether it is the one of the system)
    console.log(`${currentLocale.prompts.currentTimeZone.replace('{{timeZone}}', getTimeZoneText(configured || systemTimeZone))}${configured ? '' : ` (${currentLocale.prompts.systemTimeZone})`}\n`);

    // Asks what to do (the option to use the one of the system only if another one is configured)
    const action = await select({
        message: `${currentLocale.prompts.timeZoneAction}:`,
        choices: [
            { name: `🔍 ${currentLocale.prompts.chooseTimeZone}`, value: 'choose' },
            ...(configured ? [{ name: `🖥️  ${currentLocale.prompts.useSystemTimeZone.replace('{{timeZone}}', getTimeZoneText(systemTimeZone))}`, value: 'system' }] : []),
            { name: `↩️  ${currentLocale.choices.return}`, value: 'return' }
        ]
    });

    // Returns to the main configuration menu, if the user wants to
    if (action === 'return') return await drawMenu();

    // Stores the time zones that can be chosen (UTC and the ones of each region, like "Europe/Madrid")
    const timeZones = ['UTC', ...Intl.supportedValuesOf('timeZone').filter(timeZone => timeZone !== 'UTC')];

    // Stores the new time zone (empty to use the one of the system), asking for it while the user writes to filter the list
    const newTimeZone = action === 'system' ? '' : await search({
        message: `${currentLocale.prompts.searchTimeZone}:`,
        pageSize: 10,
        source: term => {

            // Stores the written text, in lower case and with spaces instead of underscores
            const filter = (term || '').trim().toLowerCase().replace(/_/g, ' ');

            // Returns the time zones whose name contains it, with their offsets
            return timeZones.filter(timeZone => timeZone.toLowerCase().replace(/_/g, ' ').includes(filter)).map(timeZone => ({ name: getTimeZoneText(timeZone), value: timeZone }));
        }
    });

    // If the time zone changed
    if (newTimeZone !== (configured || '')) {

        // Updates the time zone in database
        await client.functions.db.setConfig('system.timeZone', newTimeZone);

        // Shows the success message
        console.log(`\n🟢 ${currentLocale.prompts.timeZoneSuccess.replace('{{timeZone}}', getTimeZoneText(newTimeZone || systemTimeZone))}.`);

        // Waits 2 seconds
        await wait(2);
    };

    // Returns to main configuration menu
    await drawMenu();
};

// Exports the submenu
export default timeZoneMenu;
