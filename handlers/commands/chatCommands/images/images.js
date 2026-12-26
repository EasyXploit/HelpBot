// Imports the places where the bot can put images
import { TARGETS } from '../../../../lib/images/targets.js';

// Types of files accepted
const FILE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

// Maximum size of the files (the one that Discord accepts for these images)
const MAX_SIZE = 10 * 1024 * 1024;

// Maximum number of ranges of dates of each place
const MAX_SCHEDULES = 20;

// Function to know if a member can change the images of a place (the ones of the server and the ones of the bot have their own permission)
async function canManage(member, target, commandConfig) {

    // Stores the list of members and roles that can change the images of the place (the ones of the server and the ones of the bot have their own list)
    const list = TARGETS[target].scope === 'guild' ? commandConfig.manageGuildImages : commandConfig.manageBotImages;

    // Returns whether the member is the owner of the server, a bot manager or is in the list
    return await client.functions.utils.checkAuthorization(member, { guildOwner: true, botManagers: true, bypassIds: list });
};

// Function to turn a day written as "DD/MM" into "MM-DD", which returns the error instead if it is not written like that ("format") or the day does not exist ("nonexistent")
function parseDay(text) {

    // Looks for a day and a month separated by a slash, a hyphen or a dot
    const match = /^\s*(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*$/.exec(text || '');

    // Returns an error if it is not written like that
    if (!match) return { error: 'format' };

    // Stores the day and the month as numbers
    const day = parseInt(match[1]), month = parseInt(match[2]);

    // Creates a date with them, in a leap year so the 29th of February is accepted
    const date = new Date(2000, month - 1, day);

    // Returns an error if the date moved to another day, as the day does not exist
    if (date.getMonth() !== month - 1 || date.getDate() !== day) return { error: 'nonexistent' };

    // Returns the day as "MM-DD"
    return { day: `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` };
};

// Function to show a day stored as "MM-DD" as "DD/MM"
const showDay = day => `${day.slice(3)}/${day.slice(0, 2)}`;

// Function to know if an image is animated (a GIF, or a WebP with animation)
const isAnimated = (data, contentType) => contentType === 'image/gif' || (contentType === 'image/webp' && data.includes(Buffer.from('ANIM')));

// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // Stores the name of the chosen subcommand
        const subcommandName = interaction.options.getSubcommand();

        // Stores the key of the subcommand
        const subcommand = Object.keys(locale.appData.options).find(key => locale.appData.options[key].name.toLowerCase().replaceAll(' ', '_') === subcommandName);

        // Stores the names of the options of the subcommand
        const optionNames = Object.fromEntries(Object.entries(locale.appData.options[subcommand].options || {}).map(([key, value]) => [key, value.name.toLowerCase().replaceAll(' ', '_')]));

        // Stores the chosen place, if the subcommand has it
        const target = optionNames.target ? interaction.options.getString(optionNames.target) : null;

        // Stores the translations shared by the images
        const sharedLocale = client.locale.lib.images;

        // Functions to respond with an error or a confirmation (the response is already deferred)
        const respond = async (kind, text) => interaction.editReply({ embeds: [ await client.functions.utils.statusEmbed(kind, text, locale.statusTitles[subcommand][kind === 'error' ? 'failed' : 'done']) ] });

        // Responds privately, as some actions can take a moment
        await interaction.deferReply({ flags: discord.MessageFlags.Ephemeral });

        // Returns an error if the member cannot change the images of the chosen place
        if (target && !await canManage(interaction.member, target, commandConfig)) return await respond('error', `${locale.unauthorized}.`);

        // Function to look for an image of the chosen place by its ID (the one the autocompletion gives), or by its name if it was written by hand
        const findImage = async value => {

            // Returns nothing if no image was provided
            if (!value) return null;

            // Looks for the image by its ID
            const image = await client.functions.db.getData('image', value);

            // Returns it if it exists and belongs to the place
            if (image && image.target === target) return image;

            // Otherwise, looks for an image of the place with that name
            const imageByName = (await client.functions.images.listImages(target)).find(image => image.name.toLowerCase() === value.trim().toLowerCase());

            // Returns the image with that name, with its content, if it exists
            return imageByName ? await client.functions.db.getData('image', imageByName.imageId) : null;
        };

        // Function to apply the changes, and to get the text that explains what happened in the place
        const syncAndDescribe = async () => {

            // Applies the images of the place
            await client.functions.images.sync({ targets: [target] });

            // Stores the settings of the place after applying them
            const targetConfig = await client.functions.db.getConfig(`images.${target}`);

            // Returns the reason why the image is pending, if it is, or nothing otherwise
            return targetConfig.pendingReason ? `\n\n${await client.functions.utils.parseLocale(locale.pending, { reason: sharedLocale.pendingReasons[targetConfig.pendingReason] })}.` : '';
        };

        // Does the action of the chosen subcommand
        switch (subcommand) {

            // If an image has to be uploaded
            case 'upload': {

                // Stores the file
                const attachment = interaction.options.getAttachment(optionNames.file);

                // Stores the name, without spaces at the edges and with up to 32 characters
                const name = interaction.options.getString(optionNames.name).trim().slice(0, 32);

                // Returns an error if the file is not an image of an accepted type
                if (!FILE_TYPES.includes((attachment.contentType || '').split(';')[0])) return await respond('error', `${locale.invalidType}.`);

                // Returns an error if the file is too big
                if (attachment.size > MAX_SIZE) return await respond('error', `${locale.tooBig}.`);

                // Stores the images of the place
                const images = await client.functions.images.listImages(target);

                // Returns an error if there is already an image with that name in the place
                if (images.some(image => image.name.toLowerCase() === name.toLowerCase())) return await respond('error', `${locale.duplicatedName}.`);

                // Downloads the file (the links of the attachments expire, so the image is stored)
                const response = await fetch(attachment.url);

                // Returns an error if it could not be downloaded
                if (!response.ok) return await respond('error', `${locale.downloadFailed}.`);

                // Stores the content of the file
                const data = Buffer.from(await response.arrayBuffer());

                // Stores the type of the file, without its parameters
                const contentType = attachment.contentType.split(';')[0];

                // Stores whether the image is animated
                const animated = isAnimated(data, contentType);

                // Returns an error if the image is animated and the place does not accept animated images
                if (animated && !TARGETS[target].allowAnimated) return await respond('error', `${locale.notAnimated}.`);

                // Stores the image
                await client.functions.db.genData('image', { imageId: await client.functions.utils.generateSid(), target: target, name: name, contentType: contentType, data: data, animated: animated, uploadedById: interaction.user.id, uploadedTimestamp: Date.now() });

                // Stores the confirmation
                let text = `${await client.functions.utils.parseLocale(locale.uploaded, { name: name, target: sharedLocale.targets[target] })}.`;

                // Adds a warning if the server cannot animate the image yet
                if (animated && TARGETS[target].animatedFeature && !client.baseGuild.features.includes(TARGETS[target].animatedFeature)) text += `\n\n${locale.animatedLater}.`;

                // Responds with the confirmation
                return await respond('correct', text);
            };

            // If the default image has to be changed
            case 'default': {

                // Stores the chosen value ("none" deletes the default image)
                const value = interaction.options.getString(optionNames.image);

                // Looks for the chosen image
                const image = value === 'none' ? null : await findImage(value);

                // Returns an error if it does not exist
                if (value !== 'none' && !image) return await respond('error', `${locale.imageNotFound}.`);

                // Changes the default image of the place
                await client.functions.db.setConfig(`images.${target}.defaultImageId`, image ? image.imageId : '');

                // Applies the changes
                const extra = await syncAndDescribe();

                // Responds with the confirmation
                return await respond('correct', `${await client.functions.utils.parseLocale(image ? locale.defaultSet : locale.defaultCleared, { name: image ? image.name : '', target: sharedLocale.targets[target] })}.${extra}`);
            };

            // If a range of dates has to be added
            case 'schedule': {

                // Looks for the chosen image
                const image = await findImage(interaction.options.getString(optionNames.image));

                // Returns an error if it does not exist
                if (!image) return await respond('error', `${locale.imageNotFound}.`);

                // Creates an object to store the days
                const days = {};

                // Creates an array to store the errors of the days
                const dayErrors = [];

                // For each day of the range
                for (const key of ['start', 'end']) {

                    // Stores the value written
                    const value = interaction.options.getString(optionNames[key]);

                    // Reads the day from it
                    const parsed = parseDay(value);

                    // Stores an error that says what is wrong if it is not valid, or the day otherwise
                    if (parsed.error) dayErrors.push(`${await client.functions.utils.parseLocale(parsed.error === 'format' ? locale.invalidDayFormat : locale.nonexistentDay, { option: locale.appData.options.schedule.options[key].name, value: value })}.`);
                    else days[key] = parsed.day;
                };

                // Returns the errors, if there are any
                if (dayErrors.length > 0) return await respond('error', dayErrors.join('\n'));

                // Stores the first and the last day
                const { start, end } = days;

                // Stores the ranges of the place
                const schedules = await client.functions.db.getConfig(`images.${target}.schedules`) || [];

                // Returns an error if the place already has the maximum of ranges
                if (schedules.length >= MAX_SCHEDULES) return await respond('error', `${await client.functions.utils.parseLocale(locale.tooManySchedules, { max: MAX_SCHEDULES })}.`);

                // Adds the range
                schedules.push({ scheduleId: await client.functions.utils.generateSid(), imageId: image.imageId, start: start, end: end });

                // Saves the ranges
                await client.functions.db.setConfig(`images.${target}.schedules`, schedules);

                // Applies the changes
                const extra = await syncAndDescribe();

                // Responds with the confirmation
                return await respond('correct', `${await client.functions.utils.parseLocale(locale.scheduled, { name: image.name, start: showDay(start), end: showDay(end), target: sharedLocale.targets[target] })}.${extra}`);
            };

            // If a range of dates has to be deleted
            case 'unschedule': {

                // Stores the chosen range
                const scheduleId = interaction.options.getString(optionNames.schedule);

                // Stores the ranges of the place
                const schedules = await client.functions.db.getConfig(`images.${target}.schedules`) || [];

                // Returns an error if the chosen range does not exist
                if (!schedules.some(schedule => schedule.scheduleId === scheduleId)) return await respond('error', `${locale.scheduleNotFound}.`);

                // Saves the ranges without the chosen one
                await client.functions.db.setConfig(`images.${target}.schedules`, schedules.filter(schedule => schedule.scheduleId !== scheduleId));

                // Applies the changes
                const extra = await syncAndDescribe();

                // Responds with the confirmation
                return await respond('correct', `${locale.unscheduled}.${extra}`);
            };

            // If an image has to be used over the rest
            case 'activate': {

                // Looks for the chosen image
                const image = await findImage(interaction.options.getString(optionNames.image));

                // Returns an error if it does not exist
                if (!image) return await respond('error', `${locale.imageNotFound}.`);

                // Stores the days it is used
                const days = interaction.options.getInteger(optionNames.days);

                // Stores when it stops being used (never, until it is deactivated, if no days were provided)
                const until = days ? Date.now() + days * 86400000 : null;

                // Activates the image in the place
                await client.functions.db.setConfig(`images.${target}.manualImageId`, image.imageId);

                // Saves when it stops being used
                await client.functions.db.setConfig(`images.${target}.manualUntilTimestamp`, until);

                // Applies the changes
                const extra = await syncAndDescribe();

                // Stores the confirmation, with the day it ends if it has one
                const text = until ? await client.functions.utils.parseLocale(locale.activatedUntil, { name: image.name, target: sharedLocale.targets[target], until: `<t:${Math.round(until / 1000)}:f>` }) : await client.functions.utils.parseLocale(locale.activated, { name: image.name, target: sharedLocale.targets[target] });

                // Responds with the confirmation
                return await respond('correct', `${text}.${extra}`);
            };

            // If the image chosen by hand has to stop being used
            case 'deactivate': {

                // Returns an error if there is none
                if (!await client.functions.db.getConfig(`images.${target}.manualImageId`)) return await respond('error', `${locale.noneActivated}.`);

                // Deactivates the image chosen by hand
                await client.functions.db.setConfig(`images.${target}.manualImageId`, '');

                // Deletes when it stopped being used
                await client.functions.db.setConfig(`images.${target}.manualUntilTimestamp`, null);

                // Applies the changes
                const extra = await syncAndDescribe();

                // Responds with the confirmation
                return await respond('correct', `${await client.functions.utils.parseLocale(locale.deactivated, { target: sharedLocale.targets[target] })}.${extra}`);
            };

            // If an image has to be deleted
            case 'delete': {

                // Looks for the chosen image
                const image = await findImage(interaction.options.getString(optionNames.image));

                // Returns an error if it does not exist
                if (!image) return await respond('error', `${locale.imageNotFound}.`);

                // Stores the settings of the place
                const targetConfig = await client.functions.db.getConfig(`images.${target}`);

                // Removes the image as the default one, if it is
                if (targetConfig.defaultImageId === image.imageId) await client.functions.db.setConfig(`images.${target}.defaultImageId`, '');

                // If it is the image chosen by hand
                if (targetConfig.manualImageId === image.imageId) {

                    // Removes it as the image chosen by hand
                    await client.functions.db.setConfig(`images.${target}.manualImageId`, '');

                    // Deletes when it stopped being used
                    await client.functions.db.setConfig(`images.${target}.manualUntilTimestamp`, null);
                };

                // Removes the ranges of the image
                await client.functions.db.setConfig(`images.${target}.schedules`, (targetConfig.schedules || []).filter(schedule => schedule.imageId !== image.imageId));

                // Deletes the image
                await client.functions.db.delData('image', image.imageId);

                // Applies the changes (the image that is currently on the place stays there if nothing replaces it)
                const extra = await syncAndDescribe();

                // Responds with the confirmation
                return await respond('correct', `${await client.functions.utils.parseLocale(locale.deleted, { name: image.name })}.${extra}`);
            };

            // If the images have to be shown
            case 'list': {

                // Creates an array to store the places to show
                const targets = [];

                // Stores the chosen place, or all the ones that the member can change
                for (const key of target ? [target] : Object.keys(TARGETS)) if (await canManage(interaction.member, key, commandConfig)) targets.push(key);

                // Returns an error if the member cannot change any
                if (targets.length === 0) return await respond('error', `${locale.unauthorized}.`);

                // Stores the settings of the images
                const config = await client.functions.db.getConfig('images');

                // Stores the uploaded images
                const images = await client.functions.images.listImages();

                // Function to get the name of an image by its ID
                const nameOf = imageId => (images.find(image => image.imageId === imageId) || {}).name || locale.listEmbed.none;

                // Generates the embed of the list
                const embed = new discord.EmbedBuilder().setColor(`${await client.functions.db.getConfig('colors.primary')}`).setTitle(`🖼️ ${locale.listEmbed.title}`);

                // For each place to show
                for (const key of targets) {

                    // Stores the settings of the place
                    const targetConfig = config[key] || {};

                    // Stores the image that the place has to use, and why
                    const wanted = client.functions.images.getWanted(targetConfig);

                    // Creates an array to store the lines of the field
                    const lines = [];

                    // Adds the image in use and why
                    lines.push(`**${locale.listEmbed.current}:** ${wanted.imageId ? `${nameOf(wanted.imageId)} (${sharedLocale.sources[wanted.source]})` : locale.listEmbed.unchanged}`);

                    // Adds why it is pending, if it is
                    if (targetConfig.pendingReason) lines.push(`⏳ ${sharedLocale.pendingReasons[targetConfig.pendingReason]}`);

                    // Adds the image chosen by hand, if any, with when it ends
                    if (targetConfig.manualImageId) lines.push(`**${locale.listEmbed.manual}:** ${nameOf(targetConfig.manualImageId)}${targetConfig.manualUntilTimestamp ? ` (${locale.listEmbed.until} <t:${Math.round(targetConfig.manualUntilTimestamp / 1000)}:d>)` : ''}`);

                    // Adds the default image
                    lines.push(`**${locale.listEmbed.default}:** ${targetConfig.defaultImageId ? nameOf(targetConfig.defaultImageId) : locale.listEmbed.none}`);

                    // Adds the ranges of dates
                    for (const schedule of targetConfig.schedules || []) lines.push(`📅 ${showDay(schedule.start)} – ${showDay(schedule.end)}: ${nameOf(schedule.imageId)}`);

                    // Stores the names of the uploaded images, marking the animated ones
                    const uploaded = images.filter(image => image.target === key).map(image => `${image.name}${image.animated ? ` (${locale.animated})` : ''}`);

                    // Adds the uploaded images
                    lines.push(`**${locale.listEmbed.uploaded}:** ${uploaded.length > 0 ? uploaded.join(', ') : locale.listEmbed.none}`);

                    // Adds the field of the place to the embed
                    embed.addFields({ name: sharedLocale.targets[key], value: client.functions.utils.truncate(lines.join('\n'), 1024) });
                };

                // Sends the list
                return await interaction.editReply({ embeds: [embed] });
            };
        };

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};

