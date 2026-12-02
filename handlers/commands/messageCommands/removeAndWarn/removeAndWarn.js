export async function run(interaction, commandConfig, locale) {

    try {

        // If the executor has no permissions to erase messages, sends an error
        const missingPermissions = await client.functions.utils.missingPermissions(interaction.channel, interaction.member, ['ManageMessages'])
        if (missingPermissions) return interaction.reply({ embeds: [ new discord.EmbedBuilder()
            .setColor(`${await client.functions.db.getConfig('colors.secondaryError')}`)
            .setDescription(`${client.customEmojis.redTick} ${locale.cantDeleteMessages}.`)
        ], flags: discord.MessageFlags.Ephemeral});

        // Looks for the target member
        const member = await client.functions.utils.fetch('member', interaction.options._hoistedOptions[0].message.author.id);

        // Returns an error if the member has not been found
        if (!member) return interaction.reply({ embeds: [ new discord.EmbedBuilder()
            .setColor(`${await client.functions.db.getConfig('colors.secondaryError')}`)
            .setDescription(`${client.customEmojis.redTick} ${locale.memberNotFound}.`)
        ], flags: discord.MessageFlags.Ephemeral});

        // Returns an error if a bot has been provided
        if (member.user.bot) return interaction.reply({ embeds: [ new discord.EmbedBuilder()
            .setColor(`${await client.functions.db.getConfig('colors.secondaryError')}`)
            .setDescription(`${client.customEmojis.redTick} ${locale.noBots}.`)
        ], flags: discord.MessageFlags.Ephemeral});
        
        // Returns an error if the owner of the guild has been provided, as it can not be sanctioned
        if (member.id === interaction.guild.ownerId) return interaction.reply({ embeds: [ new discord.EmbedBuilder()
            .setColor(`${await client.functions.db.getConfig('colors.error')}`)
            .setDescription(`${client.customEmojis.redTick} ${locale.guildOwner}.`)
        ], flags: discord.MessageFlags.Ephemeral});

        // It is checked if the role of the executing member is lower than that of the target member
        if (interaction.member.id !== interaction.guild.ownerId && interaction.member.roles.highest.position <= member.roles.highest.position) return interaction.reply({ embeds: [ new discord.EmbedBuilder()
            .setColor(`${await client.functions.db.getConfig('colors.error')}`)
            .setDescription(`${client.customEmojis.redTick} ${locale.badHierarchy}.`)
        ], flags: discord.MessageFlags.Ephemeral});
        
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
                if (!authorized) return interaction.reply({ embeds: [ new discord.EmbedBuilder()
                    .setColor(`${await client.functions.db.getConfig('colors.error')}`)
                    .setDescription(`${client.customEmojis.redTick} ${await client.functions.utils.parseLocale(locale.cooldown, { member: member })}.`)
                ], flags: discord.MessageFlags.Ephemeral});
            };
        };

        // Generates the form of the reason, with the predefined reasons
        const reasonModal = await client.functions.moderation.buildReasonModal({ customId: `removeAndWarnReason:${interaction.id}`, title: locale.bodyModal.title, fieldLabel: locale.bodyModal.fieldTitle, fieldPlaceholder: locale.bodyModal.fieldPlaceholder });

        // Shows the modal to the user
        await interaction.showModal(reasonModal);

        // Creates a filter to get the expected modal
        const modalsFilter = (modalInteraction) => modalInteraction.customId === `removeAndWarnReason:${interaction.id}`;

        // Waits for the modal to be filled
        const reason = await interaction.awaitModalSubmit({ filter: modalsFilter, time: 300000 }).then(async modalInteraction => {

            // Stores the chosen or written reason
            const obtainedReason = await client.functions.moderation.readModalReason(modalInteraction);

            // If no reason was given, responds with an error and returns nothing
            if (!obtainedReason) {
                await modalInteraction.reply({ embeds: [ new discord.EmbedBuilder()
                    .setColor(`${await client.functions.db.getConfig('colors.error')}`)
                    .setDescription(`${client.customEmojis.redTick} ${client.locale.lib.moderation.reasons.missingReason}.`)
                ], flags: discord.MessageFlags.Ephemeral});
                return null;
            };

            // Sends a confirmation message
            await modalInteraction.reply({ embeds: [ new discord.EmbedBuilder()
                .setColor(`${await client.functions.db.getConfig('colors.secondaryCorrect')}`)
                .setDescription(`${client.customEmojis.greenTick} ${locale.correct}`)
            ], flags: discord.MessageFlags.Ephemeral});

            // Returns the reason
            return obtainedReason;
            
        }).catch(error => {

            // Returns nothing if the modal was not submitted in time, or throws the error so the error handler logs it
            if (error.code === 'InteractionCollectorError') return null;
            throw error;
        });

        // Aborts if a reason was not provided in the expected time
        if (!reason) return;

        // Stores the warned message
        const warnedMessage = interaction.options._hoistedOptions[0].message;

        // Executes the infractions handler
        await client.functions.moderation.manageWarn(member, reason, 3, interaction.user, warnedMessage, null, warnedMessage.channel);

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};

export let config = {
    type: 'global',
    neededBotPermissions: {
        guild: [],
        channel: ['UseExternalEmojis', 'ManageMessages']
    },
    defaultMemberPermissions: new discord.PermissionsBitField('ModerateMembers'),
    dmPermission: false,
    appData: {
        type: discord.ApplicationCommandType.Message
    }
};
