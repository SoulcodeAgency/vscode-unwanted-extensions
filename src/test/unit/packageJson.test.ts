import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as semver from 'semver';

type PackageJson = {
    version?: string;
    engines?: { vscode?: string };
    devDependencies?: Record<string, string>;
};

const repoRoot = path.join(__dirname, '..', '..', '..');

function readPackageJson(...segments: string[]): PackageJson {
    return JSON.parse(fs.readFileSync(path.join(repoRoot, ...segments), 'utf8'));
}

/**
 * engines.vscode and @types/vscode are deliberately kept at the oldest VS Code we
 * support. Typings newer than the engine describe APIs that do not exist there, so
 * such code compiles clean and only fails at runtime - on the users' machines.
 */
suite('VS Code version pinning', () => {
    const pkg = readPackageJson('package.json');
    const engineRange = pkg.engines?.vscode ?? '';
    const lowestSupported = semver.validRange(engineRange)
        ? semver.minVersion(engineRange)?.version ?? ''
        : '';

    test('engines.vscode is a valid semver range', () => {
        assert.ok(engineRange, 'engines.vscode must be defined');
        assert.ok(semver.validRange(engineRange), `"${engineRange}" is not a valid semver range`);
        assert.ok(lowestSupported, `could not derive the lowest supported version from "${engineRange}"`);
    });

    test('declared @types/vscode does not exceed the lowest supported VS Code version', () => {
        const declared = pkg.devDependencies?.['@types/vscode'] ?? '';
        assert.ok(declared, '@types/vscode must be declared as a devDependency');
        assert.ok(
            semver.lte(declared, lowestSupported),
            `@types/vscode ${declared} exceeds engines.vscode ${engineRange} (lowest supported: ${lowestSupported})`
        );
    });

    // Reads the installed copy rather than the declaration, so a package-lock.json that
    // has drifted away from package.json is caught too - that is how this last broke.
    test('installed @types/vscode does not exceed the lowest supported VS Code version', () => {
        const installed = readPackageJson('node_modules', '@types', 'vscode', 'package.json').version ?? '';
        assert.ok(installed, 'could not read the installed @types/vscode version');
        assert.ok(
            semver.lte(installed, lowestSupported),
            `installed @types/vscode ${installed} exceeds engines.vscode ${engineRange} (lowest supported: ${lowestSupported}) - package-lock.json is out of sync`
        );
    });
});