// Exports the autocomplete function, which suggests the images and the ranges of dates of the chosen place
export async function autocomplete(interaction, command, locale) {

    try {

        // Stores the focused option
        const focused = interaction.options.getFocused(true);

        // Stores the name of the chosen subcommand
        const subcommandName = interaction.options.getSubcommand();

        // Stores the key of the subcommand
        const subcommand = Object.keys(locale.appData.options).find(key => locale.appData.options[key].name.toLowerCase().replaceAll(' ', '_') === subcommandName);

        // Stores the translations of the options of the subcommand
        const optionLocale = locale.appData.options[subcommand].options;

        // Stores the chosen place
        const target = interaction.options.getString(optionLocale.target.name.toLowerCase().replaceAll(' ', '_'));

        // Suggests nothing if there is no place yet, or if the member cannot change it
        if (!target || !TARGETS[target] || !await canManage(interaction.member, target, command.userConfig)) return await interaction.respond([]);

        // Stores what has been written, in lower case
        const written = focused.value.toLowerCase();

        // If the range of dates is being chosen, suggests the ranges of the place
        if (optionLocale.schedule && focused.name === optionLocale.schedule.name.toLowerCase().replaceAll(' ', '_')) {

            // Stores the images of the place
            const images = await client.functions.images.listImages(target);

            // Generates a suggestion for each range of the place, with its days and its image
            const schedules = (await client.functions.db.getConfig(`images.${target}.schedules`) || []).map(schedule => ({ name: `${showDay(schedule.start)} – ${showDay(schedule.end)}: ${(images.find(image => image.imageId === schedule.imageId) || {}).name || '?'}`, value: schedule.scheduleId }));

            // Suggests the ranges that contain what has been written
            return await interaction.respond(schedules.filter(choice => choice.name.toLowerCase().includes(written)).slice(0, 25));
        };

        // Generates a suggestion for each image of the place
        const choices = (await client.functions.images.listImages(target)).map(image => ({ name: client.functions.utils.truncate(`${image.name}${image.animated ? ` (${locale.animated})` : ''}`, 100), value: image.imageId }));

        // Adds the option to have no default image, when it is chosen
        if (subcommand === 'default') choices.unshift({ name: `— ${locale.noDefault} —`, value: 'none' });

        // Suggests the images that contain what has been written
        await interaction.respond(choices.filter(choice => choice.name.toLowerCase().includes(written)).slice(0, 25));
    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};

// Function to generate the option of the place, which is in every subcommand (a new object each time, as the loader of the commands changes it)
const targetOption = (required = true) => ({
    optionName: 'target',
    type: discord.ApplicationCommandOptionType.String,
    required: required,
    choices: Object.keys(TARGETS).map(key => ({ choiceName: key, value: key }))
});

// Function to generate the option of the image (a new object each time, as the loader of the commands changes it)
const imageOption = () => ({ optionName: 'image', type: discord.ApplicationCommandOptionType.String, required: true, autocomplete: true });

// Exports the configuration of the command
export let config = {
    type: 'global',
    neededBotPermissions: {
        guild: [],
        channel: ['UseExternalEmojis']
    },
    defaultMemberPermissions: new discord.PermissionsBitField('ManageGuild'),
    dmPermission: false,
    appData: {
        type: discord.ApplicationCommandType.ChatInput,
        options: [
            {
                optionName: 'upload',
                type: discord.ApplicationCommandOptionType.Subcommand,
                options: [
                    targetOption(),
                    { optionName: 'name', type: discord.ApplicationCommandOptionType.String, required: true, maxLength: 32 },
                    { optionName: 'file', type: discord.ApplicationCommandOptionType.Attachment, required: true }
                ]
            },
            {
                optionName: 'list',
                type: discord.ApplicationCommandOptionType.Subcommand,
                options: [targetOption(false)]
            },
            {
                optionName: 'default',
                type: discord.ApplicationCommandOptionType.Subcommand,
                options: [targetOption(), imageOption()]
            },
            {
                optionName: 'schedule',
                type: discord.ApplicationCommandOptionType.Subcommand,
                options: [
                    targetOption(),
                    imageOption(),
                    { optionName: 'start', type: discord.ApplicationCommandOptionType.String, required: true, maxLength: 5 },
                    { optionName: 'end', type: discord.ApplicationCommandOptionType.String, required: true, maxLength: 5 }
                ]
            },
            {
                optionName: 'unschedule',
                type: discord.ApplicationCommandOptionType.Subcommand,
                options: [targetOption(), { optionName: 'schedule', type: discord.ApplicationCommandOptionType.String, required: true, autocomplete: true }]
            },
            {
                optionName: 'activate',
                type: discord.ApplicationCommandOptionType.Subcommand,
                options: [
                    targetOption(),
                    imageOption(),
                    { optionName: 'days', type: discord.ApplicationCommandOptionType.Integer, required: false, minValue: 1, maxValue: 365 }
                ]
            },
            {
                optionName: 'deactivate',
                type: discord.ApplicationCommandOptionType.Subcommand,
                options: [targetOption()]
            },
            {
                optionName: 'delete',
                type: discord.ApplicationCommandOptionType.Subcommand,
                options: [targetOption(), imageOption()]
            }
        ]
    }
};
