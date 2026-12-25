// Imports the function to identify the errors that do not depend on the bot
import { getExternalReason } from './externalError.js';

// Function to manage errors in interactions
export default async (error, interaction) => {

    // Stores the translations
    const locale = client.locale.lib.managers.interactionError;

    // It is checked if the error is caused by the invocation of an non-existing interaction, or because DM's cannot be sent
    if (error.toString().includes('Cannot find module') || error.toString().includes('Cannot send messages to this user')) return;

    // Stores the names of the options used (inside the subcommands too), but not their values, which may contain personal data
    const optionNames = (interaction.options && interaction.options.data ? interaction.options.data : []).flatMap(option => option.options ? [option.name, ...option.options.map(subOption => `${option.name}.${subOption.name}`)] : [option.name]);

    // Stores the type of the interaction, the command and the component (only the first part of its ID, without the IDs it may contain)
    const tags = {
        interactionType: discord.InteractionType[interaction.type] || 'unknown',
        ...(interaction.commandName ? { command: interaction.commandName } : {}),
        ...(interaction.customId ? { component: interaction.customId.split(':')[0] } : {})
    };

    // Stores the reason if the error does not depend on the bot (like an outage of Discord)
    const externalReason = getExternalReason(error);

    // Manages as a warning the errors that do not depend on the bot
    if (externalReason) client.functions.managers.externalError(error, externalReason, 'An interaction found an error that does not depend on the bot', tags);

    else {

        // The error in console is shown
        logger.error(error.stack);

        // Sends the exception to the remote error handler, with the tags and the options used
        client.errorTracker.captureException(error, { tags: tags, ...(optionNames.length > 0 ? { contexts: { interaction: { options: optionNames } } } : {}) });
    };
    
    // Aborts if it is an autocompletion, as it cannot be answered with a message
    if (interaction.isAutocomplete()) return;

    // Stores if the interaction was made in a channel of the guild (and not in private messages)
    const inGuildChannel = interaction.inGuild() && interaction.channel;

    // Stores if the bot has permission to use external emojis on the interaction channel
    const missingExtEmojisPermissions = inGuildChannel ? await client.functions.utils.missingPermissions(interaction.channel, client.baseGuild.members.me, ['UseExternalEmojis']) : false;

    // Generates a notification embed
    const notificationEmbed = new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig('colors.error')}`)
        .setTitle(`${missingExtEmojisPermissions ? '❌' : client.customEmojis.redTick} ${locale.notificationEmbed.title} ...`)
        .setDescription(locale.notificationEmbed.description);

    try {

        // If the interaction was already answered, sends the embed as a private follow-up message
        if (interaction.replied) await interaction.followUp({ embeds: [notificationEmbed], flags: discord.MessageFlags.Ephemeral });

        // If the answer was deferred, replaces it with the embed (keeping its visibility)
        else if (interaction.deferred) await interaction.editReply({ content: null, embeds: [notificationEmbed], components: [] });

        // Otherwise, responds to the interaction with the embed
        else await interaction.reply({ embeds: [notificationEmbed], flags: discord.MessageFlags.Ephemeral });

    } catch (error) {

        // If the interaction could not be answered (for example, because it expired), and it was made in a channel of the guild
        if (inGuildChannel) {

            // Stores if the bot has the necessary permissions in the interaction channel
            const missingPermissions = await client.functions.utils.missingPermissions(interaction.channel, client.baseGuild.members.me, ['SendMessages', 'EmbedLinks']);

            // Sends the embed to the text channel, if there are permissions
            if (!missingPermissions) await interaction.channel.send({ embeds: [notificationEmbed] }).catch(() => null);
        };
    };
};
