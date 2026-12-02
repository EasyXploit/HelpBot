// Function to get the text that describes the measures of an incident, one per line (or a text saying there are none)
export default async (incident) => {

    // Stores the translations and the settings of the system
    const locale = client.locale.lib.antiRaid.measures;
    const config = await client.functions.db.getConfig('moderation.antiRaid');

    // Stores the lines of the measures
    const lines = [];

    // If the invites were paused
    if (incident.invitesPaused) lines.push(`⏸️ ${locale.invitesPaused}`);

    // If the verification level was raised, shows the previous one and the new one
    if (incident.raisedVerificationLevel) lines.push(`🛡️ ${await client.functions.utils.parseLocale(locale.verificationRaised, { from: locale.verificationLevels[incident.previousVerificationLevel], to: locale.verificationLevels[incident.raisedVerificationLevel] })}`);

    // If a wave was detected, shows what happens to the accounts that join during it
    if (incident.waveDetected && config.joinAction === 'timeout') lines.push(`🔇 ${await client.functions.utils.parseLocale(locale.joinTimeout, { duration: client.functions.utils.formatDuration(config.joinTimeoutDuration) })}`);
    if (incident.waveDetected && config.joinAction === 'kick') lines.push(`👢 ${locale.joinKick}`);

    // Returns the lines, or the text for no measures
    return lines.length > 0 ? lines.join('\n') : locale.none;
};
