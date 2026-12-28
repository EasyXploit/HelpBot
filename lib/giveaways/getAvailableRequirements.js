// Function to know which requirements of the giveaways can be used, as the activity and the level depend on the engagement module
// The minimum messages and voice time need their statistics to be counted, and the minimum level needs the experience system
export default async () => {

    // Stores whether the engagement module is enabled
    const engagementEnabled = await client.functions.db.getConfig('system.modules.engagement');

    // Returns which of those requirements can be used
    return {
        messages: !!engagementEnabled && !!await client.functions.db.getConfig('leveling.collectMessagesCount'),
        voiceTime: !!engagementEnabled && !!await client.functions.db.getConfig('leveling.collectVoiceTime'),
        level: !!engagementEnabled && !!await client.functions.db.getConfig('leveling.experienceSystemEnabled')
    };
};
