// Function to read the form of who is notified to deliver the prizes of a giveaway, which returns the channel (empty if none was chosen), the members and roles mentioned in it, and the members notified by private message
export default async (modalInteraction) => {

    // Stores the chosen channel, if any
    const channel = (modalInteraction.fields.getSelectedChannels('channel') || new Map()).values().next().value;

    // Stores the chosen members and roles to mention
    const mentionables = modalInteraction.fields.getSelectedMentionables('mentions');

    // Returns who is notified
    return {
        channelId: channel ? channel.id : '',
        mentions: mentionables ? [...mentionables.roles.keys(), ...mentionables.users.keys()] : [],
        dmUserIds: [...(modalInteraction.fields.getSelectedUsers('dmUsers') || new Map()).keys()]
    };
};
