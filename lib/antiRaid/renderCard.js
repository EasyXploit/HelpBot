// Stores the filters of the accounts ("day" and "week" are the accounts created less than a day or a week before joining)
const filters = ['all', 'day', 'week', 'noAvatar'];

// Function to know if an account that joined during an incident matches a filter
function matchesFilter(entry, filter) {

    // Stores how old the account was when it joined
    const age = entry.joinedTimestamp - entry.createdTimestamp;

    // Returns whether it was created less than a day before, if the filter is "day"
    if (filter === 'day') return age < 86400000;

    // Returns whether it was created less than a week before, if the filter is "week"
    if (filter === 'week') return age < 604800000;

    // Returns whether it has no avatar, if the filter is "noAvatar"
    if (filter === 'noAvatar') return !entry.hasAvatar;

    // Returns that it matches, if the filter is "all"
    return true;
};

// Function to get the accounts of an incident that match a filter and can still be removed (as they were not removed yet)
export function getCandidates(incident, filter = incident.filter) {

    // Stores the accounts that were already removed
    const removed = new Set(incident.removedIds || []);

    // Returns the ones that were not removed and match the filter
    return incident.members.filter(entry => !removed.has(entry.userId) && matchesFilter(entry, filter));
};

// Function to generate the message of an incident for the channel of the system
export default async (incident) => {

    // Stores the translations
    const locale = client.locale.lib.antiRaid.card;

    // Stores the settings of the system
    const config = await client.functions.db.getConfig('moderation.antiRaid');

    // Stores whether the incident is active
    const active = incident.status === 'active';

    // Stores the color, depending on the status (and the kind, if it is active)
    const color = active ? (incident.waveDetected ? 'error' : 'warning') : 'correct';

    // Declares the text of the status
    let statusText;

    // Generates the text of the status
    if (active) statusText = `🔴 ${await client.functions.utils.parseLocale(locale.activeSince, { time: `<t:${Math.round(incident.startedTimestamp / 1000)}:R>` })}`;
    else statusText = `🟢 ${await client.functions.utils.parseLocale(incident.endedById === client.user.id ? locale.endedAutomatically : locale.endedBy, { time: `<t:${Math.round(incident.endedTimestamp / 1000)}:R>`, member: `<@${incident.endedById}>` })}`;

    // Declares the text of when it ends
    let endsText = null;

    // Generates the text of when it ends, if it is an active lockdown
    if (active && incident.kind === 'lockdown') endsText = incident.waveDetected ? await client.functions.utils.parseLocale(locale.endsAfterBoth, { time: `<t:${Math.round(incident.endsTimestamp / 1000)}:R>`, minutes: config.calmMinutes }) : `<t:${Math.round(incident.endsTimestamp / 1000)}:R>`;
    else if (active) endsText = await client.functions.utils.parseLocale(locale.endsAfterCalm, { minutes: config.calmMinutes });

    // Declares the amount of accounts that joined, of each kind
    const counts = {};

    // Counts the accounts of each kind
    for (const filter of filters) counts[filter] = incident.members.filter(entry => matchesFilter(entry, filter)).length;

    // Generates the embed
    const embed = new discord.EmbedBuilder()
        .setColor(`${await client.functions.db.getConfig(`colors.${color}`)}`)
        .setTitle(incident.kind === 'raid' ? `🌊 ${locale.raidTitle}` : `🔒 ${locale.lockdownTitle}`)
        .setDescription(statusText)
        .setFooter({ text: `ID: ${incident.raidId}` })
        .setTimestamp(incident.startedTimestamp);

    // Adds who started it and the reason, if it is a lockdown
    if (incident.kind === 'lockdown') embed.addFields(
        { name: locale.startedBy, value: `<@${incident.startedById}>`, inline: true },
        { name: locale.reason, value: incident.reason || locale.noReason, inline: true }
    );

    // Adds when it ends, if it has an end
    if (endsText) embed.addFields({ name: locale.ends, value: endsText, inline: true });

    // Adds the measures (as they were applied, while it is active)
    if (active) embed.addFields({ name: locale.measures, value: await client.functions.antiRaid.describeMeasures(incident), inline: false });

    // Adds the accounts that joined
    embed.addFields({ name: locale.accounts, value: counts.all > 0 ? await client.functions.utils.parseLocale(locale.accountsValue, { total: counts.all, day: counts.day, week: counts.week, noAvatar: counts.noAvatar }) : locale.noAccounts, inline: false });

    // If accounts were removed, adds the removals (the latest ones, if they do not fit in a field)
    if (incident.removals.length > 0) {

        // Declares the rows of the removals
        const rows = [];

        // Adds the latest removals, while they fit in a field
        for (const removal of [...incident.removals].reverse()) {

            // Generates the row of the removal
            const row = `${removal.action === 'ban' ? '🔨' : '👢'} ${await client.functions.utils.parseLocale(locale.removalTexts[removal.action], { moderator: `<@${removal.moderatorId}>`, count: removal.count })} • <t:${Math.round(removal.timestamp / 1000)}:R>`;

            // Stops if it does not fit
            if ([row, ...rows].join('\n').length > 1024) break;

            // Adds the row before the previous ones, so they are shown in chronological order
            rows.unshift(row);
        };

        // Adds the field of the removals
        embed.addFields({ name: locale.removals, value: rows.join('\n'), inline: false });
    };

    // Generates the components
    const components = [];

    // If there are accounts, adds the filter of the accounts to remove, and the buttons to remove them
    if (counts.all > 0) {

        // Stores the accounts that can be removed with the chosen filter
        const candidates = getCandidates(incident).length;

        // Adds the filter, with the amount of accounts that can still be removed with each one
        components.push(new discord.ActionRowBuilder().addComponents(
            new discord.StringSelectMenuBuilder()
                .setCustomId(`antiRaid:${incident.raidId}:filter`)
                .setPlaceholder(locale.filterPlaceholder)
                .addOptions(await Promise.all(filters.map(async filter => ({
                    label: await client.functions.utils.parseLocale(locale.filters[filter], { count: getCandidates(incident, filter).length }),
                    value: filter,
                    default: incident.filter === filter
                }))))
        ));

        // Adds the buttons to ban and kick them
        components.push(new discord.ActionRowBuilder().addComponents(
            new discord.ButtonBuilder().setCustomId(`antiRaid:${incident.raidId}:ban`).setLabel(await client.functions.utils.parseLocale(locale.buttons.ban, { count: candidates })).setEmoji('🔨').setStyle(discord.ButtonStyle.Danger).setDisabled(candidates === 0),
            new discord.ButtonBuilder().setCustomId(`antiRaid:${incident.raidId}:kick`).setLabel(await client.functions.utils.parseLocale(locale.buttons.kick, { count: candidates })).setEmoji('👢').setStyle(discord.ButtonStyle.Secondary).setDisabled(candidates === 0)
        ));
    };

    // If it is active, adds the button to end it
    if (active) {

        // Generates the button to end it
        const endButton = new discord.ButtonBuilder().setCustomId(`antiRaid:${incident.raidId}:end`).setLabel(locale.buttons.end).setEmoji('✅').setStyle(discord.ButtonStyle.Success);

        // Adds it to the last row, or to a new one if there are none
        if (components.length > 0) components[components.length - 1].addComponents(endButton);
        else components.push(new discord.ActionRowBuilder().addComponents(endButton));
    };

    // Returns the message
    return { embeds: [embed], components: components };
};
