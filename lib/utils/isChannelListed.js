// Function to know if a channel (or its ID) is in a list of channels, by itself or through its category (and, for the threads, through the channel they belong to)
export default (list, channel) => {

    // Returns false if there is no list or no channel
    if (!list || list.length === 0 || !channel) return false;

    // Stores the channel, looking for it if only its ID was provided
    if (typeof channel === 'string') channel = client.baseGuild.channels.cache.get(channel) || { id: channel };

    // Stores the channel the thread belongs to, if it is a thread
    const parentChannel = typeof channel.isThread === 'function' && channel.isThread() ? channel.parent : null;

    // Returns whether the channel, its category, or the category of the channel of the thread are in the list
    return [channel.id, channel.parentId, parentChannel && parentChannel.parentId].some(id => id && list.includes(id));
};
