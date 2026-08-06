import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as semver from 'semver';
import { parseConfig, parseUnwantedEntry } from '../../core';

type JsonValidation = { fileMatch: string | string[]; url: string };

const repoRoot = path.join(__dirname, '..', '..', '..');

const packageJson = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));
const jsonValidation: JsonValidation[] = packageJson.contributes?.jsonValidation ?? [];
const contribution = jsonValidation[0];
const fileMatch = [contribution?.fileMatch ?? []].flat();

const schema = JSON.parse(fs.readFileSync(path.join(repoRoot, contribution.url), 'utf8'));
const entryPattern = new RegExp(schema.definitions.extensionEntry.pattern);

/**
 * The schema is what gives the config files validation and IntelliSense in the editor.
 * It is only contributed metadata - nothing loads it at runtime - so these tests keep it
 * honest against the files the extension actually reads.
 */
suite('JSON schema contribution', () => {
    test('the contributed schema file exists and declares the entry definition', () => {
        assert.ok(contribution, 'package.json must contribute a jsonValidation entry');
        assert.ok(fs.existsSync(path.join(repoRoot, contribution.url)), `${contribution.url} is missing`);
        assert.ok(schema.definitions?.extensionEntry?.pattern, 'the schema must define the entry pattern');
    });

    // VS Code ships its own schema for ".vscode/extensions.json" and combines it with ours.
    // That one rejects the "@versionRange" suffix, so we deliberately leave the file alone
    // instead of adding a second set of diagnostics on top.
    test('leaves the built-in extensions.json to VS Code', () => {
        assert.ok(
            fileMatch.includes('!**/.vscode/extensions.json'),
            'the built-in ".vscode/extensions.json" must be excluded from the file match'
        );
        assert.strictEqual(
            fileMatch[fileMatch.length - 1],
            '!**/.vscode/extensions.json',
            'exclusions must come last - the last matching pattern wins'
        );
    });

    test('covers the same custom files the config discovery looks for', () => {
        const discoveryGlob = fs.readFileSync(path.join(repoRoot, 'src', 'utils.ts'), 'utf8');
        assert.ok(
            discoveryGlob.includes("'**/.vscode/extensions*.{json,jsonc}'"),
            'the discovery glob changed - the schema fileMatch has to follow'
        );
        for (const pattern of ['**/.vscode/extensions*.json', '**/.vscode/extensions*.jsonc']) {
            assert.ok(fileMatch.includes(pattern), `fileMatch must contain "${pattern}"`);
        }
    });
});

suite('JSON schema entry pattern', () => {
    test('accepts extension ids with and without a version range', () => {
        const valid = [
            'octref.vetur',
            'Soulcode.vscode-unwanted-extensions',
            'vscode.typescript-language-features',
            'formulahendry.auto-complete-tag@0.1.0',
            'formulahendry.auto-complete-tag@>=0.1.1',
            'formulahendry.auto-complete-tag@<0.2.0',
            'formulahendry.auto-complete-tag@0.1 - 0.9',
            'formulahendry.auto-complete-tag@0.*',
            'formulahendry.auto-complete-tag@~0.1.0',
            'formulahendry.auto-complete-tag@^0.1.0',
        ];
        for (const entry of valid) {
            assert.ok(entryPattern.test(entry), `"${entry}" should be accepted`);
        }
    });

    test('rejects malformed entries', () => {
        const invalid = ['missing-publisher', '.leadingDot', 'trailingDot.', 'octref.vetur@', '@0.1.0', ''];
        for (const entry of invalid) {
            assert.ok(!entryPattern.test(entry), `"${entry}" should be rejected`);
        }
    });

    // The example project doubles as the integration test fixture, so a squiggle in there
    // would be the first thing a user copying it runs into.
    test('accepts every entry used in the example project', () => {
        const fixtures = [
            path.join('exampleProject', '.vscode', 'extensionsVersionCheck.jsonc'),
            path.join('exampleProject', '.vscode', 'extensions.json'),
            path.join('exampleProject', 'exampleSubProject', '.vscode', 'extensions.json'),
            path.join('exampleProject', 'exampleProject.code-workspace'),
        ];

        for (const fixture of fixtures) {
            const config = parseConfig(fs.readFileSync(path.join(repoRoot, fixture), 'utf8'));
            const entries = [...(config.recommendations ?? []), ...(config.unwantedRecommendations ?? [])];
            assert.ok(entries.length > 0, `${fixture} should contain entries`);

            for (const entry of entries) {
                assert.ok(entryPattern.test(entry), `"${entry}" in ${fixture} is rejected by the schema`);

                // The pattern cannot validate SemVer itself, so cross-check the fixtures
                // against the same range handling the extension applies at runtime.
                const { versionRange } = parseUnwantedEntry(entry);
                if (versionRange) {
                    assert.ok(
                        semver.validRange(versionRange),
                        `"${versionRange}" in ${fixture} is not a valid SemVer range`
                    );
                }
            }
        }
    });
});
