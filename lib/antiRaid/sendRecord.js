// Function to send the records of the incidents to the records channel ("raidDetected", "raidEnded", "lockdownStarted" or "lockdownEnded")
export default async (recordType, incident) => {

    // Stores the translations of the record
    const locale = client.locale.lib.antiRaid.records[recordType];

    // Stores the text of the measures
    const measures = await client.functions.antiRaid.describeMeasures(incident);

    // Stores a link to the message of the incident, if it has one
    const cardLink = incident.card && incident.card.messageId ? `https://discord.com/channels/${client.baseGuild.id}/${incident.card.channelId}/${incident.card.messageId}` : null;

    // Generates the embed of the record
    const embed = new discord.EmbedBuilder().setTimestamp();

    // Depending on the record
    switch (recordType) {

        // If a wave of accounts was detected, shows how many accounts joined, how many are usual, and the measures applied
        case 'raidDetected': {

            // Stores the settings of the system
            const config = await client.functions.db.getConfig('moderation.antiRaid');

            // Sets the color, the author and the fields
            embed.setColor(`${await client.functions.db.getConfig('colors.error')}`)
                .setAuthor({ name: locale.author, iconURL: client.baseGuild.iconURL() })
                .addFields(
                    { name: locale.joins, value: await client.functions.utils.parseLocale(locale.joinsValue, { count: incident.waveJoins, seconds: config.windowSeconds }), inline: true },
                    { name: locale.measures, value: measures, inline: false }
                );

            // Exits the switch
            break;
        };

        // If the wave ended, shows how long it lasted, how many accounts joined and how many were removed
        case 'raidEnded': {

            // Counts the banned accounts
            const banned = incident.removals.filter(removal => removal.action === 'ban').reduce((total, removal) => total + removal.count, 0);

            // Counts the kicked accounts
            const kicked = incident.removals.filter(removal => removal.action === 'kick').reduce((total, removal) => total + removal.count, 0);

            // Sets the color, the author and the fields
            embed.setColor(`${await client.functions.db.getConfig('colors.correct')}`)
                .setAuthor({ name: locale.author, iconURL: client.baseGuild.iconURL() })
                .addFields(
                    { name: locale.duration, value: client.functions.utils.formatDuration(incident.endedTimestamp - incident.startedTimestamp), inline: true },
                    { name: locale.accounts, value: incident.members.length.toString(), inline: true },
                    { name: locale.removed, value: await client.functions.utils.parseLocale(locale.removedValue, { banned: banned, kicked: kicked }), inline: true }
                );

            // Exits the switch
            break;
        };

        // If a lockdown started, shows who started it, the reason, when it ends and the measures applied
        case 'lockdownStarted': {

            // Fetches the moderator who started it
            const moderator = await client.users.fetch(incident.startedById).catch(() => null);

            // Sets the color, the author and the fields
            embed.setColor(`${await client.functions.db.getConfig('colors.warning')}`)
                .setAuthor({ name: await client.functions.utils.parseLocale(locale.author, { memberTag: moderator ? moderator.tag : incident.startedById }), iconURL: moderator ? moderator.displayAvatarURL() : undefined })
                .addFields(
                    { name: locale.reason, value: incident.reason || locale.undefinedReason, inline: true },
                    { name: locale.ends, value: `<t:${Math.round(incident.endsTimestamp / 1000)}:R>`, inline: true },
                    { name: locale.measures, value: measures, inline: false }
                );

            // Exits the switch
            break;
        };

        // If a lockdown ended, shows who ended it
        case 'lockdownEnded': {

            // Fetches the moderator who ended it
            const moderator = await client.users.fetch(incident.endedById).catch(() => null);

            // Sets the color, the author and the fields
            embed.setColor(`${await client.functions.db.getConfig('colors.correct')}`)
                .setAuthor({ name: locale.author, iconURL: client.baseGuild.iconURL() })
                .addFields(
                    { name: locale.endedBy, value: incident.endedById === client.user.id ? locale.automatically : (moderator ? moderator.tag : incident.endedById), inline: true },
                    { name: locale.duration, value: client.functions.utils.formatDuration(incident.endedTimestamp - incident.startedTimestamp), inline: true }
                );

            // Exits the switch
            break;
        };
    };

    // Adds the link to the message of the incident, if it has one
    if (cardLink) embed.addFields({ name: locale.manage, value: `[${locale.goToMessage}](${cardLink})`, inline: false });

    // Sends the record (the wave records go to their own records, and the lockdown records to the lockdowns record)
    await client.functions.managers.sendLog(recordType.startsWith('raid') ? recordType : 'lockdownChanged', 'embed', embed);
};
