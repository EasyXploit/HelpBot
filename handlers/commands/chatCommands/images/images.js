// Imports the places where the bot can put images
import { TARGETS } from '../../../../lib/images/targets.js';

// Stores the types of files accepted, and the maximum size (the one that Discord accepts for these images)
const FILE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const MAX_SIZE = 10 * 1024 * 1024;
const MAX_SCHEDULES = 20;

// Function to know if a member can change the images of a place (the ones of the server and the ones of the bot have their own permission)
async function canManage(member, target, commandConfig) {
    const list = TARGETS[target].scope === 'guild' ? commandConfig.manageGuildImages : commandConfig.manageBotImages;
    return await client.functions.utils.checkAuthorization(member, { guildOwner: true, botManagers: true, bypassIds: list });
};

// Function to turn a day written as "DD/MM" into "MM-DD", which returns the error instead if it is not written like that ("format") or the day does not exist ("nonexistent")
function parseDay(text) {
    const match = /^\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*$/.exec(text || '');
    if (!match) return { error: 'format' };
    const day = parseInt(match[1]), month = parseInt(match[2]);
    const date = new Date(2000, month - 1, day);
    if (date.getMonth() !== month - 1 || date.getDate() !== day) return { error: 'nonexistent' };
    return { day: `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` };
};

// Function to show a day stored as "MM-DD" as "DD/MM"
const showDay = day => `${day.slice(3)}/${day.slice(0, 2)}`;

// Function to know if an image is animated (a GIF, or a WebP with animation)
const isAnimated = (data, contentType) => contentType === 'image/gif' || (contentType === 'image/webp' && data.includes(Buffer.from('ANIM')));

