// Imports the necessary libraries
import { select } from '@inquirer/prompts';          // Prompts of the console
import { clearConsole } from './shared/utils.js';    // Shared functions of the menus
import fs from 'fs';                                 // File system

// Stores the name of the menu
const menuName = new URL(import.meta.url).pathname.split('/').pop().replace('.js', '');

// Exports a default function
export default async (beforeError) => {

    // Stores the translations of the bot (when the menu is shown, so a change of language is applied without restarting)
    const locale = client.locale.lib.menus[menuName];

    try {

        // Cleans the console and shows the logo
        await clearConsole();

        // Shows an error message if one occurred
        if (beforeError) console.log(`❌ ${locale.errorMessage}.\n`);

        // Shows the stack of the error, if not in production
        if (beforeError && process.env.NODE_ENV !== 'production') logger.error(`${beforeError.stack}\n`);

        // Reads the license file
        const licenseContent = fs.readFileSync('LICENSE.md', 'utf8');

        // Shows the license file content in the console
        console.log(licenseContent);

        // Shows the select menu
        global.currentPrompt = select({
            message: `${locale.promptMessage}:`,
            choices: [
                {
                    name: `↩️  ${locale.choices.return}`,
                    value: 'return'
                }
            ]
        });

        // When the user selects an option
        global.currentPrompt.then(async (result) => {

            // When the user selects an option
            switch (result) {

                // If the user wants to go back to the main menu
                case 'return':

                    // Shows the main menu
                    await client.functions.menus.main();

                    // Exits the switch
                    break;
            };

        // When an error occurs
        }).catch(async (error) => {

            // Runs this menu again, passing the error
            await client.functions.menus[menuName](error);
        });

    } catch (error) {

        // Logs an error message
        logger.error(`An error occurred while loading the menu: ${error.stack}`);

        // Goes back to the main menu with the error if this menu already failed to load, so it does not get stuck trying to load it again
        if (beforeError) await client.functions.menus.main(error);

        // Runs this menu again, passing the error
        else await client.functions.menus[menuName](error);
    };
};
