import * as assert from 'assert';
import {
    evaluateUnwantedExtensions,
    mergeConfigs,
    parseConfig,
    parseUnwantedEntry,
    InstalledExtension,
} from '../../core';

suite('parseUnwantedEntry', () => {
    test('parses a plain extension id without version range', () => {
        assert.deepStrictEqual(parseUnwantedEntry('octref.vetur'), {
            id: 'octref.vetur',
            versionRange: undefined,
        });
    });

    test('parses an extension id with a version range', () => {
        assert.deepStrictEqual(parseUnwantedEntry('formulahendry.auto-complete-tag@>=0.1.1'), {
            id: 'formulahendry.auto-complete-tag',
            versionRange: '>=0.1.1',
        });
    });
});

suite('evaluateUnwantedExtensions', () => {
    const vetur: InstalledExtension = {
        id: 'octref.vetur',
        displayName: 'Vetur',
        version: '0.36.1',
    };

    test('returns no findings when the unwanted extension is not installed', () => {
        const findings = evaluateUnwantedExtensions(['octref.vetur'], []);
        assert.deepStrictEqual(findings, []);
    });

    test('reports an installed extension listed without version range', () => {
        const findings = evaluateUnwantedExtensions(['octref.vetur'], [vetur]);
        assert.deepStrictEqual(findings, [
            {
                id: 'octref.vetur',
                message: 'Its recommended to disable "Vetur" (octref.vetur) for this workspace',
            },
        ]);
    });

    test('matches extension ids case-insensitively', () => {
        const findings = evaluateUnwantedExtensions(['Octref.Vetur'], [vetur]);
        assert.strictEqual(findings.length, 1);
        assert.strictEqual(findings[0].id, 'Octref.Vetur');
    });

    test('reports an installed extension when its version satisfies the range', () => {
        const findings = evaluateUnwantedExtensions(['octref.vetur@<1.0.0'], [vetur]);
        assert.deepStrictEqual(findings, [
            {
                id: 'octref.vetur',
                message:
                    'Its recommended to install another version of "Vetur" for this workspace. Not recommended: octref.vetur@<1.0.0',
            },
        ]);
    });

    test('returns no findings when the installed version does not satisfy the range', () => {
        const findings = evaluateUnwantedExtensions(['octref.vetur@>=1.0.0'], [vetur]);
        assert.deepStrictEqual(findings, []);
    });

    test('returns no findings for an invalid version range', () => {
        const findings = evaluateUnwantedExtensions(['octref.vetur@not-a-range'], [vetur]);
        assert.deepStrictEqual(findings, []);
    });

    test('reports one finding per extension, last matching rule wins', () => {
        const findings = evaluateUnwantedExtensions(
            ['octref.vetur@<1.0.0', 'octref.vetur'],
            [vetur],
        );
        assert.deepStrictEqual(findings, [
            {
                id: 'octref.vetur',
                message: 'Its recommended to disable "Vetur" (octref.vetur) for this workspace',
            },
        ]);
    });

    test('invokes onEntry for every configured entry and log for details', () => {
        const entries: string[] = [];
        const logLines: string[] = [];
        evaluateUnwantedExtensions(['octref.vetur', 'foo.bar'], [vetur], {
            onEntry: entry => entries.push(entry),
            log: line => logLines.push(line),
        });
        assert.deepStrictEqual(entries, ['octref.vetur', 'foo.bar']);
        assert.ok(logLines.length > 0);
    });
});

suite('mergeConfigs', () => {
    test('merges recommendations and unwantedRecommendations in order', () => {
        const merged = mergeConfigs([
            { recommendations: ['a.one'], unwantedRecommendations: ['b.one'] },
            { recommendations: ['a.two'], unwantedRecommendations: ['b.two'] },
        ]);
        assert.deepStrictEqual(merged, {
            recommendations: ['a.one', 'a.two'],
            unwantedRecommendations: ['b.one', 'b.two'],
        });
    });

    test('tolerates configs with missing fields', () => {
        const merged = mergeConfigs([
            { recommendations: ['a.one'] },
            {},
            { unwantedRecommendations: ['b.one'] },
        ]);
        assert.deepStrictEqual(merged, {
            recommendations: ['a.one'],
            unwantedRecommendations: ['b.one'],
        });
    });

    test('returns empty arrays for empty input', () => {
        assert.deepStrictEqual(mergeConfigs([]), {
            recommendations: [],
            unwantedRecommendations: [],
        });
    });
});

suite('parseConfig', () => {
    test('parses plain JSON', () => {
        const config = parseConfig('{"unwantedRecommendations": ["octref.vetur"]}');
        assert.deepStrictEqual(config.unwantedRecommendations, ['octref.vetur']);
    });

    test('parses JSONC with comments', () => {
        const content = `{
            // a comment
            "unwantedRecommendations": [
                "octref.vetur" // trailing comment
            ]
        }`;
        const config = parseConfig(content);
        assert.deepStrictEqual(config.unwantedRecommendations, ['octref.vetur']);
    });

    test('unwraps the extensions key of .code-workspace files', () => {
        const content = `{
            "folders": [{ "path": "." }],
            "extensions": {
                "unwantedRecommendations": ["octref.vetur"]
            }
        }`;
        const config = parseConfig(content);
        assert.deepStrictEqual(config.unwantedRecommendations, ['octref.vetur']);
    });

    test('returns the config as-is when there is no extensions key', () => {
        const config = parseConfig('{"recommendations": ["a.one"]}');
        assert.deepStrictEqual(config.recommendations, ['a.one']);
        assert.strictEqual(config.unwantedRecommendations, undefined);
    });
});
