// Exports the function that runs the command
export async function run(interaction, commandConfig, locale) {

    try {

        // Looks for the target member
        const member = await client.functions.utils.fetch('member', interaction.options._hoistedOptions[0].value);

        // Returns an error if the member has not been found
        if (!member) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('secondaryError', `${locale.memberNotFound}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // Returns an error if a bot has been provided
        if (member.user.bot) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('secondaryError', `${locale.noBots}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // Returns an error if the owner of the guild has been provided, as it can not be sanctioned
        if (member.id === interaction.guild.ownerId) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${locale.guildOwner}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // It is checked if the role of the executing member is lower than that of the target member
        if (interaction.member.id !== interaction.guild.ownerId && interaction.member.roles.highest.position <= member.roles.highest.position) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${locale.badHierarchy}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // Stores the member's profile
        const memberProfile = await client.functions.db.getData('profile', member.id);

        // Stores the member warnings
        const memberWarns = memberProfile ? memberProfile.moderationLog.warnsHistory : null;

        // If the member had previous warnings and the executor is not the guild owner
        if (memberWarns && memberWarns.length > 0 && interaction.member.id !== interaction.guild.ownerId) {

            // Stores the last warn of the member
            const latestWarn = memberWarns[memberWarns.length - 1];

            // If the minimum time has not passed between warnings
            if (Date.now() - latestWarn.timestamp < commandConfig.minimumTimeDifference) {

                // Stores if the member can skip the minimum interval
                const authorized = await client.functions.utils.checkAuthorization(interaction.member, { guildOwner: true, botManagers: true, bypassIds: commandConfig.unlimitedFrequency});

                // If the member is not authorized, returns an error message
                if (!authorized) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${await client.functions.utils.parseLocale(locale.cooldown, { member: member })}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});
            };
        };

        // Generates the form of the reason, with the predefined reasons
        const reasonModal = await client.functions.moderation.buildReasonModal({ customId: `warnReason:${interaction.id}`, title: locale.bodyModal.title, fieldLabel: locale.bodyModal.fieldTitle, fieldPlaceholder: locale.bodyModal.fieldPlaceholder });

        // Shows the modal to the user
        await interaction.showModal(reasonModal);

        // Creates a filter to get the expected modal
        const modalsFilter = (modalInteraction) => modalInteraction.customId === `warnReason:${interaction.id}`;

        // Waits for the modal to be filled
        const reason = await interaction.awaitModalSubmit({ filter: modalsFilter, time: 300000 }).then(async modalInteraction => {

            // Stores the chosen or written reason
            const obtainedReason = await client.functions.moderation.readModalReason(modalInteraction);

            // Responds with an error if no reason was given
            if (!obtainedReason) return await modalInteraction.reply({ embeds: [ await client.functions.utils.statusEmbed('error', `${client.locale.lib.moderation.reasons.missingReason}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

            // Acknowledges the modal at once, as applying the warning can take longer than Discord allows to respond
            await modalInteraction.deferReply();

            // Executes the infractions handler
            await client.functions.moderation.manageWarn(member, obtainedReason, 2, interaction.user, null, modalInteraction, interaction.channel);

        }).catch(error => {

            // Returns nothing if the modal was not submitted in time
            if (error.code === 'InteractionCollectorError') return null;

            // Throws the error otherwise, so the error handler logs it
            throw error;
        });

        // Aborts if a reason was not provided in the expected time
        if (!reason) return;

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};

// Exports the configuration of the command
export let config = {
    type: 'global',
    neededBotPermissions: {
        guild: [],
        channel: ['UseExternalEmojis']
    },
    defaultMemberPermissions: new discord.PermissionsBitField('ModerateMembers'),
    dmPermission: false,
    appData: {
        type: discord.ApplicationCommandType.User
    }
};
