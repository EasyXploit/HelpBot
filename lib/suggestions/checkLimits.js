// Function to check if a member can make a suggestion with a text, which returns the reason why not, or nothing if it can (the staff of the suggestions is only limited by the length)
export default async (member, content) => {

    // Stores the translations
    const locale = client.locale.lib.suggestions.createSuggestion;

    // Stores the limits
    const limits = await client.functions.db.getConfig('suggestions.limits');

    // Returns an error if the text is too short
    if (content.length < limits.minLength) return await client.functions.utils.parseLocale(locale.tooShort, { minimum: limits.minLength });

    // Returns an error if the text is too long
    if (content.length > limits.maxLength) return await client.functions.utils.parseLocale(locale.tooLong, { maximum: limits.maxLength });

    // Stores what the member can do with the suggestions
    const { canResolve, canModerate } = await client.functions.suggestions.checkPermissions(member);

    // Returns that it can make the suggestion, if it is part of the staff of the suggestions (the owner of the guild, the bot managers and the ones who can resolve or moderate them), as only the length applies to them
    if (canResolve || canModerate) return null;

    // Returns an error if the member has not been in the server long enough
    if (limits.minMemberAge > 0 && member.joinedTimestamp && Date.now() - member.joinedTimestamp < limits.minMemberAge) return await client.functions.utils.parseLocale(locale.memberTooNew, { time: client.functions.utils.formatDuration(limits.minMemberAge) });

    // Returns an error if the account of the member is too new
    if (limits.minAccountAge > 0 && Date.now() - member.user.createdTimestamp < limits.minAccountAge) return await client.functions.utils.parseLocale(locale.accountTooNew, { time: client.functions.utils.formatDuration(limits.minAccountAge) });

    // Stores the suggestions of the member
    const suggestions = await client.functions.db.getData('suggestion', null, { authorId: member.id }) || [];

    // Stores the amount of pending ones
    const pendingCount = suggestions.filter(suggestion => suggestion.status === 'pending').length;

    // Returns an error if the member has too many pending suggestions
    if (limits.maxPending > 0 && pendingCount >= limits.maxPending) return await client.functions.utils.parseLocale(locale.maxPending, { count: pendingCount });

    // Stores the moment of the last suggestion of the member
    const lastTimestamp = Math.max(0, ...suggestions.map(suggestion => suggestion.createdTimestamp));

    // Returns an error if the member made a suggestion too recently
    if (limits.cooldown > 0 && Date.now() - lastTimestamp < limits.cooldown) return await client.functions.utils.parseLocale(locale.cooldown, { time: `<t:${Math.ceil((lastTimestamp + limits.cooldown) / 1000)}:R>` });

    // Returns nothing, as the member can make the suggestion
    return null;
};
