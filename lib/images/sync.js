// Imports the places where the bot can put images
import { TARGETS } from './targets.js';

// Stores whether a synchronization is running, so two of them do not apply the same image at the same time
let running = null;

// Stores the images that Discord has not accepted yet for each place, as it limits how often they can be changed and makes the bot wait until it allows it
const waiting = {};

// Maximum time to wait for Discord to accept an image before leaving it pending (in milliseconds)
const APPLY_TIMEOUT = 15000;

// Function to store an image as applied to a place, and send a record of the change with the image
async function recordApplied(target, image, source) {

    // Stores the translations
    const locale = client.locale.lib.images;

    // Stores the image as applied
    await client.functions.db.setConfig(`images.${target}.appliedImageId`, image.imageId);

    // Clears the reason why it was pending
    await client.functions.db.setConfig(`images.${target}.pendingReason`, '');

    // Stores the name of the file of the image
    const fileName = `image.${image.contentType.split('/')[1] || 'png'}`;

    // Sends a record of the change, with the image
    await client.functions.managers.sendLog('imageChanged', 'embed', new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig('colors.logging')}`)
        .setTitle(`🖼️ ${locale.loggingEmbed.title}`)
        .addFields(
            { name: locale.loggingEmbed.target, value: locale.targets[target], inline: true },
            { name: locale.loggingEmbed.image, value: image.name, inline: true },
            { name: locale.loggingEmbed.source, value: locale.loggingEmbed.reasons[source], inline: true }
        )
        .setImage(`attachment://${fileName}`)
        .setTimestamp(), [new discord.AttachmentBuilder(image.data, { name: fileName })]);
};

// Function to put in each place the image that it has to use, if it is not already there (or again, for the places in "force")
export default async ({ targets = Object.keys(TARGETS), force = [] } = {}) => {

    // Waits for the synchronization in progress
    while (running) await running;

    // Makes this one
    running = (async () => {

        try {

            // Stores the settings
            const config = await client.functions.db.getConfig('images');

            // Stores the current moment
            const now = Date.now();

            // For each of the places
            for (const target of targets) {

                // Stores the settings of the place
                const targetConfig = config[target] || {};

                // Stores its properties
                const definition = TARGETS[target];

                // Deletes the image chosen by hand if it has reached its end
                if (targetConfig.manualImageId && targetConfig.manualUntilTimestamp && targetConfig.manualUntilTimestamp <= now) {

                    // Deletes the image chosen by hand
                    await client.functions.db.setConfig(`images.${target}.manualImageId`, '');

                    // Deletes its end
                    await client.functions.db.setConfig(`images.${target}.manualUntilTimestamp`, null);

                    // Forgets it in the stored settings
                    targetConfig.manualImageId = '';
                };

                // Stores the image that has to be used
                const wanted = client.functions.images.getWanted(targetConfig, now);

                // If there is none, omits the place
                if (!wanted.imageId) {

                    // Clears the reason why it was pending, if it had one
                    if (targetConfig.pendingReason) await client.functions.db.setConfig(`images.${target}.pendingReason`, '');

                    // Omits the place
                    continue;
                };

                // Omits the place if the image is already applied (unless it is forced)
                if (wanted.imageId === targetConfig.appliedImageId && !targetConfig.pendingReason && !force.includes(target)) continue;

                // Omits the place if Discord has not accepted this image yet (it is applied as soon as it allows it)
                if (waiting[target] === wanted.imageId) continue;

                // Looks for the image
                const image = await client.functions.db.getData('image', wanted.imageId);

                // Omits the place if it no longer exists
                if (!image) continue;

                // Declares why the image cannot be applied yet
                let pendingReason = '';

                // Stores why it cannot be applied yet, if the bot cannot manage the server, or the server does not have the level of boosts (or the Discovery) that it needs
                if (definition.scope === 'guild' && await client.functions.utils.missingPermissions(null, client.baseGuild.members.me, ['ManageGuild'])) pendingReason = 'missingPermissions';
                else if (definition.feature && !client.baseGuild.features.includes(definition.feature)) pendingReason = definition.feature === 'DISCOVERABLE' ? 'notDiscoverable' : 'missingBoost';

                // If it cannot be applied, records why (only once) and omits the place, so it is applied when it is possible
                if (pendingReason) {

                    // If the reason has changed
                    if (targetConfig.pendingReason !== pendingReason) {

                        // Stores the new reason
                        await client.functions.db.setConfig(`images.${target}.pendingReason`, pendingReason);

                        // Warns about it
                        logger.warn(`The image "${image.name}" could not be applied to ${target} yet (${pendingReason})`);
                    };

                    // Omits the place
                    continue;
                };

                // Applies the image (an animated one is uploaded even if the server cannot animate it yet, so it moves when it can)
                const applying = definition.apply(image.data);

                try {

                    // Waits for Discord to accept it, for a limited time (it makes the bot wait if the image has been changed too often)
                    const accepted = await Promise.race([applying.then(() => true), new Promise(resolve => setTimeout(() => resolve(false), APPLY_TIMEOUT))]);

                    // If Discord has not accepted it yet, leaves it pending and stores it as applied when it does, so the synchronization does not get stuck
                    if (!accepted) {

                        // Warns that Discord has not accepted it yet
                        logger.warn(`Discord has not accepted the image "${image.name}" for ${target} yet, probably because it has been changed too often, so it will be applied when it allows it`);

                        // Stores that it is waiting for Discord
                        await client.functions.db.setConfig(`images.${target}.pendingReason`, 'rateLimited');

                        // Stores that this image is being applied
                        waiting[target] = image.imageId;

                        // When Discord accepts it
                        applying.then(async () => {

                            // Forgets that it is being applied, if it is still the same image
                            if (waiting[target] === image.imageId) delete waiting[target];

                            // Stores it as applied
                            await recordApplied(target, image, wanted.source);

                            // Synchronizes the place again, in case the wanted image changed meanwhile
                            await client.functions.images.sync({ targets: [target] });
                        }).catch(async error => {

                            // Forgets that it is being applied, if it is still the same image
                            if (waiting[target] === image.imageId) delete waiting[target];

                            // Warns that it could not be applied
                            logger.warn(`The image "${image.name}" could not be applied to ${target}: ${error.message}`);

                            // Stores that there was an error
                            await client.functions.db.setConfig(`images.${target}.pendingReason`, 'error');
                        });

                        // Omits the place
                        continue;
                    };

                } catch (error) {

                    // Records the error
                    logger.warn(`The image "${image.name}" could not be applied to ${target}: ${error.message}`);

                    // Stores that there was an error
                    await client.functions.db.setConfig(`images.${target}.pendingReason`, 'error');

                    // Omits the place, so it is tried again later
                    continue;
                };

                // Stores the image as applied, and sends the record
                await recordApplied(target, image, wanted.source);
            };

        } catch (error) {

            // Sends an error message to the console
            logger.error(error.stack);

        } finally {

            // Marks the synchronization as finished
            running = null;
        };
    })();

    // Waits for it to finish
    await running;
};
