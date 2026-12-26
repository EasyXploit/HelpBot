// Imports the necessary libraries
import { select } from '@inquirer/prompts';    // Prompts of the console
import { getSharedLocale, clearConsole, askNumber, confirm } from '../../shared/utils.js';    // Shared functions of the menus

// Stores the actions that the rules can apply
const actionTypes = ['timeout', 'kick', 'tempban', 'ban'];

// Stores the actions that need a duration
const actionsWithDuration = ['timeout', 'tempban'];

// Stores the longest timeout that Discord allows, in minutes (28 days minus a minute)
const maxTimeoutMinutes = 40319;

// Function to get the translations of the rules menu
function getLocale() {

    // Returns the translations of the submenu
    return client.locale.lib.menus.configure.submenus.moderation.rulesMenu;
};

// Function to get the text of a rule (like "3 warnings in 1d → Time out for 1h")
async function getRuleText(rule) {

    // Stores the translations
    const locale = getLocale();

    // Stores the text of the condition of the rule
    const condition = await client.functions.utils.parseLocale(locale.ruleCondition, { quantity: rule.quantity, time: client.functions.utils.formatDuration(rule.age) });

    // Stores the text of the action, with its duration if it has one
    const action = actionsWithDuration.includes(rule.action)
        ? await client.functions.utils.parseLocale(locale.actionsWithDuration[rule.action], { duration: client.functions.utils.formatDuration(rule.duration) })
        : locale.actions[rule.action];

    // Returns the text of the rule
    return `${condition} → ${action}`;
};

// Function to get the rules sorted as the bot checks them (the ones with more warnings first), without the internal fields of the database
async function getRules() {

    // Gets the rules from the database
    const rules = await client.functions.db.getConfig('moderation.automodRules') || [];

    // Returns them sorted by warnings, without the internal fields of the database
    return rules.map(rule => ({ action: rule.action, quantity: rule.quantity, age: rule.age, ...(actionsWithDuration.includes(rule.action) ? { duration: rule.duration } : {}) })).sort((a, b) => b.quantity - a.quantity);
};

// Submenu to configure the sanction rules of the automatic moderation
export default async function rulesMenu() {

    // Loops while the user does not return
    while (true) {

        // Clears the console
        await clearConsole();

        // Stores the translations
        const locale = getLocale();

        // Stores the current rules
        const rules = await getRules();

        // Shows the explanation header
        console.log(`📏 ${locale.headerMessage}.\n`);

        // Shows that the list is empty, if so
        if (rules.length === 0) console.log(`  ${getSharedLocale().emptyList}\n`);
        else {

            // Shows each rule
            for (const rule of rules) console.log(`  • ${await getRuleText(rule)}`);

            // Leaves a blank line
            console.log();
        };

        // Stores the choice to add a rule
        const choices = [{ name: `➕ ${locale.choices.add}`, value: 'add' }];

        // Adds the choices to edit and remove a rule, if there is any
        if (rules.length > 0) choices.push({ name: `✏️  ${locale.choices.edit}`, value: 'edit' }, { name: `➖ ${locale.choices.remove}`, value: 'remove' });

        // Adds the choice to return
        choices.push({ name: `↩️  ${getSharedLocale().return}`, value: 'return' });

        // Shows the select menu
        const action = await select({
            message: `${getSharedLocale().promptMessage}:`,
            choices: choices
        });

        // If the user wants to return, returns to the moderation menu
        if (action === 'return') {

            // Imports the moderation menu
            const moderationMenu = await import('../moderation.js');

            // Returns to the moderation menu
            return await moderationMenu.default();
        };

        // If the user wants to add a rule, asks for it and adds it if it was completed
        if (action === 'add') {

            // Asks for the new rule
            const rule = await askRule();

            // Adds it, if it was completed
            if (rule) await client.functions.db.setConfig('moderation.automodRules', [...rules, rule]);

            // Shows the menu again
            continue;
        };

        // Declares the choices of the current rules
        const ruleChoices = [];

        // Adds a choice for each rule
        for (const [index, rule] of rules.entries()) ruleChoices.push({ name: await getRuleText(rule), value: index });

        // Asks for the rule to edit or remove
        const index = await select({
            message: `${action === 'edit' ? locale.prompts.selectRuleToEdit : locale.prompts.selectRuleToRemove}:`,
            choices: [...ruleChoices, { name: `↩️  ${getSharedLocale().return}`, value: 'return' }]
        });

        // Shows the menu again if the user wants to return
        if (index === 'return') continue;

        // If the user wants to edit it, asks for it again with its current values, and replaces it if it was completed
        if (action === 'edit') {

            // Asks for the rule again, with its current values
            const rule = await askRule(rules[index]);

            // Replaces it, if it was completed
            if (rule) await client.functions.db.setConfig('moderation.automodRules', rules.map((otherRule, otherIndex) => otherIndex === index ? rule : otherRule));

        // If the user wants to remove it, asks for confirmation and removes it
        } else if (await confirm(`${await client.functions.utils.parseLocale(locale.prompts.confirmRemove, { rule: await getRuleText(rules[index]) })}`)) {

            // Removes the rule
            await client.functions.db.setConfig('moderation.automodRules', rules.filter((otherRule, otherIndex) => otherIndex !== index));
        };
    };
};

// Function to ask for the settings of a rule (with the ones of an existing rule as default values), that returns the rule, or null if the user returns
async function askRule(currentRule = {}) {

    // Stores the translations
    const locale = getLocale();

    // Asks for the action
    const action = await select({
        message: `${locale.prompts.selectAction}:`,
        choices: [...actionTypes.map(actionType => ({ name: locale.actions[actionType], value: actionType })), { name: `↩️  ${getSharedLocale().return}`, value: 'return' }],
        default: currentRule.action
    });

    // Aborts if the user wants to return
    if (action === 'return') return null;

    // Asks for the amount of warnings
    const quantity = await askNumber(locale.prompts.enterQuantity, currentRule.quantity, 1, 100);

    // Asks for the period in which they are counted
    const age = await askNumber(locale.prompts.enterAge, currentRule.age ? Math.round(currentRule.age / 60000) : undefined, 1) * 60000;

    // Stores the rule
    const rule = { action: action, quantity: quantity, age: age };

    // Asks for the duration of the timeout, if it is the action (the timeouts of Discord can not be longer than 28 days)
    if (action === 'timeout') rule.duration = await askNumber(locale.prompts.enterTimeoutDuration, currentRule.duration ? Math.min(Math.round(currentRule.duration / 60000), maxTimeoutMinutes) : undefined, 1, maxTimeoutMinutes) * 60000;

    // Asks for the duration of the ban, if it is a temporary ban
    if (action === 'tempban') rule.duration = await askNumber(locale.prompts.enterBanDuration, currentRule.duration ? Math.round(currentRule.duration / 60000) : undefined, 1) * 60000;

    // Returns the rule
    return rule;
};

// Function to get the text that shows how many rules there are (used by the moderation menu)
export async function getRulesSummary() {

    // Returns the amount of rules
    return (await getRules()).length.toString();
};
