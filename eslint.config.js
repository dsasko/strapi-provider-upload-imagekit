const {
    defineConfig,
} = require("eslint/config");

const globals = require("globals");

module.exports = defineConfig([{
    "extends": "eslint:recommended",

    languageOptions: {
        globals: {
            ...globals.node,
        },

        "ecmaVersion": "latest",
        parserOptions: {},
    },

    "rules": {
        "indent": ["error", 4],
        "quotes": ["error", "single"],

        "comma-dangle": ["error", {
            "arrays": "always-multiline",
            "objects": "always-multiline",
            "imports": "always-multiline",
            "exports": "always-multiline",
            "functions": "always-multiline",
        }],

        "no-unused-vars": ["error", {
            "argsIgnorePattern": "^_",
            "varsIgnorePattern": "^_",
            "caughtErrorsIgnorePattern": "^_",
        }],
    },
}]);
