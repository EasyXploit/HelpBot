// Library to interact with the database
const mongoose = require('mongoose');

// Creates a new scheme for the commands
const schema = new mongoose.Schema({
    docType: {
        type: String,
        default: 'commands',
        immutable: true
    },
    forceNameLocale: String,
    chatCommands: {
        images: {
            module: {
                type: String,
                default: 'utilities',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            manageGuildImages: [String],
            manageBotImages: [String]
        },
        ban: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true
            },
            reasonNotNeeded: [String],
            botsAllowed: [String],
            canSoftBan: [String],
            unlimitedTime: [String],
            maxRegularTime: {
                type: Number,
                default: 86400000,
                required: true
            }
        },
        dm: {
            module: {
                type: String,
                default: 'utilities',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            anonymousMode: [String]
        },
        edit: {
            module: {
                type: String,
                default: 'utilities',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        infractions: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            canSeeAny: [String]
        },
        invitation: {
            module: {
                type: String,
                default: 'utilities',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        kick: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            reasonNotNeeded: [String],
            botsAllowed: [String]
        },
        lockdown: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        leaderboard: {
            module: {
                type: String,
                default: 'engagement',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            hideNotPresent: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        timeout: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            unlimitedTime: [String],
            maxRegularTime: {
                type: Number,
                default: 86400000,
                required: true
            },
            reasonNotNeeded: [String],
            botsAllowed: [String]
        },
        notifications: {
            module: {
                type: String,
                default: 'engagement',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        ping: {
            module: {
                type: String,
                default: 'utilities',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        poll: {
            module: {
                type: String,
                default: 'polls',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            canEndAny: [String]
        },
        purge: {
            module: {
                type: String,
                default: 'utilities',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        report: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        reports: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        rmwarn: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            removeAny: [String],
            reasonNotNeeded: [String]
        },
        roleinfo: {
            module: {
                type: String,
                default: 'utilities',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        send: {
            module: {
                type: String,
                default: 'utilities',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        serverinfo: {
            module: {
                type: String,
                default: 'utilities',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        slowmode: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            unlimitedTime: [String],
            maxRegularSeconds: {
                type: Number,
                default: 30,
                required: true
            },
            reasonNotNeeded: [String]
        },
        stats: {
            module: {
                type: String,
                default: 'engagement',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        unban: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            reasonNotNeeded: [String],
            // Whether each member can only unban the users that they banned (from the bot or from Discord)
            onlyOwnBans: {
                type: Boolean,
                default: false,
                required: true
            },
            // Whether the automatic bans (the ones made by the bot itself) can only be removed by the ones that can unban anyone
            protectAutomaticBans: {
                type: Boolean,
                default: false,
                required: true
            },
            // Roles and members that can unban anyone, when the previous options restrict the bans that can be removed
            unbanAny: [String]
        },
        untimeout: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            reasonNotNeeded: [String],
            removeAny: [String]
        },
        userinfo: {
            module: {
                type: String,
                default: 'utilities',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            canSeeAny: [String]
        },
        warn: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            minimumTimeDifference: {
                type: Number,
                default: 15000,
                required: true
            },
            unlimitedFrequency: [String]
        },
        xp: {
            module: {
                type: String,
                default: 'engagement',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        suggest: {
            module: {
                type: String,
                default: 'suggestions',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        suggestions: {
            module: {
                type: String,
                default: 'suggestions',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        giveaway: {
            module: {
                type: String,
                default: 'giveaways',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        giveaways: {
            module: {
                type: String,
                default: 'giveaways',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        }
    },
    messageCommands: {
        removeAndWarn: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            minimumTimeDifference: {
                type: Number,
                default: 15000,
                required: true
            },
            unlimitedFrequency: [String]
        },
        reportMessage: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        manageSuggestion: {
            module: {
                type: String,
                default: 'suggestions',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        manageGiveaway: {
            module: {
                type: String,
                default: 'giveaways',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        }
    },
    userCommands: {
        reportMember: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        warn: {
            module: {
                type: String,
                default: 'moderation',
                immutable: true
            },
            enabled: {
                type: Boolean,
                default: true,
                required: true
            },
            minimumTimeDifference: {
                type: Number,
                default: 15000,
                required: true
            },
            unlimitedFrequency: [String]
        }
    },
    ignored: {
        chatCommands: [String],
        messageCommands: [String],
        userCommands: [String]
    }
});

// Generates a model from the scheme and exports it as a module
export default mongoose.model('commands', schema, 'configs');
