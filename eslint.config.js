// Configuration of ESLint, which checks the code for mistakes and keeps its style

// Imports the necessary libraries
import js from '@eslint/js';                         // Recommended rules of ESLint
import stylistic from '@stylistic/eslint-plugin';    // Rules of the style of the code
import globals from 'globals';                       // Global variables of each environment

// Exports the configuration
export default [

    // Omits the dependencies
    { ignores: ['node_modules/**'] },

    // Uses the recommended rules
    js.configs.recommended,

    {
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',

            // Declares the global variables of Node.js and the ones that the bot creates
            globals: {
                ...globals.node,
                client: 'readonly',
                discord: 'readonly',
                logger: 'readonly',
                fs: 'readonly'
            }
        },
        plugins: { '@stylistic': stylistic },
        rules: {

            // Allows unused arguments (the handlers receive arguments that not all of them use) and errors of the catch blocks
            'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],

            // Allows empty catch blocks, which are used to ignore the errors that do not matter
            'no-empty': ['error', { allowEmptyCatch: true }],

            // Allows declaring variables in the cases of a switch without braces, as the code does it often
            'no-case-declarations': 'off',

            // Keeps the style of the code (the semicolon after the blocks is part of it, so it is allowed)
            '@stylistic/semi': ['error', 'always'],
            '@stylistic/quotes': ['error', 'single', { avoidEscape: true, allowTemplateLiterals: 'always' }],
            '@stylistic/indent': ['error', 4, { SwitchCase: 1 }],
            '@stylistic/comma-dangle': ['error', 'never'],
            '@stylistic/spaced-comment': ['error', 'always'],
            '@stylistic/no-trailing-spaces': 'error',
            '@stylistic/eol-last': 'error'
        }
    }
];
