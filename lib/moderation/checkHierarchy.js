// Function to check if a member can sanction another one, which returns the reason if not ("guildOwner", "badHierarchy" or "badBotHierarchy"), or nothing if it can
export default (executorMember, targetMember, { checkBot = true } = {}) => {

    // Stores if the executor is the owner of the guild
    const executorIsOwner = executorMember.id === executorMember.guild.ownerId;

    // Stores if the target is the owner of the guild
    const targetIsOwner = targetMember.id === targetMember.guild.ownerId;

    // Nobody can sanction the owner of the guild
    if (targetIsOwner) return 'guildOwner';

    // If the executor is not the owner of the guild, it can not sanction a member whose highest role is not below its own
    if (!executorIsOwner && executorMember.roles.highest.position <= targetMember.roles.highest.position) return 'badHierarchy';

    // If the bot has to apply the sanction, it can not do it to a member whose highest role is not below its own
    if (checkBot && targetMember.guild.members.me.roles.highest.position <= targetMember.roles.highest.position) return 'badBotHierarchy';

    // Returns nothing, as it can sanction it
    return null;
};
