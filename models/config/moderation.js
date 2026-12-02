// Library to interact with the database
const mongoose = require('mongoose');

// Imports the function to obtain the path of the local configuration file
import configFile from '../../lib/utils/configFile.js';

// Stores the locale configuration from the configuration file
const localeConfig = require(configFile()).locale;

// Stores the translations to the configured language
const locale = require(`./locales/${localeConfig}.json`).models.config.automodFilters;

// Stores the default templates of the replies to the reporters, in the configured language
const replyTemplates = Object.values(require(`./locales/${localeConfig}.json`).models.config.reportReplyTemplates);

// Stores the default reasons of the moderation commands, in the configured language
const reasonTemplates = Object.values(require(`./locales/${localeConfig}.json`).models.config.moderationReasonTemplates);

// Creates a new scheme for the automod rules
const automodRuleSchema = new mongoose.Schema({ 
    action: {
        type: String,
        enum: ['timeout', 'kick', 'tempban', 'ban'],
        required: true
    },
    duration: {
        type: Number,
        required: function () { return ['timeout', 'tempban'].includes(this.action); },
        min: 5000
    },
    quantity: {
        type: Number,
        required: true,
        min: 1
    },
    age: {
        type: Number,
        required: true,
        min: 5000
    }
});

// Creates a new scheme for the moderation
const schema = new mongoose.Schema({
    docType: {
        type: String,
        default: 'moderation',
        immutable: true
    },
    // Whether automod is enabled
    automodEnabled: {
        type: Boolean,
        default: true,
        required: true
    },
    // Whether manual moderation is enabled
    manualModerationEnabled: {
        type: Boolean,
        default: true,
        required: true
    },
    // Whether a generic name is shown instead of the moderator in the private messages sent to the sanctioned members
    moderatorPrivacy: {
        type: Boolean,
        default: false,
        required: true
    },
    // Settings of the reports sent by the members
    reports: {
        // Whether the reports are enabled
        enabled: {
            type: Boolean,
            default: false,
            required: true
        },
        // Channel where the reports are sent
        channelId: {
            type: String,
            default: ''
        },
        // Roles to mention when a new report is received
        mentionRoles: [String],
        // Members and roles that can handle the reports (apart from the owner of the guild and the bot managers)
        handlers: [String],
        // Sanctions that can be applied from the reports
        quickActions: {
            type: [{
                type: String,
                enum: ['warn', 'deleteMessage', 'timeout', 'kick', 'ban']
            }],
            default: ['warn', 'deleteMessage', 'timeout', 'kick', 'ban']
        },
        // Durations of the timeouts that can be applied from the reports, in milliseconds
        timeoutDurations: {
            type: [Number],
            default: [300000, 3600000, 86400000, 604800000]
        },
        // Whether the reporters are notified when their report is resolved or dismissed
        notifyReporters: {
            type: Boolean,
            default: true,
            required: true
        },
        // Templates of the replies that can be sent to the reporters
        replyTemplates: {
            type: [String],
            default: replyTemplates
        },
        // Automatic moderation when several members report the same message or member
        autoModeration: {
            // When the same message is reported by several members
            messages: {
                enabled: {
                    type: Boolean,
                    default: false,
                    required: true
                },
                // Amount of different members that have to report it
                threshold: {
                    type: Number,
                    default: 3,
                    min: 2,
                    required: true
                },
                // Whether the message is deleted
                deleteMessage: {
                    type: Boolean,
                    default: true,
                    required: true
                },
                // Duration of the timeout of its author, in milliseconds (0 to not time it out)
                timeoutDuration: {
                    type: Number,
                    default: 0,
                    min: 0,
                    required: true
                }
            },
            // When the same member is reported by several members
            members: {
                enabled: {
                    type: Boolean,
                    default: false,
                    required: true
                },
                // Amount of different members that have to report it in the time window
                threshold: {
                    type: Number,
                    default: 3,
                    min: 2,
                    required: true
                },
                // Time window in which the reports are counted, in milliseconds
                timeWindow: {
                    type: Number,
                    default: 86400000,
                    min: 60000,
                    required: true
                },
                // Duration of the timeout of the member, in milliseconds
                timeoutDuration: {
                    type: Number,
                    default: 3600000,
                    min: 60000,
                    required: true
                }
            }
        },
        // Limits to avoid the abuse of the reports
        limits: {
            // Maximum amount of reports that a member can make in the time window (0 to disable the limit)
            maxReports: {
                type: Number,
                default: 5,
                min: 0,
                required: true
            },
            // Time window of the previous limit, in milliseconds
            timeWindow: {
                type: Number,
                default: 3600000,
                min: 60000,
                required: true
            },
            // Time that a member has to wait to report the same member again, in milliseconds (0 to disable it)
            sameMemberCooldown: {
                type: Number,
                default: 86400000,
                min: 0,
                required: true
            }
        }
    },
    kickOnBadUsername: {
        type: Boolean,
        default: true,
        required: true
    },
    // Names of the members that are checked (only the nickname, or also the username and the display name)
    badUsernameScope: {
        type: String,
        enum: ['nickname', 'all'],
        default: 'all',
        required: true
    },
    // What happens to the members with a forbidden name (they are kicked directly, or warned and kicked if they do not change it in time)
    badUsernameAction: {
        type: String,
        enum: ['kick', 'warn'],
        default: 'kick',
        required: true
    },
    // Time that the warned members have to change their name, in milliseconds
    badUsernameWarningTime: {
        type: Number,
        default: 3600000,
        min: 300000,
        max: 604800000,
        required: true
    },
    // Whether the forbidden nicknames are removed instead of sanctioning the members
    resetBadNicknames: {
        type: Boolean,
        default: false,
        required: true
    },
    newMemberForbiddenNames: [String],
    includeBannedWords:  {
        type: Boolean,
        default: false,
        required: true
    },
    bannedWords: [String],
    newMemberTimeDelimiter: {
        type: Number,
        default: 1800000,
        required: true
    },
    newInfractorBanDuration: {
        type: Number,
        default: 1209600000,
        required: true
    },
    // Reasons of the moderation commands
    reasons: {
        // Predefined reasons, suggested when writing the reason of the commands and offered in the forms of the reason
        templates: {
            type: [String],
            default: reasonTemplates
        }
    },
    // Detection of the waves of accounts, and lockdowns of the server
    antiRaid: {
        // Whether the waves of accounts are detected
        enabled: {
            type: Boolean,
            default: false,
            required: true
        },
        // Channel where the messages of the waves and the lockdowns are sent, to manage them, and the roles and members mentioned in them
        channelId: {
            type: String,
            default: ''
        },
        mentions: [String],
        // Seconds of the window in which the joins are counted
        windowSeconds: {
            type: Number,
            default: 60,
            min: 10,
            max: 3600,
            required: true
        },
        // Minimum amount of joins in the window for a wave
        minJoins: {
            type: Number,
            default: 10,
            min: 2,
            max: 1000,
            required: true
        },
        // How many times more joins than usual have to happen in the window for a wave
        multiplier: {
            type: Number,
            default: 4,
            min: 1,
            max: 100,
            required: true
        },
        // Maximum age of the accounts that count for a wave, in days (0 to count all of them)
        maxAccountAge: {
            type: Number,
            default: 0,
            min: 0,
            max: 3650,
            required: true
        },
        // Minutes without a wave that have to pass for it to end
        calmMinutes: {
            type: Number,
            default: 10,
            min: 1,
            max: 1440,
            required: true
        },
        // Whether the invites are paused during the waves and the lockdowns
        pauseInvites: {
            type: Boolean,
            default: true,
            required: true
        },
        // Whether the verification level is raised during the waves and the lockdowns, and to which level
        raiseVerification: {
            type: Boolean,
            default: true,
            required: true
        },
        verificationLevel: {
            type: Number,
            default: 3,
            min: 1,
            max: 4,
            required: true
        },
        // What happens to the accounts that join during a wave ("none", "timeout" or "kick"), and the duration of the timeout, in milliseconds
        joinAction: {
            type: String,
            enum: ['none', 'timeout', 'kick'],
            default: 'none',
            required: true
        },
        joinTimeoutDuration: {
            type: Number,
            default: 3600000,
            min: 60000,
            max: 2419140000,
            required: true
        },
        // Default duration of the lockdowns, in milliseconds
        lockdownDuration: {
            type: Number,
            default: 3600000,
            min: 60000,
            max: 604800000,
            required: true
        }
    },
    attachFilteredMessages:  {
        type: Boolean,
        default: true,
        required: true
    },
    messageHistorySize: {
        type: Number,
        default: 10,
        min: 5,
        required: true
    },
    voiceMovesExcludedChannels: [String],
    automodRules: [automodRuleSchema],
    filters: {
        flood: {
            status: {
                type: Boolean,
                default: false,
                required: true
            },
            action: {
                type: Number,
                default: 3,
                min: 1,
                max: 3,
                required: true
            },
            reason: {
                type: String,
                default: locale.flood.reason,
                required: true
            },
            bypassIds: [String],
            triggerLimit: {
                type: Number,
                default: 5,
                required: true
            },
            maxTimeBetween: {
                type: Number,
                default: 2000,
                required: true
            }
        },
        crossPost: {
            status: {
                type: Boolean,
                default: false,
                required: true
            },
            action: {
                type: Number,
                default: 3,
                min: 1,
                max: 3,
                required: true
            },
            reason: {
                type: String,
                default: locale.crossPost.reason,
                required: true
            },
            bypassIds: [String],
            triggerLimit: {
                type: Number,
                default: 3,
                required: true
            },
            filterFiles: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        bannedWords: {
            status: {
                type: Boolean,
                default: false,
                required: true
            },
            action: {
                type: Number,
                default: 3,
                min: 1,
                max: 3,
                required: true
            },
            reason: {
                type: String,
                default: locale.bannedWords.reason,
                required: true
            },
            bypassIds: [String]
        },
        invites: {
            status: {
                type: Boolean,
                default: false,
                required: true
            },
            action: {
                type: Number,
                default: 3,
                min: 1,
                max: 3,
                required: true
            },
            reason: {
                type: String,
                default: locale.invites.reason,
                required: true
            },
            bypassIds: [String],
            onDM: {
                type: Boolean,
                default: true,
                required: true
            }
        },
        uppercase: {
            status: {
                type: Boolean,
                default: false,
                required: true
            },
            action: {
                type: Number,
                default: 3,
                min: 1,
                max: 3,
                required: true
            },
            reason: {
                type: String,
                default: locale.uppercase.reason,
                required: true
            },
            bypassIds: [String],
            percentage: {
                type: Number,
                default: 75,
                required: true
            },
            minimumLength: {
                type: Number,
                default: 50,
                required: true
            }
        },
        links: {
            status: {
                type: Boolean,
                default: false,
                required: true
            },
            action: {
                type: Number,
                default: 3,
                min: 1,
                max: 3,
                required: true
            },
            reason: {
                type: String,
                default: locale.links.reason,
                required: true
            },
            bypassIds: [String]
        },
        massEmojis: {
            status: {
                type: Boolean,
                default: false,
                required: true
            },
            action: {
                type: Number,
                default: 3,
                min: 1,
                max: 3,
                required: true
            },
            reason: {
                type: String,
                default: locale.massEmojis.reason,
                required: true
            },
            bypassIds: [String],
            quantity: {
                type: Number,
                default: 20,
                required: true
            }
        },
        massMentions: {
            status: {
                type: Boolean,
                default: false,
                required: true
            },
            action: {
                type: Number,
                default: 3,
                min: 1,
                max: 3,
                required: true
            },
            reason: {
                type: String,
                default: locale.massMentions.reason,
                required: true
            },
            bypassIds: [String],
            quantity: {
                type: Number,
                default: 5,
                required: true
            }
        },
        massSpoilers: {
            status: {
                type: Boolean,
                default: false,
                required: true
            },
            action: {
                type: Number,
                default: 3,
                min: 1,
                max: 3,
                required: true
            },
            reason: {
                type: String,
                default: locale.massSpoilers.reason,
                required: true
            },
            bypassIds: [String],
            quantity: {
                type: Number,
                default: 10,
                required: true
            }
        },
        repeatedText: {
            status: {
                type: Boolean,
                default: false,
                required: true
            },
            action: {
                type: Number,
                default: 3,
                min: 1,
                max: 3,
                required: true
            },
            reason: {
                type: String,
                default: locale.repeatedText.reason,
                required: true
            },
            bypassIds: [String],
            maxRepetitions: {
                type: Number,
                default: 5,
                required: true
            }
        }
    }
});

// Generates a model from the scheme and exports it as a module
export default mongoose.model('moderation', schema, 'configs');
