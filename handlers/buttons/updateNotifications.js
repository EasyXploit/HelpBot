// Exports the function to handle the buttons of the notifications of the experience
export default async (interaction) => {

    try {

        // Stores the translations of the script
        const locale = client.locale.handlers.buttons.updateNotifications;

        // Stores the interaction member
        const member = await client.functions.utils.fetch('member', interaction.user.id);

        // Stores the Id's that cannot gain XP
        const wontEarnXP = await client.functions.db.getConfig('leveling.wontEarnXP');

        // Stores if the member can not win XP, because it has any of those roles (if it is no longer a member, it is not checked)
        const notAuthorized = member ? wontEarnXP.some(roleId => member.roles.cache.has(roleId)) : false;

        // If is not authorized to do so, returns an error message
        if (notAuthorized) return interaction.reply({ embeds: [ await client.functions.utils.statusEmbed('warning', `${locale.cantGainXp}.`, locale.statusTitles.failed) ], flags: discord.MessageFlags.Ephemeral});

        // Stores the action to be performed by the button style
        const buttonAction = interaction.message.components[0].components[0].style === discord.ButtonStyle.Secondary ? false : true;

        // Stores the member's profile, or creates it
        let memberProfile = await client.functions.db.getData('profile', interaction.user.id) || await client.functions.db.genData('profile', { userId: interaction.user.id });

        // Stores member notification settings
        let memberSetting = memberProfile.notifications.private;

        // If the configuration was already applied
        if ((!buttonAction && !memberSetting) || (buttonAction && memberSetting)) {

            // Warns of this situation to the user
            interaction.user.send({ content: `${client.customEmojis.orangeTick} | ${locale.alreadyApplied}.` }).then(msg => { setTimeout(() => msg.delete(), 3000); });

        } else {

            // If not, changes the setting
            memberProfile.notifications.private = buttonAction;

            // Saves the profile of the member
            await client.functions.db.setData('profile', interaction.user.id, memberProfile);
        };

        // Generates a new row for the buttons
        const buttonsRow = new discord.ActionRowBuilder().addComponents(

            // Generates the new button
            new discord.ButtonBuilder()
                .setLabel(buttonAction ? locale.newButon.disable : locale.newButon.enable)
                .setStyle(buttonAction ? discord.ButtonStyle.Secondary : discord.ButtonStyle.Success)
                .setCustomId('updateNotifications')
        );

        // Edits the interaction with the new button
        await interaction.update({ components: [buttonsRow] });

    } catch (error) {

        // Executes the error handler
        await client.functions.managers.interactionError(error, interaction);
    };
};