export async function run(interaction, commandConfig, locale) {

    try {

        // Stores the chosen subcommand, by its key, and the names of its options
        const subcommandName = interaction.options.getSubcommand();
        const subcommand = Object.keys(locale.appData.options).find(key => locale.appData.options[key].name.toLowerCase().replaceAll(' ', '_') === subcommandName);
        const optionNames = Object.fromEntries(Object.entries(locale.appData.options[subcommand].options || {}).map(([key, value]) => [key, value.name.toLowerCase().replaceAll(' ', '_')]));
        const target = optionNames.target ? interaction.options.getString(optionNames.target) : null;
        const sharedLocale = client.locale.lib.images;

        // Functions to respond with an error or a confirmation (the response is already deferred)
        const respond = async (kind, text) => interaction.editReply({ embeds: [ await client.functions.utils.statusEmbed(kind, text, locale.statusTitles[subcommand][kind === 'error' ? 'failed' : 'done']) ] });

        // Responds privately, as some actions can take a moment
        await interaction.deferReply({ flags: discord.MessageFlags.Ephemeral });

        // Returns an error if the member cannot change the images of the chosen place
        if (target && !await canManage(interaction.member, target, commandConfig)) return await respond('error', `${locale.unauthorized}.`);

        // Function to look for an image of the chosen place by its ID (the one the autocompletion gives), or by its name if it was written by hand
        const findImage = async value => {
            if (!value) return null;
            const image = await client.functions.db.getData('image', value);
            if (image && image.target === target) return image;
            const imageByName = (await client.functions.images.listImages(target)).find(image => image.name.toLowerCase() === value.trim().toLowerCase());
            return imageByName ? await client.functions.db.getData('image', imageByName.imageId) : null;
        };

        // Function to apply the changes, and to get the text that explains what happened in the place
        const syncAndDescribe = async () => {
            await client.functions.images.sync({ targets: [target] });
            const targetConfig = await client.functions.db.getConfig(`images.${target}`);
            return targetConfig.pendingReason ? `\n\n${await client.functions.utils.parseLocale(locale.pending, { reason: sharedLocale.pendingReasons[targetConfig.pendingReason] })}.` : '';
        };

        switch (subcommand) {

            // If an image has to be uploaded
            case 'upload': {

                // Stores the file and the name
                const attachment = interaction.options.getAttachment(optionNames.file);
                const name = interaction.options.getString(optionNames.name).trim().slice(0, 32);

                // Returns an error if the file is not an image of an accepted type, or if it is too big
                if (!FILE_TYPES.includes((attachment.contentType || '').split(';')[0])) return await respond('error', `${locale.invalidType}.`);
                if (attachment.size > MAX_SIZE) return await respond('error', `${locale.tooBig}.`);

                // Returns an error if there is already an image with that name in the place
                const images = await client.functions.images.listImages(target);
                if (images.some(image => image.name.toLowerCase() === name.toLowerCase())) return await respond('error', `${locale.duplicatedName}.`);

                // Downloads the file (the links of the attachments expire, so the image is stored)
                const response = await fetch(attachment.url);
                if (!response.ok) return await respond('error', `${locale.downloadFailed}.`);
                const data = Buffer.from(await response.arrayBuffer());
                const contentType = attachment.contentType.split(';')[0];
                const animated = isAnimated(data, contentType);

                // Returns an error if the image is animated and the place does not accept animated images
                if (animated && !TARGETS[target].allowAnimated) return await respond('error', `${locale.notAnimated}.`);

                // Stores the image
                await client.functions.db.genData('image', { imageId: await client.functions.utils.generateSid(), target: target, name: name, contentType: contentType, data: data, animated: animated, uploadedById: interaction.user.id, uploadedTimestamp: Date.now() });

                // Responds, warning if the server cannot animate it yet
                let text = `${await client.functions.utils.parseLocale(locale.uploaded, { name: name, target: sharedLocale.targets[target] })}.`;
                if (animated && TARGETS[target].animatedFeature && !client.baseGuild.features.includes(TARGETS[target].animatedFeature)) text += `\n\n${locale.animatedLater}.`;
                return await respond('correct', text);
            };

            // If the default image has to be changed
            case 'default': {

                // Stores the chosen image ("none" deletes the default one)
                const value = interaction.options.getString(optionNames.image);
                const image = value === 'none' ? null : await findImage(value);
                if (value !== 'none' && !image) return await respond('error', `${locale.imageNotFound}.`);

                // Changes it and applies the changes
                await client.functions.db.setConfig(`images.${target}.defaultImageId`, image ? image.imageId : '');
                const extra = await syncAndDescribe();
                return await respond('correct', `${await client.functions.utils.parseLocale(image ? locale.defaultSet : locale.defaultCleared, { name: image ? image.name : '', target: sharedLocale.targets[target] })}.${extra}`);
            };

            // If a range of dates has to be added
            case 'schedule': {

                // Stores the image, and returns an error if it does not exist
                const image = await findImage(interaction.options.getString(optionNames.image));
                if (!image) return await respond('error', `${locale.imageNotFound}.`);

                // Stores the days, and returns an error that says what is wrong in each one that is not valid
                const days = {};
                const dayErrors = [];
                for (const key of ['start', 'end']) {
                    const value = interaction.options.getString(optionNames[key]);
                    const parsed = parseDay(value);
                    if (parsed.error) dayErrors.push(`${await client.functions.utils.parseLocale(parsed.error === 'format' ? locale.invalidDayFormat : locale.nonexistentDay, { option: locale.appData.options.schedule.options[key].name, value: value })}.`);
                    else days[key] = parsed.day;
                };
                if (dayErrors.length > 0) return await respond('error', dayErrors.join('\n'));
                const { start, end } = days;

                // Returns an error if the place already has the maximum of ranges
                const schedules = await client.functions.db.getConfig(`images.${target}.schedules`) || [];
                if (schedules.length >= MAX_SCHEDULES) return await respond('error', `${await client.functions.utils.parseLocale(locale.tooManySchedules, { max: MAX_SCHEDULES })}.`);

                // Adds the range and applies the changes
                schedules.push({ scheduleId: await client.functions.utils.generateSid(), imageId: image.imageId, start: start, end: end });
                await client.functions.db.setConfig(`images.${target}.schedules`, schedules);
                const extra = await syncAndDescribe();
                return await respond('correct', `${await client.functions.utils.parseLocale(locale.scheduled, { name: image.name, start: showDay(start), end: showDay(end), target: sharedLocale.targets[target] })}.${extra}`);
            };

            // If a range of dates has to be deleted
            case 'unschedule': {

                // Deletes the chosen range, and returns an error if it does not exist
                const scheduleId = interaction.options.getString(optionNames.schedule);
                const schedules = await client.functions.db.getConfig(`images.${target}.schedules`) || [];
                if (!schedules.some(schedule => schedule.scheduleId === scheduleId)) return await respond('error', `${locale.scheduleNotFound}.`);
                await client.functions.db.setConfig(`images.${target}.schedules`, schedules.filter(schedule => schedule.scheduleId !== scheduleId));

                // Applies the changes
                const extra = await syncAndDescribe();
                return await respond('correct', `${locale.unscheduled}.${extra}`);
            };

            // If an image has to be used over the rest
            case 'activate': {

                // Stores the image and the days it is used (none, until it is deactivated)
                const image = await findImage(interaction.options.getString(optionNames.image));
                if (!image) return await respond('error', `${locale.imageNotFound}.`);
                const days = interaction.options.getInteger(optionNames.days);
                const until = days ? Date.now() + days * 86400000 : null;

                // Activates it and applies the changes
                await client.functions.db.setConfig(`images.${target}.manualImageId`, image.imageId);
                await client.functions.db.setConfig(`images.${target}.manualUntilTimestamp`, until);
                const extra = await syncAndDescribe();
                const text = until ? await client.functions.utils.parseLocale(locale.activatedUntil, { name: image.name, target: sharedLocale.targets[target], until: `<t:${Math.round(until / 1000)}:f>` }) : await client.functions.utils.parseLocale(locale.activated, { name: image.name, target: sharedLocale.targets[target] });
                return await respond('correct', `${text}.${extra}`);
            };

            // If the image chosen by hand has to stop being used
            case 'deactivate': {

                // Returns an error if there is none
                if (!await client.functions.db.getConfig(`images.${target}.manualImageId`)) return await respond('error', `${locale.noneActivated}.`);

                // Deactivates it and applies the changes
                await client.functions.db.setConfig(`images.${target}.manualImageId`, '');
                await client.functions.db.setConfig(`images.${target}.manualUntilTimestamp`, null);
                const extra = await syncAndDescribe();
                return await respond('correct', `${await client.functions.utils.parseLocale(locale.deactivated, { target: sharedLocale.targets[target] })}.${extra}`);
            };

            // If an image has to be deleted
            case 'delete': {

                // Stores the image, and returns an error if it does not exist
                const image = await findImage(interaction.options.getString(optionNames.image));
                if (!image) return await respond('error', `${locale.imageNotFound}.`);

                // Removes it from the default image, from the ranges and from the image chosen by hand
                const targetConfig = await client.functions.db.getConfig(`images.${target}`);
                if (targetConfig.defaultImageId === image.imageId) await client.functions.db.setConfig(`images.${target}.defaultImageId`, '');
                if (targetConfig.manualImageId === image.imageId) {
                    await client.functions.db.setConfig(`images.${target}.manualImageId`, '');
                    await client.functions.db.setConfig(`images.${target}.manualUntilTimestamp`, null);
                };
                await client.functions.db.setConfig(`images.${target}.schedules`, (targetConfig.schedules || []).filter(schedule => schedule.imageId !== image.imageId));

                // Deletes the image and applies the changes (the image that is currently on the place stays there if nothing replaces it)
                await client.functions.db.delData('image', image.imageId);
                const extra = await syncAndDescribe();
                return await respond('correct', `${await client.functions.utils.parseLocale(locale.deleted, { name: image.name })}.${extra}`);
            };

            // If the images have to be shown
            case 'list': {

                // Stores the places to show: the chosen one, or all the ones the member can change
                const targets = [];
                for (const key of target ? [target] : Object.keys(TARGETS)) if (await canManage(interaction.member, key, commandConfig)) targets.push(key);
                if (targets.length === 0) return await respond('error', `${locale.unauthorized}.`);

                // Stores the settings and the images, and a function to get the name of an image
                const config = await client.functions.db.getConfig('images');
                const images = await client.functions.images.listImages();
                const nameOf = imageId => (images.find(image => image.imageId === imageId) || {}).name || locale.listEmbed.none;

                // Generates a field for each place, with the image in use and why, the default one, the ranges and the uploaded images
                const embed = new discord.EmbedBuilder().setColor(`${await client.functions.db.getConfig('colors.primary')}`).setTitle(`🖼️ ${locale.listEmbed.title}`);
                for (const key of targets) {
                    const targetConfig = config[key] || {};
                    const wanted = client.functions.images.getWanted(targetConfig);
                    const lines = [];
                    lines.push(`**${locale.listEmbed.current}:** ${wanted.imageId ? `${nameOf(wanted.imageId)} (${sharedLocale.sources[wanted.source]})` : locale.listEmbed.unchanged}`);
                    if (targetConfig.pendingReason) lines.push(`⏳ ${sharedLocale.pendingReasons[targetConfig.pendingReason]}`);
                    if (targetConfig.manualImageId) lines.push(`**${locale.listEmbed.manual}:** ${nameOf(targetConfig.manualImageId)}${targetConfig.manualUntilTimestamp ? ` (${locale.listEmbed.until} <t:${Math.round(targetConfig.manualUntilTimestamp / 1000)}:d>)` : ''}`);
                    lines.push(`**${locale.listEmbed.default}:** ${targetConfig.defaultImageId ? nameOf(targetConfig.defaultImageId) : locale.listEmbed.none}`);
                    for (const schedule of targetConfig.schedules || []) lines.push(`📅 ${showDay(schedule.start)} – ${showDay(schedule.end)}: ${nameOf(schedule.imageId)}`);
                    const uploaded = images.filter(image => image.target === key).map(image => `${image.name}${image.animated ? ` (${locale.animated})` : ''}`);
                    lines.push(`**${locale.listEmbed.uploaded}:** ${uploaded.length > 0 ? uploaded.join(', ') : locale.listEmbed.none}`);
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

        // Stores the focused option and the chosen place, and suggests nothing if there is no place yet or the member cannot change it
        const focused = interaction.options.getFocused(true);
        const subcommandName = interaction.options.getSubcommand();
        const subcommand = Object.keys(locale.appData.options).find(key => locale.appData.options[key].name.toLowerCase().replaceAll(' ', '_') === subcommandName);
        const optionLocale = locale.appData.options[subcommand].options;
        const target = interaction.options.getString(optionLocale.target.name.toLowerCase().replaceAll(' ', '_'));
        if (!target || !TARGETS[target] || !await canManage(interaction.member, target, command.userConfig)) return await interaction.respond([]);
        const written = focused.value.toLowerCase();

        // If the range of dates is being chosen, suggests the ranges of the place
        if (optionLocale.schedule && focused.name === optionLocale.schedule.name.toLowerCase().replaceAll(' ', '_')) {
            const images = await client.functions.images.listImages(target);
            const schedules = (await client.functions.db.getConfig(`images.${target}.schedules`) || []).map(schedule => ({ name: `${showDay(schedule.start)} – ${showDay(schedule.end)}: ${(images.find(image => image.imageId === schedule.imageId) || {}).name || '?'}`, value: schedule.scheduleId }));
            return await interaction.respond(schedules.filter(choice => choice.name.toLowerCase().includes(written)).slice(0, 25));
        };

        // Suggests the images of the place (and the option to have no default image, when it is chosen)
        const choices = (await client.functions.images.listImages(target)).map(image => ({ name: client.functions.utils.truncate(`${image.name}${image.animated ? ` (${locale.animated})` : ''}`, 100), value: image.imageId }));
        if (subcommand === 'default') choices.unshift({ name: `— ${locale.noDefault} —`, value: 'none' });
        await interaction.respond(choices.filter(choice => choice.name.toLowerCase().includes(written)).slice(0, 25));
    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};

// Functions to generate the option of the place, which is in every subcommand, and the one of the image (new objects each time, as the loader of the commands changes them)
const targetOption = (required = true) => ({
    optionName: 'target',
    type: discord.ApplicationCommandOptionType.String,
    required: required,
    choices: Object.keys(TARGETS).map(key => ({ choiceName: key, value: key }))
});
const imageOption = () => ({ optionName: 'image', type: discord.ApplicationCommandOptionType.String, required: true, autocomplete: true });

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
