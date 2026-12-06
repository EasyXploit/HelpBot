// Places where the bot can put images, with what each one needs from the server and how the image is applied
export const TARGETS = {
    guildIcon: { scope: 'guild', feature: null, animatedFeature: 'ANIMATED_ICON', allowAnimated: true, apply: data => client.baseGuild.setIcon(data) },
    guildBanner: { scope: 'guild', feature: 'BANNER', animatedFeature: 'ANIMATED_BANNER', allowAnimated: true, apply: data => client.baseGuild.setBanner(data) },
    inviteSplash: { scope: 'guild', feature: 'INVITE_SPLASH', animatedFeature: null, allowAnimated: false, apply: data => client.baseGuild.setSplash(data) },
    discoverySplash: { scope: 'guild', feature: 'DISCOVERABLE', animatedFeature: null, allowAnimated: false, apply: data => client.baseGuild.setDiscoverySplash(data) },
    botAvatar: { scope: 'bot', feature: null, animatedFeature: null, allowAnimated: true, apply: data => client.user.setAvatar(data) },
    botBanner: { scope: 'bot', feature: null, animatedFeature: null, allowAnimated: true, apply: data => client.user.setBanner(data) }
};

// Function to get the places where the bot can put images
export default () => TARGETS;
